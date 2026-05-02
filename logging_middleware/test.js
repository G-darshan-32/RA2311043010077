/**
 * test.js — Quick smoke test for the logging middleware
 * Run: node test.js
 * Make sure .env is configured with your credentials first.
 */

const { Log } = require("./index");

async function runTests() {
  console.log("Testing logging middleware...\n");

  try {
    // Test 1: info log from service layer
    const r1 = await Log("backend", "info", "service", "Logging middleware test started");
    console.log("Test 1 passed:", r1);

    // Test 2: error log from handler layer
    const r2 = await Log("backend", "error", "handler", "received string, expected bool");
    console.log("Test 2 passed:", r2);

    // Test 3: fatal log from db layer
    const r3 = await Log("backend", "fatal", "db", "Critical database connection failure.");
    console.log("Test 3 passed:", r3);

    // Test 4: debug log from middleware
    const r4 = await Log("backend", "debug", "middleware", "Request received at /api/vehicles");
    console.log("Test 4 passed:", r4);

    console.log("\nAll tests passed.");
  } catch (err) {
    console.error("Test failed:", err.message);
  }
}

runTests();
