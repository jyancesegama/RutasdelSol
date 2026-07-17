const fs = require("node:fs");
const { config } = require("../src/config");
const { initializeDatabase } = require("../src/database");

if (fs.existsSync(config.dataFile)) {
  fs.unlinkSync(config.dataFile);
}
initializeDatabase();
console.log(`Database reset completed: ${config.dataFile}`);
