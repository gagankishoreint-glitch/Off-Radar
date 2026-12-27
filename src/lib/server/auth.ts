import { adminAuth } from '@/lib/firebase/admin';

export type AuthResult =
    | { ok: true; uid: string }
    | { ok: false; status: 401 | 503; error: string };

/**
 * Verifies the Firebase ID token sent as `Authorization: Bearer <token>`.
 * Fails closed: if the Admin SDK is not configured, nothing is allowed through.
 */
export async function authenticate(request: Request): Promise<AuthResult> {
    // Check the request before server configuration, so anonymous callers learn nothing about setup.
    const match = /^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization') ?? '');
    if (!match) {
        return { ok: false, status: 401, error: 'Sign in to use this feature.' };
    }

    if (!adminAuth) {
        return { ok: false, status: 503, error: 'Sign-in is not configured on this server.' };
    }

    try {
        const decoded = await adminAuth.verifyIdToken(match[1]);
        return { ok: true, uid: decoded.uid };
    } catch {
        return { ok: false, status: 401, error: 'Your session has expired. Sign in again.' };
    }
}
