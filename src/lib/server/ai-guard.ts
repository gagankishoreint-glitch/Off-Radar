import { NextResponse } from 'next/server';
import { authenticate } from '@/lib/server/auth';
import { rateLimit } from '@/lib/server/rate-limit';
import { jsonError, tooManyRequests } from '@/lib/server/http';
import { geminiClient } from '@/lib/ai/gemini-client';

export const AI_RATE_LIMIT = { limit: 20, windowMs: 60_000 } as const;

export type AIGuardResult =
    | { ok: true; uid: string }
    | { ok: false; response: NextResponse };

/**
 * Shared gate for every paid AI route: sign-in, per-user rate limit, then configuration.
 * Order matters: unauthenticated callers never learn whether AI is configured.
 */
export async function guardAIRequest(request: Request): Promise<AIGuardResult> {
    const auth = await authenticate(request);
    if (!auth.ok) return { ok: false, response: jsonError(auth.status, auth.error) };

    const limit = rateLimit(`ai:${auth.uid}`, AI_RATE_LIMIT.limit, AI_RATE_LIMIT.windowMs);
    if (!limit.allowed) return { ok: false, response: tooManyRequests(limit.retryAfterSeconds) };

    if (!geminiClient.configured) {
        return { ok: false, response: jsonError(503, 'AI features are not configured.', { configured: false }) };
    }

    return { ok: true, uid: auth.uid };
}
