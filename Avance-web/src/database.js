const fs = require("node:fs");
const path = require("node:path");
const { config } = require("./config");
const { seedDatabase } = require("./seed");

let state = null;
let writeQueue = Promise.resolve();

function getTier(lifetimePoints) {
  const points = Number(lifetimePoints || 0);
  if (points >= 10000) return "Embajador";
  if (points >= 5000) return "Aventurero";
  if (points >= 1500) return "Viajero";
  return "Explorador";
}

function migrateState(database) {
  const db = database && typeof database === "object" ? database : seedDatabase();
  db.meta = db.meta || {};
  db.meta.version = 2;
  db.users = Array.isArray(db.users) ? db.users : [];
  db.destinations = Array.isArray(db.destinations) ? db.destinations : [];
  db.reservations = Array.isArray(db.reservations) ? db.reservations : [];
  db.payments = Array.isArray(db.payments) ? db.payments : [];
  db.messages = Array.isArray(db.messages) ? db.messages : [];
  db.audit = Array.isArray(db.audit) ? db.audit : [];
  db.campaigns = Array.isArray(db.campaigns) ? db.campaigns : seedDatabase().campaigns;
  db.checkIns = Array.isArray(db.checkIns) ? db.checkIns : [];
  db.loyaltyTransactions = Array.isArray(db.loyaltyTransactions) ? db.loyaltyTransactions : [];
  db.rewards = Array.isArray(db.rewards) ? db.rewards : [];

  const airDestinationIds = new Set(["dst_cusco", "dst_tarappoto", "dst_iquitos", "dst_mancora"]);
  db.destinations.forEach((destination) => {
    const isAir = airDestinationIds.has(destination.id);
    destination.transportMode ||= isAir ? "Vuelo + traslados" : "Bus turístico";
    destination.operator ||= isAir ? "Rutas del Sol Air Partner" : "Rutas del Sol Express";
    destination.boardingPoint ||= isAir
      ? "Aeropuerto Internacional Jorge Chávez, Lima"
      : "Terminal Rutas del Sol, Javier Prado, Lima";
    destination.departureSlots ||= isAir ? ["06:15", "13:40", "19:20"] : ["06:30", "21:00"];
    destination.baggage ||= isAir ? "Equipaje de mano + 1 maleta de 20 kg" : "1 mochila + 1 equipaje de 20 kg";
  });

  db.users.forEach((user) => {
    user.loyaltyPoints = Number.isFinite(Number(user.loyaltyPoints)) ? Number(user.loyaltyPoints) : 0;
    user.lifetimePoints = Number.isFinite(Number(user.lifetimePoints)) ? Number(user.lifetimePoints) : user.loyaltyPoints;
    user.loyaltyTier = getTier(user.lifetimePoints);
  });

  db.reservations.forEach((reservation) => {
    reservation.departureTime ||= "06:30";
    reservation.transportMode ||= db.destinations.find((item) => item.id === reservation.destinationId)?.transportMode || "Bus turístico";
    reservation.boardingPoint ||= db.destinations.find((item) => item.id === reservation.destinationId)?.boardingPoint || "Terminal Rutas del Sol, Lima";
    reservation.baseTotal = Number(reservation.baseTotal || reservation.unitPrice * reservation.people || reservation.total || 0);
    reservation.campaignDiscountPercent = Number(reservation.campaignDiscountPercent || 0);
    reservation.fixedDiscount = Number(reservation.fixedDiscount || 0);
    reservation.promoCode ||= "";
    reservation.pointsEstimated = Number(reservation.pointsEstimated || Math.floor(Number(reservation.total || 0) / 10));
    reservation.pointsAwarded = Boolean(reservation.pointsAwarded);
  });

  return db;
}


function initializeDatabase() {
  fs.mkdirSync(path.dirname(config.dataFile), { recursive: true });
  if (!fs.existsSync(config.dataFile)) {
    state = migrateState(seedDatabase());
    persistSync();
    return state;
  }
  try {
    state = migrateState(JSON.parse(fs.readFileSync(config.dataFile, "utf8")));
  } catch (error) {
    const backup = `${config.dataFile}.corrupt-${Date.now()}`;
    fs.copyFileSync(config.dataFile, backup);
    state = migrateState(seedDatabase());
    persistSync();
    console.error(`Database was reset. Corrupt backup created at ${backup}`);
  }
  return state;
}

function getDatabase() {
  return state || initializeDatabase();
}

function persistSync() {
  state.meta.updatedAt = new Date().toISOString();
  const tempFile = `${config.dataFile}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(state, null, 2));
  fs.renameSync(tempFile, config.dataFile);
}

function persist() {
  writeQueue = writeQueue.then(async () => {
    state.meta.updatedAt = new Date().toISOString();
    const tempFile = `${config.dataFile}.tmp`;
    await fs.promises.writeFile(tempFile, JSON.stringify(state, null, 2));
    await fs.promises.rename(tempFile, config.dataFile);
  });
  return writeQueue;
}

function mutate(callback) {
  const result = callback(getDatabase());
  return persist().then(() => result);
}

function addAudit(entry) {
  const db = getDatabase();
  db.audit.unshift({
    id: `aud_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    createdAt: new Date().toISOString(),
    ...entry
  });
  db.audit = db.audit.slice(0, 500);
}

module.exports = {
  initializeDatabase,
  getDatabase,
  mutate,
  addAudit
};
