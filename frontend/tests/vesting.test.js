const assert = require('assert');

// The linear vesting formula used in the UI:
// matured = principal * min(elapsed, duration) / duration
function calculateMaturedBalance(principal, startTime, duration, currentTime) {
  if (duration <= 0) return 0;
  const elapsed = Math.max(0, currentTime - startTime);
  if (elapsed >= duration) {
    return principal;
  }
  return (principal * elapsed) / duration;
}

console.log("▶ Running frontend linear vesting mathematical tests...");

try {
  // Test case 1: Elapsed time is exactly 0
  assert.strictEqual(calculateMaturedBalance(1000, 100, 50, 100), 0);
  console.log("✓ Test case 1 passed: 0% elapsed returns 0 matured tokens.");

  // Test case 2: Elapsed time is half the duration
  assert.strictEqual(calculateMaturedBalance(1000, 100, 50, 125), 500);
  console.log("✓ Test case 2 passed: 50% elapsed returns 50% matured tokens.");

  // Test case 3: Elapsed time is equal to duration
  assert.strictEqual(calculateMaturedBalance(1000, 100, 50, 150), 1000);
  console.log("✓ Test case 3 passed: 100% elapsed returns full principal.");

  // Test case 4: Elapsed time exceeds duration
  assert.strictEqual(calculateMaturedBalance(1000, 100, 50, 200), 1000);
  console.log("✓ Test case 4 passed: Elapsed time exceeding duration is capped at principal.");

  // Test case 5: Negative elapsed time (clock offset error)
  assert.strictEqual(calculateMaturedBalance(1000, 100, 50, 50), 0);
  console.log("✓ Test case 5 passed: Negative elapsed time handles safely and returns 0.");

  console.log("\n\x1b[32m🎉 All 5 frontend math unit tests passed successfully!\x1b[0m");
  process.exit(0);
} catch (error) {
  console.error("❌ Frontend test failed:", error);
  process.exit(1);
}
