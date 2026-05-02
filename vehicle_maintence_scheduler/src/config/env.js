/**
 * config/env.js
 * Centralised environment configuration
 */
require("dotenv").config({ path: require("path").resolve(__dirname, "../../.env") });

module.exports = {
  PORT: process.env.PORT || 4000,
  TEST_SERVER: "http://20.207.122.201/evaluation-service",
  CLIENT_ID: process.env.CLIENT_ID,
  CLIENT_SECRET: process.env.CLIENT_SECRET,
  ACCESS_CODE: process.env.ACCESS_CODE,
  ROLL_NO: process.env.ROLL_NO,
  EMAIL: process.env.EMAIL,
  NAME: process.env.NAME,
};
