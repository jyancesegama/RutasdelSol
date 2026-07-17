const http = require("node:http");
const { createApp } = require("./src/app");
const { config } = require("./src/config");
const { initializeDatabase } = require("./src/database");

initializeDatabase();

const server = http.createServer(createApp());

server.listen(config.port, config.host, () => {
  console.log(`Rutas del Sol server running at http://localhost:${config.port}`);
});

function shutdown(signal) {
  console.log(`${signal} received. Shutting down gracefully.`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
