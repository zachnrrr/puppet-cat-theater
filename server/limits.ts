const callLogMap = new Map<string, number[]>();

/**
 * Validates if the current session has exceeded its rate limit (max 30 calls/minute).
 * Returns true if permitted, or false if rate limited.
 */
export function checkRateLimit(sessionId: string): boolean {
  const now = Date.now();
  let timestamps = callLogMap.get(sessionId) || [];

  // Filter timestamps to keep only those within the last 60 seconds
  timestamps = timestamps.filter((t) => now - t < 60000);

  if (timestamps.length >= 30) {
    return false; // Rate limit exceeded (30 calls per minute)
  }

  // Record current call timestamp
  timestamps.push(now);
  callLogMap.set(sessionId, timestamps);
  return true;
}
