/**
 * logging_middleware/index.js
 * Reusable logging package that sends structured logs to the evaluation test server.
 * Usage: const { Log } = require('./logging_middleware');
 *        Log("backend", "info", "service", "Server started on port 3000");
 */

require("dotenv").config();
const axios = require("axios");

const TEST_SERVER_BASE = "http://20.207.122.201/evaluation-service";

// Valid constraint values (lowercase only)
const VALID_STACKS = ["backend", "frontend"];
const VALID_LEVELS = ["debug", "info", "warn", "error", "fatal"];
const VALID_PACKAGES_BACKEND = [
  "cache", "controller", "cron_job", "db", "domain",
  "handler", "repository", "route", "service",
];
const VALID_PACKAGES_SHARED = ["auth", "config", "middleware", "utils"];
const VALID_PACKAGES_FRONTEND = ["api", "component", "hook", "page", "state", "style"];

// In-memory token cache to avoid re-fetching on every log call
let cachedToken = null;

/**
 * Fetches a fresh Bearer token from the test server using credentials in .env
 * @returns {Promise<string>} Bearer token
 */
async function getAuthToken() {
  if (cachedToken) return cachedToken;

  const { EMAIL, NAME, ROLL_NO, ACCESS_CODE, CLIENT_ID, CLIENT_SECRET } = process.env;

  if (!CLIENT_ID || !CLIENT_SECRET) {
    throw new Error(
      "Missing CLIENT_ID or CLIENT_SECRET in .env — register first and save your credentials."
    );
  }

  const response = await axios.post(`${TEST_SERVER_BASE}/auth`, {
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

/**
 * Validates that the provided values match the allowed constraint values.
 * @param {string} stack
 * @param {string} level
 * @param {string} pkg
 */
function validateParams(stack, level, pkg) {
  if (!VALID_STACKS.includes(stack)) {
    throw new Error(`Invalid stack "${stack}". Must be one of: ${VALID_STACKS.join(", ")}`);
  }
  if (!VALID_LEVELS.includes(level)) {
    throw new Error(`Invalid level "${level}". Must be one of: ${VALID_LEVELS.join(", ")}`);
  }

  const allValidPackages = [
    ...VALID_PACKAGES_BACKEND,
    ...VALID_PACKAGES_SHARED,
    ...VALID_PACKAGES_FRONTEND,
  ];
  if (!allValidPackages.includes(pkg)) {
    throw new Error(`Invalid package "${pkg}". Must be one of: ${allValidPackages.join(", ")}`);
  }
}

/**
 * Core Log function — sends a structured log entry to the test server.
 * @param {string} stack   - "backend" | "frontend"
 * @param {string} level   - "debug" | "info" | "warn" | "error" | "fatal"
 * @param {string} pkg     - e.g. "handler", "service", "db", "middleware", etc.
 * @param {string} message - Descriptive log message
 * @returns {Promise<{ logID: string, message: string }>}
 */
async function Log(stack, level, pkg, message) {
  try {
    // Validate inputs before making the API call
    validateParams(stack, level, pkg);

    // API enforces max 48 characters on message field
    const safeMessage = message.length > 48 ? message.substring(0, 48) : message;

    const token = await getAuthToken();

    const response = await axios.post(
      `${TEST_SERVER_BASE}/logs`,
      {
        stack,
        level,
        package: pkg,
        message: safeMessage,
      },
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      }
    );

    // Print to local console as well for developer visibility
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] [${level.toUpperCase()}] [${stack}/${pkg}] ${message}`);

    return response.data;
  } catch (err) {
    // If token expired, clear cache and retry once
    if (err.response && err.response.status === 401 && cachedToken) {
      cachedToken = null;
      return Log(stack, level, pkg, message);
    }

    const errMsg = err.response?.data || err.message;
    console.error(`[LOG ERROR] Failed to send log: ${JSON.stringify(errMsg)}`);
    throw err;
  }
}

/**
 * Clears the cached auth token (useful for testing or token rotation)
 */
function clearTokenCache() {
  cachedToken = null;
}

module.exports = { Log, clearTokenCache };
