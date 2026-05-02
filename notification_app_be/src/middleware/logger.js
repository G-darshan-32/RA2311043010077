/**
 * middleware/logger.js — Wraps shared logging_middleware
 */
const path = require("path");
const { Log } = require(path.resolve(__dirname, "../../../logging_middleware/index"));

function requestLogger(req, res, next) {
  Log("backend", "info", "middleware", `${req.method} ${req.path} - Request received`).catch(() => {});
  next();
}

module.exports = { requestLogger, Log };
