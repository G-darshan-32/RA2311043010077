/**
 * repository/testServerRepo.js
 * Fetches depots and vehicles data from the evaluation test server.
 */
const axios = require("axios");
const { TEST_SERVER } = require("../config/env");
const { getToken, clearToken } = require("../auth/tokenService");
const { Log } = require("../middleware/logger");

/**
 * Makes an authenticated GET request, retrying once on 401.
 * @param {string} url
 * @returns {Promise<any>}
 */
async function authGet(url) {
  const token = await getToken();
  try {
    const res = await axios.get(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
  } catch (err) {
    if (err.response?.status === 401) {
      clearToken();
      const freshToken = await getToken();
      const res = await axios.get(url, {
        headers: { Authorization: `Bearer ${freshToken}` },
      });
      return res.data;
    }
    throw err;
  }
}

/**
 * Fetches all depots from the test server.
 * @returns {Promise<Array<{ ID: number, MechanicHours: number }>>}
 */
async function getDepots() {
  await Log("backend", "info", "repository", "Fetching depots from test server");
  const data = await authGet(`${TEST_SERVER}/depots`);
  await Log("backend", "info", "repository", `Fetched ${data.depots.length} depots successfully`);
  return data.depots;
}

/**
 * Fetches all vehicles/tasks from the test server.
 * @returns {Promise<Array<{ TaskID: string, Duration: number, Impact: number }>>}
 */
async function getVehicles() {
  await Log("backend", "info", "repository", "Fetching vehicles from test server");
  const data = await authGet(`${TEST_SERVER}/vehicles`);
  await Log("backend", "info", "repository", `Fetched ${data.vehicles.length} vehicles successfully`);
  return data.vehicles;
}

module.exports = { getDepots, getVehicles };
