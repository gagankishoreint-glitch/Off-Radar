import { describe, it, expect, vi } from 'vitest';

// The Firebase Admin SDK is not configured in tests: adminAuth is null and no network call is made.
vi.mock('@/lib/firebase/admin', () => ({
    adminAuth: null,
    isAdminConfigured: false,
}));

const { POST } = await import('@/app/api/ai/career-chat/route');

const chatRequest = (headers: Record<string, string> = {}) =>
    new Request('http://localhost/api/ai/career-chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify({ message: 'hello' }),
    });

describe('AI route guard', () => {
    it('returns 401 for anonymous callers', async () => {
        const response = await POST(chatRequest() as never);
        expect(response.status).toBe(401);
        const body = await response.json();
        expect(body.error).toMatch(/sign in/i);
    });

    it('does not reveal server configuration to anonymous callers', async () => {
        const response = await POST(chatRequest() as never);
        const body = await response.json();
        expect(JSON.stringify(body)).not.toMatch(/configured|firebase|gcp|vertex/i);
    });

    it('returns 503 when a token is sent but sign-in is not configured', async () => {
        const response = await POST(chatRequest({ authorization: 'Bearer abc.def.ghi' }) as never);
        expect(response.status).toBe(503);
    });
});
