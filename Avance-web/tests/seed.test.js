const test = require("node:test");
const assert = require("node:assert/strict");
const { seedDatabase } = require("../src/seed");

test("seed database includes V2 product modules", () => {
  const db = seedDatabase();
  assert.equal(db.meta.version, 2);
  assert.ok(db.destinations.length >= 12);
  assert.ok(db.campaigns.length >= 3);
  assert.ok(Array.isArray(db.checkIns));
  assert.ok(Array.isArray(db.loyaltyTransactions));
  assert.ok(Array.isArray(db.rewards));
});

test("destinations include transport and departure information", () => {
  const db = seedDatabase();
  for (const destination of db.destinations) {
    assert.ok(destination.transportMode);
    assert.ok(destination.operator);
    assert.ok(destination.boardingPoint);
    assert.ok(Array.isArray(destination.departureSlots));
    assert.ok(destination.departureSlots.length > 0);
  }
});

test("demo customer can present the check-in flow", () => {
  const db = seedDatabase();
  const reservation = db.reservations.find((item) => item.id === "res_demo_1");
  const travel = new Date(`${reservation.travelDate}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const daysUntil = Math.ceil((travel.getTime() - today.getTime()) / 86_400_000);
  assert.equal(reservation.status, "confirmed");
  assert.ok(daysUntil >= 0 && daysUntil <= 90);
});
