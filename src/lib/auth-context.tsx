import React, { createContext, useCallback, useContext, useState } from 'react';
import type { UserProfile } from './types.ts';

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  savedIds: string[];
  setSession: (token: string, user: UserProfile) => void;
  setUser: (user: UserProfile | null) => void;
  setSavedIds: React.Dispatch<React.SetStateAction<string[]>>;
  logout: () => void;
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Session token is kept strictly in React memory (never persisted to browser storage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>([]);

  const authFetch = useCallback(
    async (input: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (init.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      return fetch(input, { ...init, headers });
    },
    [token]
  );

  const fetchSavedWithToken = useCallback(async (activeToken: string) => {
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { user: UserProfile; savedIds: string[] };
        setUser(data.user);
        setSavedIds(data.savedIds ?? []);
      }
    } catch {
      // Ignore network hiccup on initial sync
    }
  }, []);

  const setSession = useCallback(
    (newToken: string, newUser: UserProfile) => {
      setToken(newToken);
      setUser(newUser);
      void fetchSavedWithToken(newToken);
    },
    [fetchSavedWithToken]
  );

  const refreshMe = useCallback(async () => {
    if (!token) return;
    await fetchSavedWithToken(token);
  }, [token, fetchSavedWithToken]);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setSavedIds([]);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        savedIds,
        setSession,
        setUser,
        setSavedIds,
        logout,
        authFetch,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
