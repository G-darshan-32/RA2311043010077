/**
 * controller/schedulerController.js
 * Handles HTTP requests for the vehicle maintenance scheduler.
 */
const { getDepots, getVehicles } = require("../repository/testServerRepo");
const { scheduleTasks } = require("../service/schedulerService");
const { Log } = require("../middleware/logger");

/**
 * GET /api/schedule
 * Fetches vehicles and depots from the test server, runs the scheduler,
 * and returns the full assignment plan.
 */
async function getSchedule(req, res) {
  try {
    await Log("backend", "info", "controller", "Schedule request received — fetching data from test server");

    const [depots, vehicles] = await Promise.all([getDepots(), getVehicles()]);

    await Log("backend", "debug", "controller", `Data fetched: ${depots.length} depots, ${vehicles.length} vehicles`);

    const result = await scheduleTasks(vehicles, depots);

    await Log("backend", "info", "controller", "Schedule computed successfully, sending response");

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    await Log("backend", "error", "handler", `Schedule computation failed: ${err.message}`);
    return res.status(500).json({
      success: false,
      error: "Failed to compute schedule",
      details: err.message,
    });
  }
}

/**
 * GET /api/depots
 * Returns raw depot data from the test server.
 */
async function getDepotsHandler(req, res) {
  try {
    await Log("backend", "info", "controller", "Depots request received");
    const depots = await getDepots();
    return res.status(200).json({ success: true, depots });
  } catch (err) {
    await Log("backend", "error", "handler", `Failed to fetch depots: ${err.message}`);
    return res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * GET /api/vehicles
 * Returns raw vehicle/task data from the test server.
 */
async function getVehiclesHandler(req, res) {
  try {
    await Log("backend", "info", "controller", "Vehicles request received");
    const vehicles = await getVehicles();
    return res.status(200).json({ success: true, vehicles });
  } catch (err) {
    await Log("backend", "error", "handler", `Failed to fetch vehicles: ${err.message}`);
    return res.status(500).json({ success: false, error: err.message });
  }
}

module.exports = { getSchedule, getDepotsHandler, getVehiclesHandler };
