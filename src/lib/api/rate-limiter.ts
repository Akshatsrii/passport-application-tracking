/**
 * Sliding-window in-memory rate limiter for protecting mutation endpoints.
 * Designed with clean cleanup to prevent unbounded memory growth.
 */
interface Bucket {
  timestamps: number[];
}

class SlidingWindowRateLimiter {
  private buckets = new Map<string, Bucket>();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests = 60, windowMs = 60_000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  public check(key: string): {
    allowed: boolean;
    limit: number;
    remaining: number;
    resetAtMs: number;
    retryAfterSeconds: number;
  } {
    const now = Date.now();
    const cutoff = now - this.windowMs;
    const bucket = this.buckets.get(key) || { timestamps: [] };

    bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

    if (bucket.timestamps.length >= this.maxRequests) {
      const oldest = bucket.timestamps[0];
      const resetAtMs = oldest + this.windowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((resetAtMs - now) / 1000));
      return {
        allowed: false,
        limit: this.maxRequests,
        remaining: 0,
        resetAtMs,
        retryAfterSeconds,
      };
    }

    bucket.timestamps.push(now);
    this.buckets.set(key, bucket);

    // Opportunistic pruning when map grows large
    if (this.buckets.size > 500) {
      for (const [k, b] of this.buckets.entries()) {
        if (b.timestamps.every((ts) => ts <= cutoff)) {
          this.buckets.delete(k);
        }
      }
    }

    const oldest = bucket.timestamps[0] || now;
    return {
      allowed: true,
      limit: this.maxRequests,
      remaining: Math.max(0, this.maxRequests - bucket.timestamps.length),
      resetAtMs: oldest + this.windowMs,
      retryAfterSeconds: 0,
    };
  }

  public reset() {
    this.buckets.clear();
  }
}

export const mutationRateLimiter = new SlidingWindowRateLimiter(60, 60_000);
export const queryRateLimiter = new SlidingWindowRateLimiter(180, 60_000);
