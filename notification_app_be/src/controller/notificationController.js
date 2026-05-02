/**
 * controller/notificationController.js
 * Handles HTTP requests for the notification microservice.
 */
const { getPriorityInbox } = require("../service/notificationService");
const { Log } = require("../middleware/logger");

/**
 * GET /api/notifications/priority?n=10
 * Returns the top N priority notifications.
 * Query param `n` is optional, defaults to 10.
 */
async function getPriorityNotifications(req, res) {
  try {
    const n = parseInt(req.query.n, 10) || 10;

    if (n <= 0 || n > 1000) {
      return res.status(400).json({
        success: false,
        error: "Query param 'n' must be between 1 and 1000",
      });
    }

    await Log("backend", "info", "controller", `Priority inbox request: top ${n} notifications`);

    const result = await getPriorityInbox(n);

    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    await Log("backend", "error", "handler", `Priority inbox failed: ${err.message}`);
    return res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * GET /api/notifications
 * Returns all notifications (unfiltered) from the test server.
 */
async function getAllNotifications(req, res) {
  try {
    await Log("backend", "info", "controller", "All notifications request received");
    const result = await getPriorityInbox(9999); // fetch all, no limit
    return res.status(200).json({
      success: true,
      total: result.total,
      notifications: result.notifications,
    });
  } catch (err) {
    await Log("backend", "error", "handler", `Get all notifications failed: ${err.message}`);
    return res.status(500).json({ success: false, error: err.message });
  }
}

module.exports = { getPriorityNotifications, getAllNotifications };
