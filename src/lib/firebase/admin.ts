// Firebase Admin SDK (server-side only). Used to verify Firebase ID tokens on API routes.
// Firestore is not used by the app yet, so it is intentionally not initialised here.

import { initializeApp, cert, getApps, getApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';

interface AdminEnv {
    projectId: string;
    clientEmail: string;
    privateKey: string;
}

function readAdminEnv(): AdminEnv | null {
    const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
    const rawKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;
    if (!projectId || !clientEmail || !rawKey) return null;
    // Env files store the key with literal "\n" sequences; convert them back to newlines.
    return { projectId, clientEmail, privateKey: rawKey.replace(/\\n/g, '\n') };
}

let adminAuth: Auth | null = null;

const adminEnv = readAdminEnv();
if (adminEnv) {
    try {
        const app: App = getApps().length ? getApp() : initializeApp({ credential: cert(adminEnv) });
        adminAuth = getAuth(app);
    } catch (error) {
        // Never log the key itself; the SDK error message is enough to diagnose a bad value.
        console.error('[Firebase Admin] Initialisation failed:', error instanceof Error ? error.message : 'unknown error');
    }
} else {
    console.warn('[Firebase Admin] Configuration missing. Authenticated AI features are disabled.');
}

export const isAdminConfigured = adminAuth !== null;
export { adminAuth };
