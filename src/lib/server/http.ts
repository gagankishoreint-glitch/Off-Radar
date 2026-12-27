import { NextResponse } from 'next/server';

export const MAX_JSON_BYTES = 64 * 1024;

export function jsonError(status: number, error: string, extra?: Record<string, unknown>): NextResponse {
    return NextResponse.json({ error, ...extra }, { status });
}

export function tooManyRequests(retryAfterSeconds: number): NextResponse {
    return NextResponse.json(
        { error: 'Too many requests. Please wait a moment and try again.' },
        { status: 429, headers: { 'Retry-After': String(Math.max(1, retryAfterSeconds)) } },
    );
}

/**
 * Logs the real error on the server and returns a generic message to the client.
 * Provider errors can contain project IDs, model names and quota details.
 */
export function serverError(scope: string, error: unknown): NextResponse {
    console.error(`[${scope}]`, error);
    return jsonError(500, 'Something went wrong. Please try again.');
}

export type JsonBodyResult =
    | { ok: true; body: unknown }
    | { ok: false; response: NextResponse };

export async function readJsonBody(request: Request, maxBytes = MAX_JSON_BYTES): Promise<JsonBodyResult> {
    const declared = Number(request.headers.get('content-length') ?? '0');
    if (declared > maxBytes) {
        return { ok: false, response: jsonError(413, 'Request is too large.') };
    }

    const text = await request.text();
    if (new TextEncoder().encode(text).length > maxBytes) {
        return { ok: false, response: jsonError(413, 'Request is too large.') };
    }

    try {
        return { ok: true, body: JSON.parse(text) };
    } catch {
        return { ok: false, response: jsonError(400, 'Request body must be valid JSON.') };
    }
}
