/**
 * Computes the matured balance for a vesting vault at a given timestamp
 * using the linear continuous vesting formula:
 * matured = principal * min(elapsed, duration) / duration
 */
export function calculateMaturedBalance(
  principal: number,
  startTime: number,
  duration: number,
  currentTime: number
): number {
  if (duration <= 0) return 0;
  const elapsed = Math.max(0, currentTime - startTime);
  if (elapsed >= duration) {
    return principal;
  }
  return (principal * elapsed) / duration;
}
