export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSec: number;
}

export interface SlidingWindowLimiter {
  check: (key: string, nowMs?: number) => RateLimitResult;
  reset: (key?: string) => void;
}

/**
 * In-memory sliding-window rate limiter keyed by client IP + route bucket.
 * Suitable for single-node / serverless burst protection; can be backed by Redis in multi-region prod.
 */
export function createRateLimiter(options: {
  maxRequests: number;
  windowMs: number;
}): SlidingWindowLimiter {
  const hits = new Map<string, number[]>();

  return {
    check(key: string, nowMs: number = Date.now()): RateLimitResult {
      const cutoff = nowMs - options.windowMs;
      const existing = hits.get(key) ?? [];
      const active = existing.filter((ts) => ts > cutoff);

      if (active.length >= options.maxRequests) {
        const oldest = active[0] ?? nowMs;
        const retryAfterSec = Math.max(
          1,
          Math.ceil((oldest + options.windowMs - nowMs) / 1000),
        );
        hits.set(key, active);
        return {
          allowed: false,
          limit: options.maxRequests,
          remaining: 0,
          retryAfterSec,
        };
      }

      active.push(nowMs);
      hits.set(key, active);

      // Periodic lightweight cleanup to bound map size
      if (hits.size > 5000) {
        for (const [k, list] of hits.entries()) {
          if (list.every((ts) => ts <= cutoff)) {
            hits.delete(k);
          }
        }
      }

      return {
        allowed: true,
        limit: options.maxRequests,
        remaining: Math.max(0, options.maxRequests - active.length),
        retryAfterSec: 0,
      };
    },

    reset(key?: string) {
      if (key) {
        hits.delete(key);
      } else {
        hits.clear();
      }
    },
  };
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

// 20 slot holds per 10 minutes per IP
export const publicHoldLimiter = createRateLimiter({
  maxRequests: 20,
  windowMs: 10 * 60 * 1000,
});

// 8 confirmed public bookings per 10 minutes per IP
export const publicBookLimiter = createRateLimiter({
  maxRequests: 8,
  windowMs: 10 * 60 * 1000,
});

// 60 public slot lookups per 5 minutes per IP
export const publicSlotsLimiter = createRateLimiter({
  maxRequests: 60,
  windowMs: 5 * 60 * 1000,
});
