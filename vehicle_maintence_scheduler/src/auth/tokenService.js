/**
 * auth/tokenService.js
 * Handles fetching and caching the Bearer token from the test server.
 */
const axios = require("axios");
const { TEST_SERVER, CLIENT_ID, CLIENT_SECRET, ACCESS_CODE, ROLL_NO, EMAIL, NAME } = require("../config/env");

let cachedToken = null;

/**
 * Returns a valid Bearer token, fetching a new one if not cached.
 * @returns {Promise<string>}
 */
async function getToken() {
  if (cachedToken) return cachedToken;

  const response = await axios.post(`${TEST_SERVER}/auth`, {
    email: EMAIL,
    name: NAME,
    rollNo: ROLL_NO,
    accessCode: ACCESS_CODE,
    clientID: CLIENT_ID,
    clientSecret: CLIENT_SECRET,
  });

  cachedToken = response.data.access_token;
  return cachedToken;
}

function clearToken() {
  cachedToken = null;
}

module.exports = { getToken, clearToken };
