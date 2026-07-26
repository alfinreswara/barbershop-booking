/**
 * Best-effort, in-memory rate limiter.
 *
 * LIMITATION: state lives in the process. On serverless/multi-instance hosts
 * (Vercel, Cloud Run, autoscaled Node) every instance keeps its own counter, so
 * the effective limit is `limit × instanceCount` and resets on cold start. It
 * raises the cost of naive abuse; it is NOT a security control. For real limits
 * back this with Redis/Upstash or the platform's edge rate limiting.
 */

type Bucket = { count: number; resetTime: number };

const rateLimitMap = new Map<string, Bucket>();

/** Hard cap so a flood of unique IPs cannot grow the map without bound. */
const MAX_TRACKED_KEYS = 10_000;

/** Drop every bucket whose window has already closed. */
function evictExpired(now: number): void {
  for (const [key, bucket] of rateLimitMap) {
    if (now > bucket.resetTime) rateLimitMap.delete(key);
  }
}

export function isRateLimited(
  ip: string,
  type: 'auth' | 'public',
  limit: number,
  windowMs = 60000
): boolean {
  const now = Date.now();
  const cacheKey = `${ip}:${type}`;
  const record = rateLimitMap.get(cacheKey);

  if (!record || now > record.resetTime) {
    // Sweep before inserting a new key so expired entries never accumulate.
    if (rateLimitMap.size >= MAX_TRACKED_KEYS) {
      evictExpired(now);
      // Still full — every bucket is live. Drop the oldest to bound memory.
      if (rateLimitMap.size >= MAX_TRACKED_KEYS) {
        const oldest = rateLimitMap.keys().next().value;
        if (oldest !== undefined) rateLimitMap.delete(oldest);
      }
    }
    rateLimitMap.set(cacheKey, { count: 1, resetTime: now + windowMs });
    return false;
  }

  record.count += 1;
  return record.count > limit;
}

/** Exposed for tests — clears all tracked buckets. */
export function resetRateLimits(): void {
  rateLimitMap.clear();
}
