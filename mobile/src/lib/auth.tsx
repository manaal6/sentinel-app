import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { api, setUnauthorizedHandler } from "./api";
import {
  clearStoredSession,
  loadStoredSession,
  persistSession,
  setSession,
} from "./session";
import type { Role, Session } from "./types";

type AuthValue = {
  ready: boolean;
  session: Session | null;
  role: Role | null;
  isOwner: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setLocal] = useState<Session | null>(null);

  const logout = useCallback(async () => {
    setSession(null);
    setLocal(null);
    await clearStoredSession();
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void logout();
    });
    loadStoredSession()
      .then((stored) => setLocal(stored))
      .finally(() => setReady(true));
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const login = useCallback(async (email: string, password: string) => {
    const result = await api.login(email.trim().toLowerCase(), password);
    const next: Session = { ...result };
    await persistSession(next);
    setLocal(next);
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      ready,
      session,
      role: session?.role ?? null,
      isOwner: session?.role === "owner",
      login,
      logout,
    }),
    [ready, session, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
