/**
 * index.js — Entry point for the Campus Notification Microservice
 * Start: node src/index.js
 */
const express = require("express");
const { PORT } = require("./config/env");
const { requestLogger, Log } = require("./middleware/logger");
const notificationRoutes = require("./route/notificationRoutes");

const app = express();

app.use(express.json());
app.use(requestLogger);

// Mount notification routes
app.use("/api/notifications", notificationRoutes);

// Health check
app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok", service: "notification_app_be" });
});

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
  await Log("backend", "info", "service", `Notification service on port ${PORT}`);
  console.log(`Server running on http://localhost:${PORT}`);
  console.log("Endpoints:");
  console.log(`  GET http://localhost:${PORT}/api/notifications`);
  console.log(`  GET http://localhost:${PORT}/api/notifications/priority?n=10`);
});
