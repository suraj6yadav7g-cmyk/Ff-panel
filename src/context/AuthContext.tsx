import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { auth, googleAuthProvider } from '../lib/firebase';
import { AppNotification, UserProfile } from '../types/store';

interface AuthContextValue {
  firebaseUser: User | null;
  dbUser: UserProfile | null;
  notifications: AppNotification[];
  authLoading: boolean;
  authBusy: boolean;
  authError: string | null;
  clearAuthError: () => void;
  adminToken: string | null;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  setAdminToken: (token: string | null) => void;
  refreshAccount: () => Promise<void>;
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);
  const [dbUser, setDbUser] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [authLoading, setAuthLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const loadAccount = useCallback(async (user: User | null, token: string | null) => {
    if (!user || !token) {
      setDbUser(null);
      try {
        const res = await fetch('/api/notifications');
        if (res.ok) {
          const data = await res.json();
          setNotifications(data.notifications ?? []);
        }
      } catch {
        // Ignore network fetch error on unauthenticated boot
      }
      return;
    }

    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setDbUser(data.user ?? null);
        setNotifications(data.notifications ?? []);
      }
    } catch (err) {
      console.error('Failed to sync account:', err);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const token = await user.getIdToken();
          setIdToken(token);
          await loadAccount(user, token);
        } catch {
          setIdToken(null);
          setDbUser(null);
        }
      } else {
        setIdToken(null);
        await loadAccount(null, null);
      }
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, [loadAccount]);

  const signInWithGoogle = useCallback(async () => {
    if (authBusy) return;
    setAuthBusy(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const token = await cred.user.getIdToken();
      setFirebaseUser(cred.user);
      setIdToken(token);
      await loadAccount(cred.user, token);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      if (code === 'auth/popup-blocked') {
        setAuthError(
          'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.'
        );
      } else {
        setAuthError('Google sign-in could not be completed. Please try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  }, [authBusy, loadAccount]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setFirebaseUser(null);
    setIdToken(null);
    setDbUser(null);
    setAdminToken(null);
    setAuthError(null);
    await loadAccount(null, null);
  }, [loadAccount]);

  const refreshAccount = useCallback(async () => {
    if (firebaseUser) {
      const freshToken = await firebaseUser.getIdToken(true);
      setIdToken(freshToken);
      await loadAccount(firebaseUser, freshToken);
    } else {
      await loadAccount(null, null);
    }
  }, [firebaseUser, loadAccount]);

  const apiFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers || {});
      if (firebaseUser) {
        const activeToken = idToken || (await firebaseUser.getIdToken());
        if (activeToken) {
          headers.set('Authorization', `Bearer ${activeToken}`);
        }
      }
      if (adminToken) {
        headers.set('X-Admin-Token', adminToken);
      }
      const res = await fetch(url, { ...init, headers });
      if (
        res.status === 401 &&
        adminToken &&
        url.startsWith('/api/admin/') &&
        !url.startsWith('/api/admin/auth/')
      ) {
        setAdminToken(null);
      }
      return res;
    },
    [firebaseUser, idToken, adminToken]
  );

  const isAdmin = Boolean(adminToken);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        dbUser,
        notifications,
        authLoading,
        authBusy,
        authError,
        clearAuthError,
        adminToken,
        isAdmin,
        signInWithGoogle,
        signOutUser,
        setAdminToken,
        refreshAccount,
        apiFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
