/**
 * service/schedulerService.js
 *
 * Scheduling Algorithm:
 * - Sort tasks by Impact descending (highest impact first = highest priority)
 * - For tasks with equal Impact, sort by Duration ascending (shorter jobs first)
 * - Assign each task to the depot that has the most remaining MechanicHours
 *   and can still accommodate the task's Duration (greedy best-fit)
 * - Tasks that cannot fit in any depot are marked as "unscheduled"
 *
 * No external algorithm libraries are used — pure JS implementation.
 */
const { Log } = require("../middleware/logger");

/**
 * Schedules vehicle maintenance tasks across available depots.
 * @param {Array<{ TaskID: string, Duration: number, Impact: number }>} vehicles
 * @param {Array<{ ID: number, MechanicHours: number }>} depots
 * @returns {Promise<object>} Scheduling result with assignments and summary
 */
async function scheduleTasks(vehicles, depots) {
  await Log("backend", "info", "service", `Scheduling: ${vehicles.length} tasks, ${depots.length} depots`);

  // Deep copy depots to track remaining hours without mutating originals
  const depotState = depots.map((d) => ({
    id: d.ID,
    totalHours: d.MechanicHours,
    remainingHours: d.MechanicHours,
    assignedTasks: [],
  }));

  // Sort tasks: highest Impact first, then shortest Duration first (tie-break)
  const sortedTasks = [...vehicles].sort((a, b) => {
    if (b.Impact !== a.Impact) return b.Impact - a.Impact;
    return a.Duration - b.Duration;
  });

  await Log("backend", "debug", "service", "Tasks sorted by Impact desc, Duration asc");

  const scheduled = [];
  const unscheduled = [];

  for (const task of sortedTasks) {
    // Find the depot with the most remaining hours that can fit this task
    let bestDepot = null;
    let bestRemainingHours = -1;

    for (const depot of depotState) {
      if (depot.remainingHours >= task.Duration && depot.remainingHours > bestRemainingHours) {
        bestDepot = depot;
        bestRemainingHours = depot.remainingHours;
      }
    }

    if (bestDepot) {
      bestDepot.remainingHours -= task.Duration;
      bestDepot.assignedTasks.push(task.TaskID);
      scheduled.push({
        taskID: task.TaskID,
        depotID: bestDepot.id,
        duration: task.Duration,
        impact: task.Impact,
        depotRemainingHours: bestDepot.remainingHours,
      });
    } else {
      unscheduled.push({
        taskID: task.TaskID,
        duration: task.Duration,
        impact: task.Impact,
        reason: "No depot has sufficient remaining mechanic hours",
      });
      await Log("backend", "warn", "service", `Task ${task.TaskID.substring(0,8)} unschedulable`);
    }
  }

  // Build summary per depot
  const depotSummary = depotState.map((d) => ({
    depotID: d.id,
    totalHours: d.totalHours,
    usedHours: d.totalHours - d.remainingHours,
    remainingHours: d.remainingHours,
    utilisation: `${(((d.totalHours - d.remainingHours) / d.totalHours) * 100).toFixed(1)}%`,
    tasksAssigned: d.assignedTasks.length,
  }));

  await Log("backend", "info", "service", `Done: ${scheduled.length} scheduled, ${unscheduled.length} not`);

  return {
    summary: {
      totalTasks: vehicles.length,
      scheduledCount: scheduled.length,
      unscheduledCount: unscheduled.length,
    },
    depotSummary,
    scheduled,
    unscheduled,
  };
}

module.exports = { scheduleTasks };
