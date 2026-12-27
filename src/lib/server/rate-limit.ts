// Fixed-window rate limiter kept in process memory.
// Good enough to stop a single client from hammering a route. On multi-instance
// serverless hosting each instance keeps its own counters, so use an edge limiter
// (or a shared store) if you need a strict global limit.

interface Bucket {
    count: number;
    resetAt: number;
}

const buckets = new Map<string, Bucket>();
const MAX_TRACKED_KEYS = 10_000;

export interface RateLimitResult {
    allowed: boolean;
    retryAfterSeconds: number;
}

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): RateLimitResult {
    if (buckets.size > MAX_TRACKED_KEYS) {
        for (const [storedKey, bucket] of buckets) {
            if (bucket.resetAt <= now) buckets.delete(storedKey);
        }
    }

    const current = buckets.get(key);
    if (!current || current.resetAt <= now) {
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        return { allowed: true, retryAfterSeconds: 0 };
    }

    if (current.count >= limit) {
        return { allowed: false, retryAfterSeconds: Math.ceil((current.resetAt - now) / 1000) };
    }

    current.count += 1;
    return { allowed: true, retryAfterSeconds: 0 };
}

/** Best-effort client address for anonymous rate limiting. */
export function clientAddress(request: Request): string {
    const forwarded = request.headers.get('x-forwarded-for');
    if (forwarded) return forwarded.split(',')[0].trim();
    return request.headers.get('x-real-ip') ?? 'unknown';
}
