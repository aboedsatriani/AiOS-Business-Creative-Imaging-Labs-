import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, googleAuthProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  mapUserProfileDoc,
  syncAuthenticatedUser,
} from '../services/coreEngineService';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  CoreUserProfile,
} from '../types/coreEngine';

interface FirebaseAuthContextValue {
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  userProfile: CoreUserProfile | null;
  isAdmin: boolean;
  isSigningIn: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const FirebaseAuthContext = createContext<FirebaseAuthContextValue | null>(null);

export function FirebaseAuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<CoreUserProfile | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setFirebaseUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setUserProfile(null);
        return;
      }

      try {
        const synced = await syncAuthenticatedUser(nextUser);
        setUserProfile(synced);
        setAuthError(null);

        // Sinkronkan ke server OAuth session (HttpOnly cookie + Apple Private Relay + WELCOME 1x + redirect_intent)
        if (nextUser.email) {
          const isApple = nextUser.providerData.some((p) =>
            p.providerId.toLowerCase().includes('apple'),
          );
          const params =
            typeof window !== 'undefined'
              ? new URLSearchParams(window.location.search)
              : null;
          const redirectIntent = params?.get('redirect_intent') ?? undefined;

          void fetch('/api/auth/oauth/sync', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: nextUser.uid,
              email: nextUser.email,
              fullName: nextUser.displayName,
              provider: isApple ? 'apple' : 'google',
              redirectIntent,
            }),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((payload: { redirectTo?: string } | null) => {
              if (
                payload?.redirectTo &&
                redirectIntent &&
                typeof window !== 'undefined' &&
                payload.redirectTo.startsWith('/') &&
                !payload.redirectTo.startsWith('//')
              ) {
                window.history.pushState(null, '', payload.redirectTo);
                window.dispatchEvent(new PopStateEvent('popstate'));
              }
            })
            .catch(() => undefined);
        }
      } catch (err) {
        setAuthError(
          err instanceof Error
            ? 'Gagal menyinkronkan profil pengguna Core Engine.'
            : 'Sinkronisasi akun gagal.',
        );
      }
    });

    return unsubscribe;
  }, []);

  // Quota-efficient single-document live listener on the signed-in user's profile
  const uid = firebaseUser?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) {
      return;
    }

    const userPath = `users/${uid}`;
    const unsubscribe = onSnapshot(
      doc(db, 'users', uid),
      (snapshot) => {
        if (snapshot.exists()) {
          setUserProfile(
            mapUserProfileDoc(snapshot.data() as Record<string, unknown>, snapshot.id),
          );
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, userPath);
      },
    );

    return unsubscribe;
  }, [authReady, uid]);

  const signInWithGoogle = useCallback(async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (error) {
      const code =
        error && typeof error === 'object' && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Jendela login ditutup sebelum autentikasi selesai.');
      } else {
        setAuthError('Tidak dapat masuk dengan Google saat ini. Coba lagi sebentar.');
      }
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
    }).catch(() => undefined);
    setUserProfile(null);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const isAdmin = Boolean(
    firebaseUser?.emailVerified &&
      (firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL ||
        userProfile?.role === 'ADMIN'),
  );

  return (
    <FirebaseAuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        userProfile,
        isAdmin,
        isSigningIn,
        authError,
        signInWithGoogle,
        signOutUser,
        clearAuthError,
      }}
    >
      {children}
    </FirebaseAuthContext.Provider>
  );
}

export function useFirebaseAuth(): FirebaseAuthContextValue {
  const ctx = useContext(FirebaseAuthContext);
  if (!ctx) {
    throw new Error('useFirebaseAuth must be used inside FirebaseAuthProvider');
  }
  return ctx;
}
