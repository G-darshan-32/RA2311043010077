/**
 * route/schedulerRoutes.js
 * Defines all routes for the vehicle maintenance scheduler API.
 */
const express = require("express");
const router = express.Router();
const {
  getSchedule,
  getDepotsHandler,
  getVehiclesHandler,
} = require("../controller/schedulerController");

// GET /api/schedule — run the full scheduling algorithm
router.get("/schedule", getSchedule);

// GET /api/depots — fetch raw depot data
router.get("/depots", getDepotsHandler);

// GET /api/vehicles — fetch raw vehicle/task data
router.get("/vehicles", getVehiclesHandler);

module.exports = router;
