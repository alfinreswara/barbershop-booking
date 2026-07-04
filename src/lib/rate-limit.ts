const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

export function isRateLimited(ip: string, type: 'auth' | 'public', limit: number, windowMs = 60000): boolean {
  const now = Date.now();
  const cacheKey = `${ip}:${type}`;
  const record = rateLimitMap.get(cacheKey);

  if (!record) {
    rateLimitMap.set(cacheKey, { count: 1, resetTime: now + windowMs });
    return false;
  }

  if (now > record.resetTime) {
    rateLimitMap.set(cacheKey, { count: 1, resetTime: now + windowMs });
    return false;
  }

  record.count += 1;
  if (record.count > limit) {
    return true;
  }

  return false;
}
