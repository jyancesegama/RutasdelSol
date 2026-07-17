const crypto = require("node:crypto");

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || ""));
}

function safeText(value, maxLength = 500) {
  return String(value || "").trim().slice(0, maxLength);
}

function createId(prefix) {
  return `${prefix}_${crypto.randomUUID()}`;
}

function createReservationCode() {
  const random = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `RDS-${new Date().getFullYear()}-${random}`;
}

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function calculateTotal(price, people, discountPercent = 0) {
  const unit = Number(price);
  const quantity = Number(people);
  const discount = Math.min(100, Math.max(0, Number(discountPercent || 0)));
  if (!Number.isFinite(unit) || unit < 0) throw new Error("Invalid price.");
  if (!Number.isInteger(quantity) || quantity < 1) throw new Error("Invalid people count.");
  return roundMoney(unit * quantity * (1 - discount / 100));
}



function calculateTripTotal(price, people, destinationDiscountPercent = 0, campaignDiscountPercent = 0, fixedDiscount = 0) {
  const baseTotal = roundMoney(Number(price) * Number(people));
  const combinedDiscount = Math.min(
    35,
    Math.max(0, Number(destinationDiscountPercent || 0)) + Math.max(0, Number(campaignDiscountPercent || 0))
  );
  const percentageDiscountAmount = roundMoney(baseTotal * (combinedDiscount / 100));
  const fixed = Math.max(0, Number(fixedDiscount || 0));
  const total = roundMoney(Math.max(0, baseTotal - percentageDiscountAmount - fixed));
  return {
    baseTotal,
    totalDiscountPercent: combinedDiscount,
    percentageDiscountAmount,
    fixedDiscount: roundMoney(Math.min(fixed, Math.max(0, baseTotal - percentageDiscountAmount))),
    total
  };
}

function calculateLoyaltyPoints(total, multiplier = 1) {
  const amount = Math.max(0, Number(total || 0));
  const factor = Math.max(1, Number(multiplier || 1));
  return Math.floor((amount / 10) * factor);
}

function loyaltyTier(lifetimePoints) {
  const points = Number(lifetimePoints || 0);
  if (points >= 10000) return "Embajador";
  if (points >= 5000) return "Aventurero";
  if (points >= 1500) return "Viajero";
  return "Explorador";
}

function isFutureDate(value) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return date > today;
}

function slugify(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

function jsonResponse(res, status, body) {
  const payload = Buffer.from(JSON.stringify(body));
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": payload.length,
    "Cache-Control": "no-store",
  });
  res.end(payload);
}

function parseCookies(header) {
  return Object.fromEntries(
    String(header || "")
      .split(";")
      .map((item) => item.trim())
      .filter(Boolean)
      .map((item) => {
        const index = item.indexOf("=");
        return index === -1
          ? [item, ""]
          : [item.slice(0, index), decodeURIComponent(item.slice(index + 1))];
      })
  );
}

module.exports = {
  normalizeEmail,
  isEmail,
  safeText,
  createId,
  createReservationCode,
  roundMoney,
  calculateTotal,
  calculateTripTotal,
  calculateLoyaltyPoints,
  loyaltyTier,
  isFutureDate,
  slugify,
  jsonResponse,
  parseCookies,
};
