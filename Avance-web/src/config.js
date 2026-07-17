const path = require("node:path");

const root = path.resolve(__dirname, "..");

const config = Object.freeze({
  root,
  publicDir: path.join(root, "public"),
  dataFile: path.resolve(root, process.env.DATA_FILE || "data/db.json"),
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || "0.0.0.0",
  tokenSecret:
    process.env.TOKEN_SECRET ||
    "development-only-secret-change-before-production-9f207f3f",
  tokenTtlSeconds: 60 * 60 * 8,
  maxBodyBytes: 1_500_000,
});

module.exports = { config };
