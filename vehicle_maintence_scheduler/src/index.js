/**
 * index.js — Entry point for the Vehicle Maintenance Scheduler API
 * Start: node src/index.js
 */
const express = require("express");
const { PORT } = require("./config/env");
const { requestLogger, Log } = require("./middleware/logger");
const schedulerRoutes = require("./route/schedulerRoutes");

const app = express();

// Parse JSON bodies
app.use(express.json());

// Log every incoming request
app.use(requestLogger);

// Health check
app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok", service: "vehicle_maintence_scheduler" });
});

// Mount scheduler routes
app.use("/api", schedulerRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// Global error handler
app.use((err, req, res, next) => {
  Log("backend", "fatal", "handler", `Unhandled error: ${err.message}`).catch(() => {});
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, async () => {
  await Log("backend", "info", "service", `Scheduler running on port ${PORT}`);
  console.log(`Server running on http://localhost:${PORT}`);
  console.log("Endpoints:");
  console.log(`  GET http://localhost:${PORT}/api/schedule`);
  console.log(`  GET http://localhost:${PORT}/api/depots`);
  console.log(`  GET http://localhost:${PORT}/api/vehicles`);
});
