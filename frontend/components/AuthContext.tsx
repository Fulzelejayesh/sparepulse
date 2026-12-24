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
  fetchSession,
  logoutUser,
  updateSessionUser,
} from "@/lib/auth";
import type { AuthSession, User } from "@/lib/types";

interface AuthContextValue {
  session: AuthSession | null;
  user: User | null;
  ready: boolean;
  login: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; user?: User }>;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<User>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    fetchSession().then((s) => {
      if (active) {
        setSession(s);
        setReady(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await authenticateUser(email, password);
    if (res.session) {
      setSession(res.session);
      return { ok: true, user: res.session.user };
    }
    return { ok: false, error: res.error || "Login failed." };
  }, []);

  const logout = useCallback(async () => {
    await logoutUser();
    setSession(null);
  }, []);

  const updateProfile = useCallback(async (patch: Partial<User>) => {
    const updatedUser = await updateSessionUser(patch);
    if (updatedUser) {
      setSession((prev) => (prev ? { ...prev, user: updatedUser } : prev));
    }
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
