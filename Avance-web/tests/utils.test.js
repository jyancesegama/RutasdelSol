const test = require("node:test");
const assert = require("node:assert/strict");
const {
  calculateTotal,
  calculateTripTotal,
  calculateLoyaltyPoints,
  loyaltyTier,
  slugify,
  isEmail,
  isFutureDate
} = require("../src/utils");

test("calculateTotal applies quantity and discount", () => {
  assert.equal(calculateTotal(100, 3, 10), 270);
});

test("slugify removes accents and separators", () => {
  assert.equal(slugify("Cusco Mágico 2026"), "cusco-magico-2026");
});

test("isEmail validates common email format", () => {
  assert.equal(isEmail("student@utp.edu.pe"), true);
  assert.equal(isEmail("invalid-email"), false);
});

test("isFutureDate accepts a distant future date", () => {
  assert.equal(isFutureDate("2099-01-01"), true);
});


test("calculateTripTotal combines percentage and fixed benefits", () => {
  assert.deepEqual(calculateTripTotal(500, 2, 10, 10, 25), {
    baseTotal: 1000,
    totalDiscountPercent: 20,
    percentageDiscountAmount: 200,
    fixedDiscount: 25,
    total: 775
  });
});

test("calculateTripTotal caps combined percentage at 35 percent", () => {
  assert.equal(calculateTripTotal(100, 1, 25, 20, 0).total, 65);
});

test("calculateLoyaltyPoints supports campaign multipliers", () => {
  assert.equal(calculateLoyaltyPoints(850, 2), 170);
});

test("loyaltyTier resolves program levels", () => {
  assert.equal(loyaltyTier(0), "Explorador");
  assert.equal(loyaltyTier(1500), "Viajero");
  assert.equal(loyaltyTier(5000), "Aventurero");
  assert.equal(loyaltyTier(10000), "Embajador");
});
