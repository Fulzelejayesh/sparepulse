import { SEED_USERS } from "./seedData";
import type { AuthSession, User, UserRole } from "./types";

const SESSION_KEY = "sparepulse_auth_session_v1";

// Provider-independent authentication interface.
// Swap the implementation below with Supabase Auth (or another IdP) without changing UI components.
export const DEMO_CREDENTIALS = SEED_USERS.map((u) => ({
  name: u.name,
  email: u.email,
  password: u.demo_password,
  role: u.role,
  organization: u.organization,
  designation: u.designation,
}));

function stripPassword(u: User & { demo_password?: string }): User {
  const { demo_password: _ignored, ...safe } = u;
  void _ignored;
  return safe;
}

let memorySession: AuthSession | null = null;

export function authenticateUser(
  email: string,
  password: string
): { session: AuthSession | null; error: string | null } {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password) {
    return { session: null, error: "Please enter both email and password." };
  }
  const found = SEED_USERS.find(
    (u) => u.email.toLowerCase() === normalizedEmail
  );
  if (!found || found.demo_password !== password) {
    return {
      session: null,
      error: "Invalid demo credentials. Use one of the demo accounts shown below.",
    };
  }

  const session: AuthSession = {
    user: stripPassword(found),
    token: `mock-jwt-${found.id}-${Date.now()}`,
    logged_in_at: new Date().toISOString(),
    is_mock: true,
  };
  saveSession(session);
  return { session, error: null };
}

export function saveSession(session: AuthSession | null): void {
  memorySession = session;
  if (typeof window === "undefined") return;
  try {
    if (session) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore storage errors in restricted contexts
  }
}

export function getSession(): AuthSession | null {
  if (typeof window === "undefined") return memorySession;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.user?.id || !parsed?.user?.role) return null;
    memorySession = parsed;
    return parsed;
  } catch {
    return null;
  }
}

export function logoutUser(): void {
  saveSession(null);
}

export function getDefaultRouteForRole(role: UserRole): string {
  return role === "engineer" ? "/engineer" : "/vendor";
}

export function canAccessRoute(role: UserRole | null, pathname: string): boolean {
  if (pathname.startsWith("/engineer")) {
    return role === "engineer";
  }
  if (pathname.startsWith("/vendor")) {
    return role === "vendor";
  }
  return true;
}

export function updateSessionUser(patch: Partial<User>): AuthSession | null {
  const current = getSession();
  if (!current) return null;
  const updated: AuthSession = {
    ...current,
    user: { ...current.user, ...patch, id: current.user.id, role: current.user.role },
  };
  saveSession(updated);
  return updated;
}
