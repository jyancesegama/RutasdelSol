const fs = require("node:fs");
const path = require("node:path");
const { URL } = require("node:url");
const { config } = require("./config");
const { getDatabase, mutate, addAudit } = require("./database");
const {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  readBearerToken
} = require("./auth");
const {
  normalizeEmail,
  isEmail,
  safeText,
  createId,
  createReservationCode,
  calculateTotal,
  calculateTripTotal,
  calculateLoyaltyPoints,
  loyaltyTier,
  isFutureDate,
  slugify,
  jsonResponse
} = require("./utils");

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

const rateBuckets = new Map();

function applySecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self'; base-uri 'self'; form-action 'self'"
  );
}

function rateLimit(req, key, limit = 20, windowMs = 60_000) {
  const ip = req.socket.remoteAddress || "unknown";
  const bucketKey = `${key}:${ip}`;
  const now = Date.now();
  const bucket = rateBuckets.get(bucketKey) || { count: 0, resetAt: now + windowMs };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + windowMs;
  }
  bucket.count += 1;
  rateBuckets.set(bucketKey, bucket);
  return bucket.count <= limit;
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > config.maxBodyBytes) {
        reject(Object.assign(new Error("Request body is too large."), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(Object.assign(new Error("Invalid JSON body."), { status: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function getAuth(req) {
  const payload = verifyToken(readBearerToken(req));
  if (!payload) return null;
  const user = getDatabase().users.find((item) => item.id === payload.sub && item.active);
  if (!user) return null;
  return { payload, user };
}

function requireAuth(req, res, role) {
  const auth = getAuth(req);
  if (!auth) {
    jsonResponse(res, 401, { error: "Authentication is required." });
    return null;
  }
  if (role && auth.user.role !== role) {
    jsonResponse(res, 403, { error: "You do not have permission for this action." });
    return null;
  }
  return auth;
}

function publicUser(user) {
  const { passwordHash, ...safe } = user;
  return safe;
}



function isCampaignActive(campaign) {
  if (!campaign || !campaign.active) return false;
  const today = new Date().toISOString().slice(0, 10);
  return (!campaign.startsAt || campaign.startsAt <= today) && (!campaign.endsAt || campaign.endsAt >= today);
}

function getCampaignByCode(db, code, destinationId, baseTotal) {
  const normalized = safeText(code, 30).toUpperCase();
  if (!normalized) return null;
  const campaign = db.campaigns.find((item) => item.code.toUpperCase() === normalized && isCampaignActive(item));
  if (!campaign) return null;
  if (campaign.destinationIds?.length && !campaign.destinationIds.includes(destinationId)) return null;
  if (Number(baseTotal || 0) < Number(campaign.minSpend || 0)) return null;
  return campaign;
}

function awardLoyaltyPoints(db, userId, reservation, multiplier = 1) {
  if (!reservation || reservation.pointsAwarded) return 0;
  const user = db.users.find((item) => item.id === userId);
  if (!user) return 0;
  const points = calculateLoyaltyPoints(reservation.total, multiplier);
  user.loyaltyPoints = Number(user.loyaltyPoints || 0) + points;
  user.lifetimePoints = Number(user.lifetimePoints || 0) + points;
  user.loyaltyTier = loyaltyTier(user.lifetimePoints);
  reservation.pointsAwarded = true;
  reservation.pointsEstimated = points;
  db.loyaltyTransactions.unshift({
    id: createId("lty"),
    userId,
    type: "earn",
    points,
    description: `Puntos por reserva ${reservation.code}`,
    referenceId: reservation.id,
    createdAt: new Date().toISOString()
  });
  return points;
}

function createBoardingCode() {
  return `BP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}

function availableSeatCodes() {
  const seats = [];
  for (let row = 1; row <= 10; row += 1) {
    for (const letter of ["A", "B", "C", "D"]) seats.push(`${row}${letter}`);
  }
  return seats;
}

function routeMatch(pathname, pattern) {
  const pathParts = pathname.split("/").filter(Boolean);
  const patternParts = pattern.split("/").filter(Boolean);
  if (pathParts.length !== patternParts.length) return null;
  const params = {};
  for (let index = 0; index < patternParts.length; index += 1) {
    const expected = patternParts[index];
    const actual = pathParts[index];
    if (expected.startsWith(":")) params[expected.slice(1)] = decodeURIComponent(actual);
    else if (expected !== actual) return null;
  }
  return params;
}

async function handleApi(req, res, url) {
  const { pathname, searchParams } = url;
  const method = req.method || "GET";

  if (method === "GET" && pathname === "/api/health") {
    return jsonResponse(res, 200, {
      status: "ok",
      service: "rutas-del-sol",
      timestamp: new Date().toISOString()
    });
  }

  if (method === "POST" && pathname === "/api/auth/register") {
    if (!rateLimit(req, "register", 10)) {
      return jsonResponse(res, 429, { error: "Too many registration attempts." });
    }
    const body = await readJson(req);
    const name = safeText(body.name, 100);
    const email = normalizeEmail(body.email);
    const phone = safeText(body.phone, 20);
    const password = String(body.password || "");

    if (name.length < 3) return jsonResponse(res, 400, { error: "Name must have at least 3 characters." });
    if (!isEmail(email)) return jsonResponse(res, 400, { error: "A valid email is required." });
    if (password.length < 8 || !/[A-Z]/.test(password) || !/\d/.test(password)) {
      return jsonResponse(res, 400, { error: "Password must have 8 characters, one uppercase letter, and one number." });
    }
    if (getDatabase().users.some((item) => item.email === email)) {
      return jsonResponse(res, 409, { error: "An account already exists for this email." });
    }

    const user = {
      id: createId("usr"),
      name,
      email,
      phone,
      passwordHash: hashPassword(password),
      role: "customer",
      active: true,
      loyaltyPoints: 250,
      lifetimePoints: 250,
      loyaltyTier: "Explorador",
      createdAt: new Date().toISOString()
    };
    await mutate((db) => {
      db.users.push(user);
      db.loyaltyTransactions.unshift({
        id: createId("lty"),
        userId: user.id,
        type: "earn",
        points: 250,
        description: "Bono de bienvenida Club Sol",
        referenceId: user.id,
        createdAt: new Date().toISOString()
      });
      addAudit({ actorId: user.id, action: "USER_REGISTERED", entityId: user.id });
    });
    return jsonResponse(res, 201, { token: signToken(user), user: publicUser(user) });
  }

  if (method === "POST" && pathname === "/api/auth/login") {
    if (!rateLimit(req, "login", 20)) {
      return jsonResponse(res, 429, { error: "Too many login attempts. Try again later." });
    }
    const body = await readJson(req);
    const email = normalizeEmail(body.email);
    const user = getDatabase().users.find((item) => item.email === email && item.active);
    if (!user || !verifyPassword(String(body.password || ""), user.passwordHash)) {
      return jsonResponse(res, 401, { error: "Invalid email or password." });
    }
    addAudit({ actorId: user.id, action: "USER_LOGIN", entityId: user.id });
    await mutate(() => null);
    return jsonResponse(res, 200, { token: signToken(user), user: publicUser(user) });
  }

  if (method === "GET" && pathname === "/api/auth/me") {
    const auth = requireAuth(req, res);
    if (!auth) return;
    return jsonResponse(res, 200, { user: publicUser(auth.user) });
  }

  if (method === "GET" && pathname === "/api/destinations") {
    const query = safeText(searchParams.get("search"), 100).toLowerCase();
    const region = safeText(searchParams.get("region"), 50);
    const category = safeText(searchParams.get("category"), 50);
    const sort = safeText(searchParams.get("sort"), 20);
    let items = getDatabase().destinations.filter((item) => item.active);
    if (query) {
      items = items.filter((item) =>
        `${item.name} ${item.summary} ${item.region} ${item.category}`.toLowerCase().includes(query)
      );
    }
    if (region) items = items.filter((item) => item.region === region);
    if (category) items = items.filter((item) => item.category === category);
    if (sort === "price-asc") items.sort((a, b) => a.price - b.price);
    else if (sort === "price-desc") items.sort((a, b) => b.price - a.price);
    else if (sort === "rating") items.sort((a, b) => b.rating - a.rating);
    else items.sort((a, b) => Number(b.featured) - Number(a.featured) || b.rating - a.rating);
    return jsonResponse(res, 200, { destinations: items });
  }

  let params = routeMatch(pathname, "/api/destinations/:slug");
  if (method === "GET" && params) {
    const destination = getDatabase().destinations.find(
      (item) => item.slug === params.slug && item.active
    );
    if (!destination) return jsonResponse(res, 404, { error: "Destination not found." });
    return jsonResponse(res, 200, { destination });
  }

  if (method === "GET" && pathname === "/api/promotions") {
    const promotions = getDatabase().destinations
      .filter((item) => item.active && item.discountPercent > 0)
      .sort((a, b) => b.discountPercent - a.discountPercent);
    return jsonResponse(res, 200, { promotions });
  }

  if (method === "GET" && pathname === "/api/campaigns") {
    const db = getDatabase();
    const campaigns = db.campaigns
      .filter(isCampaignActive)
      .map((campaign) => ({
        ...campaign,
        destinations: (campaign.destinationIds || [])
          .map((id) => db.destinations.find((item) => item.id === id))
          .filter(Boolean)
          .map(({ id, slug, name, image, region }) => ({ id, slug, name, image, region }))
      }))
      .sort((a, b) => Number(b.discountPercent) - Number(a.discountPercent));
    return jsonResponse(res, 200, { campaigns });
  }

  if (method === "POST" && pathname === "/api/campaigns/validate") {
    const body = await readJson(req);
    const db = getDatabase();
    const destination = db.destinations.find((item) => item.id === body.destinationId && item.active);
    if (!destination) return jsonResponse(res, 404, { error: "Destination not found." });
    const people = Number(body.people || 1);
    const baseTotal = Number(destination.price) * people;
    const campaign = getCampaignByCode(db, body.code, destination.id, baseTotal);
    if (!campaign) {
      return jsonResponse(res, 404, { error: "The promotion code is invalid, expired, or unavailable for this route." });
    }
    const pricing = calculateTripTotal(
      destination.price,
      people,
      destination.discountPercent,
      campaign.discountPercent,
      0
    );
    return jsonResponse(res, 200, {
      campaign: {
        id: campaign.id,
        code: campaign.code,
        title: campaign.title,
        discountPercent: campaign.discountPercent,
        pointsMultiplier: campaign.pointsMultiplier
      },
      pricing
    });
  }

  if (method === "POST" && pathname === "/api/discounts/validate") {
    const auth = getAuth(req);
    const body = await readJson(req);
    const db = getDatabase();
    const destination = db.destinations.find((item) => item.id === body.destinationId && item.active);
    if (!destination) return jsonResponse(res, 404, { error: "Destination not found." });
    const people = Number(body.people || 1);
    if (!Number.isInteger(people) || people < 1 || people > 12) {
      return jsonResponse(res, 400, { error: "People must be between 1 and 12." });
    }
    const code = safeText(body.code, 30).toUpperCase();
    const baseTotal = Number(destination.price) * people;
    const campaign = getCampaignByCode(db, code, destination.id, baseTotal);
    const reward = !campaign && auth
      ? db.rewards.find(
          (item) => item.userId === auth.user.id && item.code.toUpperCase() === code && item.status === "available"
        )
      : null;
    if (!campaign && !reward) {
      return jsonResponse(res, 404, { error: "The code is invalid, expired, or unavailable for this trip." });
    }
    const pricing = calculateTripTotal(
      destination.price,
      people,
      destination.discountPercent,
      Number(campaign?.discountPercent || 0),
      Number(reward?.amount || 0)
    );
    return jsonResponse(res, 200, {
      discount: campaign
        ? {
            type: "campaign",
            code: campaign.code,
            title: campaign.title,
            discountPercent: campaign.discountPercent,
            pointsMultiplier: campaign.pointsMultiplier
          }
        : {
            type: "reward",
            code: reward.code,
            title: reward.title,
            amount: reward.amount,
            pointsMultiplier: 1
          },
      pricing
    });
  }

  if (method === "POST" && pathname === "/api/reservations") {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const body = await readJson(req);
    const db = getDatabase();
    const destination = db.destinations.find(
      (item) => item.id === body.destinationId && item.active
    );
    const people = Number(body.people);
    const travelDate = safeText(body.travelDate, 10);
    if (!destination) return jsonResponse(res, 404, { error: "Destination not found." });
    if (!Number.isInteger(people) || people < 1 || people > 12) {
      return jsonResponse(res, 400, { error: "People must be between 1 and 12." });
    }
    if (!isFutureDate(travelDate)) {
      return jsonResponse(res, 400, { error: "Travel date must be in the future." });
    }

    const departureTime = safeText(body.departureTime, 10);
    if (!destination.departureSlots.includes(departureTime)) {
      return jsonResponse(res, 400, { error: "Select a valid departure time." });
    }

    const discountCode = safeText(body.discountCode || body.promoCode, 30).toUpperCase();
    const baseTotal = Number(destination.price) * people;
    const campaign = getCampaignByCode(db, discountCode, destination.id, baseTotal);
    const reward = !campaign && discountCode
      ? db.rewards.find(
          (item) =>
            item.userId === auth.user.id &&
            item.code.toUpperCase() === discountCode &&
            item.status === "available"
        )
      : null;

    if (discountCode && !campaign && !reward) {
      return jsonResponse(res, 400, { error: "The discount code is invalid or unavailable for this reservation." });
    }

    const campaignDiscountPercent = Number(campaign?.discountPercent || 0);
    const fixedDiscount = Number(reward?.amount || 0);
    const pricing = calculateTripTotal(
      destination.price,
      people,
      destination.discountPercent,
      campaignDiscountPercent,
      fixedDiscount
    );
    const pointsMultiplier = Number(campaign?.pointsMultiplier || 1);
    const reservation = {
      id: createId("res"),
      code: createReservationCode(),
      userId: auth.user.id,
      destinationId: destination.id,
      travelDate,
      people,
      unitPrice: destination.price,
      discountPercent: destination.discountPercent,
      campaignDiscountPercent,
      fixedDiscount: pricing.fixedDiscount,
      baseTotal: pricing.baseTotal,
      total: pricing.total,
      departureTime,
      transportMode: destination.transportMode,
      boardingPoint: destination.boardingPoint,
      promoCode: campaign?.code || "",
      rewardCode: reward?.code || "",
      pointsMultiplier,
      pointsEstimated: calculateLoyaltyPoints(pricing.total, pointsMultiplier),
      pointsAwarded: false,
      leadPassenger: {
        name: safeText(body.leadPassengerName || auth.user.name, 100),
        documentType: safeText(body.documentType || "DNI", 20),
        documentNumber: safeText(body.documentNumber, 20)
      },
      status: "awaiting_payment",
      notes: safeText(body.notes, 500),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    await mutate((database) => {
      database.reservations.unshift(reservation);
      if (reward) {
        reward.status = "used";
        reward.usedAt = new Date().toISOString();
        reward.reservationId = reservation.id;
      }
      addAudit({ actorId: auth.user.id, action: "RESERVATION_CREATED", entityId: reservation.id });
    });
    return jsonResponse(res, 201, { reservation });
  }

  if (method === "GET" && pathname === "/api/reservations/mine") {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const db = getDatabase();
    const reservations = db.reservations
      .filter((item) => item.userId === auth.user.id)
      .map((item) => ({
        ...item,
        destination: db.destinations.find((destination) => destination.id === item.destinationId),
        payment: db.payments.find((payment) => payment.reservationId === item.id),
        checkIn: db.checkIns.find((checkIn) => checkIn.reservationId === item.id),
        campaign: item.promoCode
          ? db.campaigns.find((campaign) => campaign.code === item.promoCode)
          : null
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return jsonResponse(res, 200, { reservations });
  }

  params = routeMatch(pathname, "/api/reservations/:id/cancel");
  if (method === "PATCH" && params) {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const reservation = getDatabase().reservations.find(
      (item) => item.id === params.id && item.userId === auth.user.id
    );
    if (!reservation) return jsonResponse(res, 404, { error: "Reservation not found." });
    if (!["awaiting_payment", "payment_review"].includes(reservation.status)) {
      return jsonResponse(res, 409, { error: "This reservation can no longer be cancelled online." });
    }
    await mutate((db) => {
      reservation.status = "cancelled";
      reservation.updatedAt = new Date().toISOString();
      if (reservation.rewardCode) {
        const reward = db.rewards.find(
          (item) => item.reservationId === reservation.id && item.status === "used"
        );
        if (reward) {
          reward.status = "available";
          reward.usedAt = null;
          reward.reservationId = null;
        }
      }
      addAudit({ actorId: auth.user.id, action: "RESERVATION_CANCELLED", entityId: reservation.id });
    });
    return jsonResponse(res, 200, { reservation });
  }

  if (method === "POST" && pathname === "/api/payments") {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const body = await readJson(req);
    const reservation = getDatabase().reservations.find(
      (item) => item.id === body.reservationId && item.userId === auth.user.id
    );
    if (!reservation) return jsonResponse(res, 404, { error: "Reservation not found." });
    if (reservation.status === "cancelled") {
      return jsonResponse(res, 409, { error: "Cancelled reservations cannot be paid." });
    }
    const existing = getDatabase().payments.find(
      (item) => item.reservationId === reservation.id && item.status !== "rejected"
    );
    if (existing) return jsonResponse(res, 409, { error: "A payment already exists for this reservation." });
    const methodValue = safeText(body.method, 20);
    if (!["card", "yape", "bank"].includes(methodValue)) {
      return jsonResponse(res, 400, { error: "Unsupported payment method." });
    }
    const proofData = safeText(body.proofData, 900_000);
    if (proofData && !/^data:image\/(png|jpeg|webp);base64,/.test(proofData)) {
      return jsonResponse(res, 400, { error: "Proof file must be a PNG, JPEG, or WebP image." });
    }
    const isCard = methodValue === "card";
    const payment = {
      id: createId("pay"),
      reservationId: reservation.id,
      userId: auth.user.id,
      method: methodValue,
      amount: reservation.total,
      reference: safeText(body.reference, 80) || (isCard ? `CARD-${safeText(body.cardLast4, 4)}` : ""),
      proofName: safeText(body.proofName, 120),
      proofData,
      status: isCard ? "approved" : "pending",
      createdAt: new Date().toISOString(),
      reviewedAt: isCard ? new Date().toISOString() : null
    };
    let pointsEarned = 0;
    await mutate((db) => {
      db.payments.unshift(payment);
      reservation.status = isCard ? "confirmed" : "payment_review";
      reservation.updatedAt = new Date().toISOString();
      if (isCard) {
        pointsEarned = awardLoyaltyPoints(
          db,
          auth.user.id,
          reservation,
          Number(reservation.pointsMultiplier || 1)
        );
      }
      addAudit({ actorId: auth.user.id, action: "PAYMENT_RECORDED", entityId: payment.id });
    });
    return jsonResponse(res, 201, { payment, reservation, pointsEarned });
  }

  if (method === "GET" && pathname === "/api/payments/mine") {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const payments = getDatabase().payments
      .filter((item) => item.userId === auth.user.id)
      .map(({ proofData, ...item }) => item);
    return jsonResponse(res, 200, { payments });
  }

  if (method === "GET" && pathname === "/api/loyalty/me") {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const db = getDatabase();
    const user = db.users.find((item) => item.id === auth.user.id);
    const thresholds = {
      Explorador: 1500,
      Viajero: 5000,
      Aventurero: 10000,
      Embajador: 10000
    };
    const nextThreshold = thresholds[user.loyaltyTier] || 10000;
    return jsonResponse(res, 200, {
      loyalty: {
        points: Number(user.loyaltyPoints || 0),
        lifetimePoints: Number(user.lifetimePoints || 0),
        tier: user.loyaltyTier || loyaltyTier(user.lifetimePoints),
        nextThreshold,
        pointsToNextTier: Math.max(0, nextThreshold - Number(user.lifetimePoints || 0)),
        transactions: db.loyaltyTransactions
          .filter((item) => item.userId === user.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, 30),
        rewards: db.rewards
          .filter((item) => item.userId === user.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      }
    });
  }

  if (method === "POST" && pathname === "/api/loyalty/redeem") {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const body = await readJson(req);
    const rewardType = safeText(body.rewardType || "voucher25", 30);
    const catalog = {
      voucher25: { cost: 500, amount: 25, title: "Vale de S/25" },
      voucher60: { cost: 1000, amount: 60, title: "Vale de S/60" }
    };
    const selected = catalog[rewardType];
    if (!selected) return jsonResponse(res, 400, { error: "Unsupported reward." });
    const db = getDatabase();
    const user = db.users.find((item) => item.id === auth.user.id);
    if (Number(user.loyaltyPoints || 0) < selected.cost) {
      return jsonResponse(res, 409, { error: "You do not have enough Club Sol points." });
    }
    const reward = {
      id: createId("rwd"),
      userId: user.id,
      code: `SOL${selected.amount}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      title: selected.title,
      amount: selected.amount,
      pointsCost: selected.cost,
      status: "available",
      createdAt: new Date().toISOString(),
      usedAt: null,
      reservationId: null
    };
    await mutate((database) => {
      user.loyaltyPoints -= selected.cost;
      database.rewards.unshift(reward);
      database.loyaltyTransactions.unshift({
        id: createId("lty"),
        userId: user.id,
        type: "redeem",
        points: -selected.cost,
        description: `Canje ${selected.title}`,
        referenceId: reward.id,
        createdAt: new Date().toISOString()
      });
      addAudit({ actorId: user.id, action: "LOYALTY_REWARD_REDEEMED", entityId: reward.id });
    });
    return jsonResponse(res, 201, { reward, points: user.loyaltyPoints });
  }

  if (method === "GET" && pathname === "/api/check-ins/seats") {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const reservationId = safeText(searchParams.get("reservationId"), 100);
    const db = getDatabase();
    const reservation = db.reservations.find(
      (item) => item.id === reservationId && item.userId === auth.user.id
    );
    if (!reservation) return jsonResponse(res, 404, { error: "Reservation not found." });
    const occupied = db.checkIns
      .filter(
        (item) =>
          item.destinationId === reservation.destinationId &&
          item.travelDate === reservation.travelDate &&
          item.reservationId !== reservation.id
      )
      .flatMap((item) => item.passengers.map((passenger) => passenger.seat));
    const own = db.checkIns.find((item) => item.reservationId === reservation.id);
    return jsonResponse(res, 200, {
      seats: availableSeatCodes(),
      occupied,
      ownSeats: own ? own.passengers.map((passenger) => passenger.seat) : []
    });
  }

  if (method === "POST" && pathname === "/api/check-ins") {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const body = await readJson(req);
    const db = getDatabase();
    const reservation = db.reservations.find(
      (item) => item.id === body.reservationId && item.userId === auth.user.id
    );
    if (!reservation) return jsonResponse(res, 404, { error: "Reservation not found." });
    if (reservation.status !== "confirmed") {
      return jsonResponse(res, 409, { error: "Check-in requires a confirmed and paid reservation." });
    }
    if (db.checkIns.some((item) => item.reservationId === reservation.id)) {
      return jsonResponse(res, 409, { error: "Check-in was already completed for this reservation." });
    }

    const travel = new Date(`${reservation.travelDate}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const daysUntilTravel = Math.ceil((travel.getTime() - today.getTime()) / 86_400_000);
    if (daysUntilTravel < 0) return jsonResponse(res, 409, { error: "The trip date has already passed." });
    if (daysUntilTravel > 90) {
      return jsonResponse(res, 409, { error: "Online check-in opens 90 days before departure." });
    }

    const passengers = Array.isArray(body.passengers) ? body.passengers : [];
    if (passengers.length !== reservation.people) {
      return jsonResponse(res, 400, { error: "Passenger information must match the reservation quantity." });
    }
    const allSeats = availableSeatCodes();
    const normalizedPassengers = passengers.map((passenger) => ({
      name: safeText(passenger.name, 100),
      documentType: safeText(passenger.documentType || "DNI", 20),
      documentNumber: safeText(passenger.documentNumber, 20),
      seat: safeText(passenger.seat, 5).toUpperCase(),
      boardingCode: createBoardingCode()
    }));
    if (
      normalizedPassengers.some(
        (passenger) =>
          passenger.name.length < 3 ||
          passenger.documentNumber.length < 6 ||
          !allSeats.includes(passenger.seat)
      )
    ) {
      return jsonResponse(res, 400, { error: "Complete valid passenger, document, and seat information." });
    }
    const selectedSeats = normalizedPassengers.map((passenger) => passenger.seat);
    if (new Set(selectedSeats).size !== selectedSeats.length) {
      return jsonResponse(res, 409, { error: "Each passenger must have a different seat." });
    }
    const occupied = db.checkIns
      .filter(
        (item) =>
          item.destinationId === reservation.destinationId &&
          item.travelDate === reservation.travelDate
      )
      .flatMap((item) => item.passengers.map((passenger) => passenger.seat));
    if (selectedSeats.some((seat) => occupied.includes(seat))) {
      return jsonResponse(res, 409, { error: "One or more selected seats are no longer available." });
    }

    const destination = db.destinations.find((item) => item.id === reservation.destinationId);
    const checkIn = {
      id: createId("chk"),
      code: `CHK-${Math.random().toString(36).slice(2, 9).toUpperCase()}`,
      reservationId: reservation.id,
      userId: auth.user.id,
      destinationId: reservation.destinationId,
      travelDate: reservation.travelDate,
      departureTime: reservation.departureTime,
      boardingPoint: reservation.boardingPoint,
      transportMode: reservation.transportMode,
      operator: destination?.operator || "Rutas del Sol",
      baggage: destination?.baggage || "1 equipaje de 20 kg",
      emergencyPhone: safeText(body.emergencyPhone, 20),
      passengers: normalizedPassengers,
      status: "ready_to_board",
      createdAt: new Date().toISOString()
    };
    await mutate((database) => {
      database.checkIns.unshift(checkIn);
      reservation.status = "checked_in";
      reservation.updatedAt = new Date().toISOString();
      addAudit({ actorId: auth.user.id, action: "CHECK_IN_COMPLETED", entityId: checkIn.id });
    });
    return jsonResponse(res, 201, { checkIn, reservation });
  }

  if (method === "GET" && pathname === "/api/check-ins/mine") {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const db = getDatabase();
    const checkIns = db.checkIns
      .filter((item) => item.userId === auth.user.id)
      .map((item) => ({
        ...item,
        reservation: db.reservations.find((reservation) => reservation.id === item.reservationId),
        destination: db.destinations.find((destination) => destination.id === item.destinationId)
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return jsonResponse(res, 200, { checkIns });
  }

  if (method === "POST" && pathname === "/api/contact") {
    if (!rateLimit(req, "contact", 10)) {
      return jsonResponse(res, 429, { error: "Too many messages. Try again later." });
    }
    const auth = getAuth(req);
    const body = await readJson(req);
    const message = {
      id: createId("msg"),
      userId: auth?.user.id || null,
      name: safeText(body.name, 100),
      email: normalizeEmail(body.email),
      phone: safeText(body.phone, 20),
      subject: safeText(body.subject, 120),
      message: safeText(body.message, 1500),
      status: "new",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    if (message.name.length < 3 || !isEmail(message.email) || message.message.length < 10) {
      return jsonResponse(res, 400, { error: "Name, valid email, and a detailed message are required." });
    }
    await mutate((db) => {
      db.messages.unshift(message);
      addAudit({ actorId: auth?.user.id || null, action: "MESSAGE_CREATED", entityId: message.id });
    });
    return jsonResponse(res, 201, { message: { ...message, message: undefined } });
  }

  if (pathname.startsWith("/api/admin/")) {
    const auth = requireAuth(req, res, "admin");
    if (!auth) return;

    if (method === "GET" && pathname === "/api/admin/summary") {
      const db = getDatabase();
      const approvedPayments = db.payments.filter((item) => item.status === "approved");
      const revenue = approvedPayments.reduce((sum, item) => sum + item.amount, 0);
      const destinationCounts = {};
      db.reservations.forEach((item) => {
        destinationCounts[item.destinationId] = (destinationCounts[item.destinationId] || 0) + 1;
      });
      const topDestinations = Object.entries(destinationCounts)
        .map(([id, count]) => ({
          name: db.destinations.find((item) => item.id === id)?.name || "Unknown",
          count
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
      const statusCounts = db.reservations.reduce((acc, item) => {
        acc[item.status] = (acc[item.status] || 0) + 1;
        return acc;
      }, {});
      return jsonResponse(res, 200, {
        summary: {
          users: db.users.filter((item) => item.active).length,
          destinations: db.destinations.filter((item) => item.active).length,
          reservations: db.reservations.length,
          pendingPayments: db.payments.filter((item) => item.status === "pending").length,
          unreadMessages: db.messages.filter((item) => item.status === "new").length,
          checkedIn: db.checkIns.length,
          activeCampaigns: db.campaigns.filter(isCampaignActive).length,
          pointsIssued: db.loyaltyTransactions
            .filter((item) => item.type === "earn")
            .reduce((sum, item) => sum + Number(item.points || 0), 0),
          revenue: Math.round(revenue * 100) / 100,
          topDestinations,
          statusCounts,
          recentAudit: db.audit.slice(0, 8)
        }
      });
    }

    if (method === "GET" && pathname === "/api/admin/reservations") {
      const db = getDatabase();
      const reservations = db.reservations
        .map((item) => ({
          ...item,
          user: publicUser(db.users.find((user) => user.id === item.userId) || {}),
          destination: db.destinations.find((destination) => destination.id === item.destinationId),
          payment: db.payments.find((payment) => payment.reservationId === item.id),
          checkIn: db.checkIns.find((checkIn) => checkIn.reservationId === item.id)
        }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return jsonResponse(res, 200, { reservations });
    }

    params = routeMatch(pathname, "/api/admin/reservations/:id");
    if (method === "PATCH" && params) {
      const body = await readJson(req);
      const allowed = ["awaiting_payment", "payment_review", "confirmed", "checked_in", "completed", "cancelled"];
      if (!allowed.includes(body.status)) {
        return jsonResponse(res, 400, { error: "Invalid reservation status." });
      }
      const reservation = getDatabase().reservations.find((item) => item.id === params.id);
      if (!reservation) return jsonResponse(res, 404, { error: "Reservation not found." });
      await mutate(() => {
        reservation.status = body.status;
        reservation.updatedAt = new Date().toISOString();
        addAudit({ actorId: auth.user.id, action: "RESERVATION_STATUS_UPDATED", entityId: reservation.id });
      });
      return jsonResponse(res, 200, { reservation });
    }

    if (method === "GET" && pathname === "/api/admin/payments") {
      const db = getDatabase();
      const payments = db.payments.map((item) => ({
        ...item,
        user: publicUser(db.users.find((user) => user.id === item.userId) || {}),
        reservation: db.reservations.find((reservation) => reservation.id === item.reservationId)
      }));
      return jsonResponse(res, 200, { payments });
    }

    params = routeMatch(pathname, "/api/admin/payments/:id");
    if (method === "PATCH" && params) {
      const body = await readJson(req);
      if (!["approved", "rejected"].includes(body.status)) {
        return jsonResponse(res, 400, { error: "Invalid payment status." });
      }
      const db = getDatabase();
      const payment = db.payments.find((item) => item.id === params.id);
      if (!payment) return jsonResponse(res, 404, { error: "Payment not found." });
      const reservation = db.reservations.find((item) => item.id === payment.reservationId);
      let pointsEarned = 0;
      await mutate((database) => {
        payment.status = body.status;
        payment.reviewedAt = new Date().toISOString();
        if (reservation) {
          reservation.status = body.status === "approved" ? "confirmed" : "awaiting_payment";
          reservation.updatedAt = new Date().toISOString();
          if (body.status === "approved") {
            pointsEarned = awardLoyaltyPoints(
              database,
              reservation.userId,
              reservation,
              Number(reservation.pointsMultiplier || 1)
            );
          }
        }
        addAudit({ actorId: auth.user.id, action: "PAYMENT_STATUS_UPDATED", entityId: payment.id });
      });
      return jsonResponse(res, 200, { payment, reservation, pointsEarned });
    }

    if (method === "GET" && pathname === "/api/admin/campaigns") {
      const db = getDatabase();
      const campaigns = db.campaigns
        .map((campaign) => ({
          ...campaign,
          destinationNames: (campaign.destinationIds || [])
            .map((id) => db.destinations.find((item) => item.id === id)?.name)
            .filter(Boolean)
        }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return jsonResponse(res, 200, { campaigns });
    }

    params = routeMatch(pathname, "/api/admin/campaigns/:id");
    if (method === "PATCH" && params) {
      const body = await readJson(req);
      const campaign = getDatabase().campaigns.find((item) => item.id === params.id);
      if (!campaign) return jsonResponse(res, 404, { error: "Campaign not found." });
      await mutate(() => {
        if (typeof body.active === "boolean") campaign.active = body.active;
        if (body.title) campaign.title = safeText(body.title, 140);
        if (body.endsAt) campaign.endsAt = safeText(body.endsAt, 10);
        addAudit({ actorId: auth.user.id, action: "CAMPAIGN_UPDATED", entityId: campaign.id });
      });
      return jsonResponse(res, 200, { campaign });
    }

    if (method === "GET" && pathname === "/api/admin/check-ins") {
      const db = getDatabase();
      const checkIns = db.checkIns.map((item) => ({
        ...item,
        user: publicUser(db.users.find((user) => user.id === item.userId) || {}),
        destination: db.destinations.find((destination) => destination.id === item.destinationId)
      }));
      return jsonResponse(res, 200, { checkIns });
    }

    if (method === "GET" && pathname === "/api/admin/messages") {
      return jsonResponse(res, 200, { messages: getDatabase().messages });
    }

    params = routeMatch(pathname, "/api/admin/messages/:id");
    if (method === "PATCH" && params) {
      const body = await readJson(req);
      if (!["new", "in_progress", "resolved"].includes(body.status)) {
        return jsonResponse(res, 400, { error: "Invalid message status." });
      }
      const message = getDatabase().messages.find((item) => item.id === params.id);
      if (!message) return jsonResponse(res, 404, { error: "Message not found." });
      await mutate(() => {
        message.status = body.status;
        message.updatedAt = new Date().toISOString();
        addAudit({ actorId: auth.user.id, action: "MESSAGE_STATUS_UPDATED", entityId: message.id });
      });
      return jsonResponse(res, 200, { message });
    }

    if (method === "GET" && pathname === "/api/admin/users") {
      return jsonResponse(res, 200, { users: getDatabase().users.map(publicUser) });
    }

    if (method === "POST" && pathname === "/api/admin/destinations") {
      const body = await readJson(req);
      const name = safeText(body.name, 120);
      const slug = slugify(body.slug || name);
      if (name.length < 3 || !slug) return jsonResponse(res, 400, { error: "Destination name is required." });
      if (getDatabase().destinations.some((item) => item.slug === slug)) {
        return jsonResponse(res, 409, { error: "Destination slug already exists." });
      }
      const destination = {
        id: createId("dst"),
        slug,
        name,
        region: safeText(body.region, 50) || "Other",
        category: safeText(body.category, 50) || "Experience",
        image: safeText(body.image, 200) || "/assets/images/banner1.jpg",
        summary: safeText(body.summary, 220),
        description: safeText(body.description, 1200),
        price: Math.max(0, Number(body.price || 0)),
        discountPercent: Math.min(80, Math.max(0, Number(body.discountPercent || 0))),
        durationDays: Math.max(1, Number(body.durationDays || 1)),
        durationNights: Math.max(0, Number(body.durationNights || 0)),
        rating: Math.min(5, Math.max(0, Number(body.rating || 4.5))),
        capacity: Math.max(1, Number(body.capacity || 10)),
        featured: Boolean(body.featured),
        active: true,
        highlights: Array.isArray(body.highlights) ? body.highlights.map((item) => safeText(item, 80)).filter(Boolean) : [],
        itinerary: Array.isArray(body.itinerary) ? body.itinerary.map((item) => safeText(item, 200)).filter(Boolean) : [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      await mutate((db) => {
        db.destinations.push(destination);
        addAudit({ actorId: auth.user.id, action: "DESTINATION_CREATED", entityId: destination.id });
      });
      return jsonResponse(res, 201, { destination });
    }

    params = routeMatch(pathname, "/api/admin/destinations/:id");
    if (method === "PUT" && params) {
      const body = await readJson(req);
      const destination = getDatabase().destinations.find((item) => item.id === params.id);
      if (!destination) return jsonResponse(res, 404, { error: "Destination not found." });
      const candidateSlug = slugify(body.slug || body.name || destination.name);
      if (
        getDatabase().destinations.some(
          (item) => item.id !== destination.id && item.slug === candidateSlug
        )
      ) {
        return jsonResponse(res, 409, { error: "Destination slug already exists." });
      }
      await mutate(() => {
        Object.assign(destination, {
          slug: candidateSlug,
          name: safeText(body.name, 120) || destination.name,
          region: safeText(body.region, 50) || destination.region,
          category: safeText(body.category, 50) || destination.category,
          image: safeText(body.image, 200) || destination.image,
          summary: safeText(body.summary, 220),
          description: safeText(body.description, 1200),
          price: Math.max(0, Number(body.price ?? destination.price)),
          discountPercent: Math.min(80, Math.max(0, Number(body.discountPercent ?? destination.discountPercent))),
          durationDays: Math.max(1, Number(body.durationDays ?? destination.durationDays)),
          durationNights: Math.max(0, Number(body.durationNights ?? destination.durationNights)),
          rating: Math.min(5, Math.max(0, Number(body.rating ?? destination.rating))),
          capacity: Math.max(1, Number(body.capacity ?? destination.capacity)),
          featured: Boolean(body.featured),
          active: body.active !== false,
          highlights: Array.isArray(body.highlights) ? body.highlights.map((item) => safeText(item, 80)).filter(Boolean) : destination.highlights,
          itinerary: Array.isArray(body.itinerary) ? body.itinerary.map((item) => safeText(item, 200)).filter(Boolean) : destination.itinerary,
          updatedAt: new Date().toISOString()
        });
        addAudit({ actorId: auth.user.id, action: "DESTINATION_UPDATED", entityId: destination.id });
      });
      return jsonResponse(res, 200, { destination });
    }

    if (method === "DELETE" && params) {
      const destination = getDatabase().destinations.find((item) => item.id === params.id);
      if (!destination) return jsonResponse(res, 404, { error: "Destination not found." });
      await mutate(() => {
        destination.active = false;
        destination.updatedAt = new Date().toISOString();
        addAudit({ actorId: auth.user.id, action: "DESTINATION_ARCHIVED", entityId: destination.id });
      });
      return jsonResponse(res, 200, { destination });
    }
  }

  return jsonResponse(res, 404, { error: "API route not found." });
}

function serveStatic(req, res, pathname) {
  const clean = pathname === "/" ? "/index.html" : pathname;
  const candidate = path.normalize(path.join(config.publicDir, clean));
  if (!candidate.startsWith(config.publicDir)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  let filePath = candidate;
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(config.publicDir, "index.html");
  }

  const extension = path.extname(filePath).toLowerCase();
  const contentType = mimeTypes[extension] || "application/octet-stream";
  const cacheControl = extension === ".html" ? "no-cache" : "public, max-age=3600";
  const stream = fs.createReadStream(filePath);
  stream.on("error", () => {
    res.writeHead(500);
    res.end("Unable to read file.");
  });
  res.writeHead(200, { "Content-Type": contentType, "Cache-Control": cacheControl });
  stream.pipe(res);
}

function createApp() {
  return async function app(req, res) {
    applySecurityHeaders(res);
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    try {
      if (url.pathname.startsWith("/api/")) {
        await handleApi(req, res, url);
      } else if (req.method === "GET" || req.method === "HEAD") {
        serveStatic(req, res, url.pathname);
      } else {
        jsonResponse(res, 405, { error: "Method not allowed." });
      }
    } catch (error) {
      console.error("Unhandled request error:", error);
      if (!res.headersSent) {
        jsonResponse(res, error.status || 500, {
          error: error.status ? error.message : "Unexpected server error."
        });
      } else {
        res.end();
      }
    }
  };
}

module.exports = { createApp };
