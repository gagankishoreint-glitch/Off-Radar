// Pure helpers for Firebase configuration checks (no SDK imports, so they are unit-testable).

export const REQUIRED_FIREBASE_CLIENT_KEYS = [
    'apiKey',
    'authDomain',
    'projectId',
    'storageBucket',
    'messagingSenderId',
    'appId',
] as const;

export type FirebaseClientConfig = Partial<Record<(typeof REQUIRED_FIREBASE_CLIENT_KEYS)[number], string | undefined>>;

/**
 * Returns the names of required keys that are missing or blank.
 * Blank strings count as missing: copying `.env.example` without filling it in
 * leaves empty values, which previously looked "configured" and broke at runtime.
 */
export function findMissingFirebaseConfig(config: FirebaseClientConfig): string[] {
    return REQUIRED_FIREBASE_CLIENT_KEYS.filter((key) => {
        const value = config[key];
        return typeof value !== 'string' || value.trim() === '';
    });
}
