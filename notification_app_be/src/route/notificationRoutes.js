/**
 * route/notificationRoutes.js
 * API routes for the campus notification microservice.
 */
const express = require("express");
const router = express.Router();
const {
  getPriorityNotifications,
  getAllNotifications,
} = require("../controller/notificationController");

// GET /api/notifications/priority?n=10 — top N priority inbox
router.get("/priority", getPriorityNotifications);

// GET /api/notifications — all notifications
router.get("/", getAllNotifications);

module.exports = router;
