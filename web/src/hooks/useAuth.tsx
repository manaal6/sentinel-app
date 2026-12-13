import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { ApiError, api, clearAuth, loadAuth, saveAuth, type StoredAuth } from "../lib/api";

interface AuthContextValue {
  auth: StoredAuth | null;
  isAuthenticated: boolean;
  isOwner: boolean;
  role: StoredAuth["role"] | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [auth, setAuth] = useState<StoredAuth | null>(() => loadAuth());

  const login = useCallback(
    async (email: string, password: string) => {
      const tokens = await api.login(email, password);
      const next: StoredAuth = {
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        role: tokens.role,
        email: tokens.email,
      };
      saveAuth(next);
      queryClient.clear();
      setAuth(next);
    },
    [queryClient],
  );

  const logout = useCallback(() => {
    clearAuth();
    queryClient.clear();
    setAuth(null);
  }, [queryClient]);

  useEffect(() => {
    const handler = () => {
      clearAuth();
      queryClient.clear();
      setAuth(null);
    };
    window.addEventListener("sentinel:unauthorized", handler);
    return () => window.removeEventListener("sentinel:unauthorized", handler);
  }, [queryClient]);

  useEffect(() => {
    if (!loadAuth()?.access_token) return;
    let cancelled = false;
    api
      .me()
      .then((user) => {
        if (cancelled) return;
        const current = loadAuth();
        if (current && (current.role !== user.role || current.email !== user.email)) {
          const next = { ...current, role: user.role, email: user.email };
          saveAuth(next);
          setAuth(next);
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) {
          clearAuth();
          setAuth(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      auth,
      isAuthenticated: Boolean(auth),
      isOwner: auth?.role === "owner",
      role: auth?.role ?? null,
      login,
      logout,
    }),
    [auth, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
