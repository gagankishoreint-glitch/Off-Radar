'use client';

import { auth } from '@/lib/firebase/config';

/**
 * fetch() that attaches the signed-in user's Firebase ID token as a Bearer header.
 * Guests send no header; the server then answers 401 for AI routes.
 */
export async function authorizedFetch(input: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    const user = auth?.currentUser;
    if (user) {
        headers.set('Authorization', `Bearer ${await user.getIdToken()}`);
    }
    return fetch(input, { ...init, headers });
}
