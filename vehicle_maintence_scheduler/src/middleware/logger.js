/**
 * middleware/logger.js
 * Wraps the shared logging_middleware for use in this service.
 */
const path = require("path");
// Reference the shared logging_middleware package
const { Log } = require(path.resolve(__dirname, "../../../logging_middleware/index"));

/**
 * Express request logger middleware
 */
function requestLogger(req, res, next) {
  Log("backend", "info", "middleware", `${req.method} ${req.path} - Request received`).catch(() => {});
  next();
}

module.exports = { requestLogger, Log };
