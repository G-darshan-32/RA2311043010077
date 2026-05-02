/**
 * service/notificationService.js
 *
 * Priority Inbox Algorithm (Stage 6):
 *
 * Priority is determined by:
 *   1. Type weight:  Placement = 3, Result = 2, Event = 1
 *   2. Recency:      More recent timestamps rank higher within the same type weight
 *
 * Score = typeWeight * 1e13 + timestampMs
 * This ensures type always dominates, and recency breaks ties within the same type.
 *
 * For maintaining top-N efficiently as new notifications arrive:
 * We use a min-heap approach (simulated with a sorted array for clarity).
 * In production this would use a proper min-heap / priority queue data structure.
 *
 * No external algorithm libraries used — pure JS.
 */
const { fetchNotifications } = require("../repository/notificationRepo");
const { Log } = require("../middleware/logger");

// Type weight map — Placement > Result > Event
const TYPE_WEIGHT = {
  Placement: 3,
  Result: 2,
  Event: 1,
};

/**
 * Computes a numeric priority score for a notification.
 * Higher score = higher priority.
 * @param {{ Type: string, Timestamp: string }} notification
 * @returns {number}
 */
function computeScore(notification) {
  const weight = TYPE_WEIGHT[notification.Type] ?? 0;
  const timestampMs = new Date(notification.Timestamp).getTime();
  // Multiply weight by a large factor so type always dominates recency
  return weight * 1e13 + timestampMs;
}

/**
 * Returns the top N priority notifications from the full list.
 * Uses a partial sort (no full sort needed for large N).
 * @param {Array} notifications
 * @param {number} n
 * @returns {Array}
 */
function getTopN(notifications, n) {
  // Attach scores
  const scored = notifications.map((notif) => ({
    ...notif,
    _score: computeScore(notif),
  }));

  // Partial selection: find top N without fully sorting the entire array
  // For N << total, this is more efficient than a full sort
  const result = [];

  for (let i = 0; i < Math.min(n, scored.length); i++) {
    let maxIdx = i;
    for (let j = i + 1; j < scored.length; j++) {
      if (scored[j]._score > scored[maxIdx]._score) {
        maxIdx = j;
      }
    }
    // Swap
    [scored[i], scored[maxIdx]] = [scored[maxIdx], scored[i]];
    const { _score, ...clean } = scored[i];
    result.push({ ...clean, priorityScore: _score });
  }

  return result;
}

/**
 * Fetches notifications and returns the top N by priority.
 * @param {number} n - Number of top notifications to return (default 10)
 * @returns {Promise<object>}
 */
async function getPriorityInbox(n = 10) {
  await Log("backend", "info", "service", `Priority inbox requested — top ${n} notifications`);

  const notifications = await fetchNotifications();

  if (!notifications || notifications.length === 0) {
    await Log("backend", "warn", "service", "No notifications found from test server");
    return { total: 0, topN: n, notifications: [] };
  }

  const topNotifications = getTopN(notifications, n);

  await Log(
    "backend",
    "info",
    "service",
    `Priority inbox computed: returning top ${topNotifications.length} of ${notifications.length} notifications`
  );

  return {
    total: notifications.length,
    topN: n,
    notifications: topNotifications,
  };
}

module.exports = { getPriorityInbox };
