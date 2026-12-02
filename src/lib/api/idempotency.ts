/**
 * Idempotency store ensuring duplicate retries carrying the same Idempotency-Key
 * return the original response instead of executing side effects twice.
 */
interface CachedResponse {
  status: number;
  body: unknown;
  createdAt: number;
}

class IdempotencyStore {
  private cache = new Map<string, CachedResponse>();
  private readonly ttlMs: number;

  constructor(ttlMs = 10 * 60 * 1000) {
    this.ttlMs = ttlMs;
  }

  public get(scope: string, key: string | null): CachedResponse | null {
    if (!key) return null;
    const composite = `${scope}:${key}`;
    const entry = this.cache.get(composite);
    if (!entry) return null;

    if (Date.now() - entry.createdAt > this.ttlMs) {
      this.cache.delete(composite);
      return null;
    }
    return entry;
  }

  public set(scope: string, key: string | null, status: number, body: unknown): void {
    if (!key) return;
    const composite = `${scope}:${key}`;
    this.cache.set(composite, {
      status,
      body,
      createdAt: Date.now(),
    });

    if (this.cache.size > 500) {
      const now = Date.now();
      for (const [k, v] of this.cache.entries()) {
        if (now - v.createdAt > this.ttlMs) {
          this.cache.delete(k);
        }
      }
    }
  }

  public clear(): void {
    this.cache.clear();
  }
}

export const idempotencyStore = new IdempotencyStore();
