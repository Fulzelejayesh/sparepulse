"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  authenticateUser,
  getSession,
  logoutUser,
  updateSessionUser,
} from "@/lib/auth";
import type { AuthSession, User } from "@/lib/types";

interface AuthContextValue {
  session: AuthSession | null;
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => { ok: boolean; error?: string; user?: User };
  logout: () => void;
  updateProfile: (patch: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setSession(getSession());
    setReady(true);
  }, []);

  const login = useCallback((email: string, password: string) => {
    const res = authenticateUser(email, password);
    if (res.session) {
      setSession(res.session);
      return { ok: true, user: res.session.user };
    }
    return { ok: false, error: res.error || "Login failed." };
  }, []);

  const logout = useCallback(() => {
    logoutUser();
    setSession(null);
  }, []);

  const updateProfile = useCallback((patch: Partial<User>) => {
    const updated = updateSessionUser(patch);
    if (updated) setSession(updated);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        ready,
        login,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return ctx;
}
