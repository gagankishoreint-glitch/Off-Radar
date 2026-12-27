// Firebase client configuration (browser). Auth only; the app keeps its data in local storage.
import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { findMissingFirebaseConfig } from './env';

const firebaseConfig = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const missingVars = findMissingFirebaseConfig(firebaseConfig);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;

if (missingVars.length === 0) {
    try {
        app = getApps().length ? getApp() : initializeApp(firebaseConfig as Record<string, string>);
        auth = getAuth(app);
    } catch (error) {
        // A malformed key should degrade to offline mode, not crash the whole app on import.
        console.error('[Firebase] Initialisation failed:', error instanceof Error ? error.message : 'unknown error');
        app = null;
        auth = null;
    }
} else if (typeof window !== 'undefined') {
    console.warn('[Firebase] Client configuration incomplete. Running without sign-in. Missing:', missingVars.join(', '));
}

export const isFirebaseConfigured = auth !== null;
export { app, auth };
