/**
 * repository/notificationRepo.js
 * Fetches notifications from the evaluation test server.
 */
const axios = require("axios");
const { TEST_SERVER } = require("../config/env");
const { getToken, clearToken } = require("../auth/tokenService");
const { Log } = require("../middleware/logger");

/**
 * Fetches all notifications from the test server (protected route).
 * @returns {Promise<Array<{ ID: string, Type: string, Message: string, Timestamp: string }>>}
 */
async function fetchNotifications() {
  await Log("backend", "info", "repository", "Fetching notifications from test server");

  const token = await getToken();

  try {
    const res = await axios.get(`${TEST_SERVER}/notifications`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    const notifications = res.data.notifications;
    await Log("backend", "info", "repository", `Fetched ${notifications.length} notifications successfully`);
    return notifications;
  } catch (err) {
    if (err.response?.status === 401) {
      // Token expired — refresh and retry
      clearToken();
      await Log("backend", "warn", "repository", "Token expired, refreshing and retrying");
      const freshToken = await getToken();
      const res = await axios.get(`${TEST_SERVER}/notifications`, {
        headers: { Authorization: `Bearer ${freshToken}` },
      });
      return res.data.notifications;
    }
    await Log("backend", "error", "repository", `Failed to fetch notifications: ${err.message}`);
    throw err;
  }
}

module.exports = { fetchNotifications };
