// Authentication Context Provider
// Manages Firebase authentication state and provides auth methods

'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import {
    User,
    signInWithPopup,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signOut as firebaseSignOut,
    GoogleAuthProvider,
    onAuthStateChanged,
} from 'firebase/auth';
import { auth, isFirebaseConfigured } from '@/lib/firebase/config';
import { toAuthError } from '@/lib/firebase/auth-errors';

interface AuthContextType {
    user: User | null;
    loading: boolean;
    signInWithGoogle: () => Promise<void>;
    signInWithEmail: (email: string, password: string) => Promise<void>;
    signUpWithEmail: (email: string, password: string) => Promise<void>;
    signOut: () => Promise<void>;
    isConfigured: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    // Loading only starts true when Firebase is configured; otherwise there is nothing to wait for.
    const [loading, setLoading] = useState(isFirebaseConfigured);

    useEffect(() => {
        if (!isFirebaseConfigured || !auth) {
            console.warn('[Auth] Firebase not configured - auth disabled');
            return;
        }

        const unsubscribe = onAuthStateChanged(auth, (user) => {
            setUser(user);
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    const signInWithGoogle = async () => {
        if (!isFirebaseConfigured || !auth) {
            throw new Error('Firebase not configured. Please set up Firebase Authentication.');
        }

        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({
            prompt: 'select_account',
        });

        try {
            const result = await signInWithPopup(auth, provider);
            console.info('[Auth] Google sign-in successful');
        } catch (error: unknown) {
            console.error('[Auth] Google sign-in error:', (error as { code?: string })?.code ?? 'unknown');
            throw toAuthError(error, 'Google sign-in failed. Please try again.');
        }
    };

    const signInWithEmail = async (email: string, password: string) => {
        if (!isFirebaseConfigured || !auth) {
            throw new Error('Firebase not configured');
        }

        try {
            await signInWithEmailAndPassword(auth, email, password);
            console.info('[Auth] Email sign-in successful');
        } catch (error: unknown) {
            console.error('[Auth] Email sign-in error:', (error as { code?: string })?.code ?? 'unknown');
            throw toAuthError(error, 'Sign in failed. Please try again.');
        }
    };

    const signUpWithEmail = async (email: string, password: string) => {
        if (!isFirebaseConfigured || !auth) {
            throw new Error('Firebase not configured');
        }

        try {
            await createUserWithEmailAndPassword(auth, email, password);
            console.info('[Auth] Email sign-up successful');
        } catch (error: unknown) {
            console.error('[Auth] Email sign-up error:', (error as { code?: string })?.code ?? 'unknown');
            throw toAuthError(error, 'Sign up failed. Please try again.');
        }
    };

    const signOut = async () => {
        if (!isFirebaseConfigured || !auth) {
            throw new Error('Firebase not configured');
        }

        try {
            await firebaseSignOut(auth);
            console.info('[Auth] Sign out successful');
        } catch (error: unknown) {
            console.error('[Auth] Sign out error:', (error as { code?: string })?.code ?? 'unknown');
            throw toAuthError(error, 'Sign out failed. Please try again.');
        }
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                loading,
                signInWithGoogle,
                signInWithEmail,
                signUpWithEmail,
                signOut,
                isConfigured: isFirebaseConfigured,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
