// Maps Firebase Auth error codes to messages a student can act on.

const MESSAGES: Record<string, string> = {
    'auth/invalid-credential': 'Incorrect email or password.',
    'auth/wrong-password': 'Incorrect email or password.',
    'auth/user-not-found': 'Incorrect email or password.',
    'auth/email-already-in-use': 'An account with this email already exists.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/weak-password': 'Password should be at least 6 characters.',
    'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
    'auth/network-request-failed': 'Network error. Check your connection and try again.',
    'auth/popup-closed-by-user': 'Sign-in was cancelled.',
    'auth/cancelled-popup-request': 'Sign-in was cancelled.',
    'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow pop-ups and try again.',
};

export interface AuthFailure extends Error {
    code?: string;
}

/** Builds an Error with a user-facing message and the original Firebase code attached. */
export function toAuthError(error: unknown, fallback: string): AuthFailure {
    const code = typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code)
        : undefined;
    const message = (code && MESSAGES[code]) || fallback;
    const failure: AuthFailure = new Error(message);
    failure.code = code;
    return failure;
}
