import { SEED_USERS } from "./seedData";
import type { AuthSession, User, UserRole } from "./types";

const VISIBLE_DEMO_EMAILS = new Set([
  "customer@sparepulse.demo",
  "priya.cust@sparepulse.demo",
  "vendor@sparepulse.demo",
  "rider1@sparepulse.demo",
]);

// Demo credentials shown on /login (2 customers, 1 vendor, 1 delivery rider).
// All 6 accounts remain seeded in Supabase Auth via scripts/seed.ts.
export const DEMO_CREDENTIALS = SEED_USERS.filter((u) =>
  VISIBLE_DEMO_EMAILS.has(u.email.toLowerCase())
).map((u) => ({
  name: u.name,
  email: u.email,
  password: u.demo_password,
  role: u.role,
  organization: u.organization,
  designation: u.designation,
}));

export async function authenticateUser(
  email: string,
  password: string
): Promise<{ session: AuthSession | null; error: string | null }> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password) {
    return { session: null, error: "Please enter both email and password." };
  }
  try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: normalizedEmail, password }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      session?: AuthSession;
      error?: string;
    };
    if (!res.ok || !data.session) {
      return { session: null, error: data.error || "Invalid email or password." };
    }
    return { session: data.session, error: null };
  } catch (err) {
    return {
      session: null,
      error: err instanceof Error ? err.message : "Network error while signing in.",
    };
  }
}

export async function fetchSession(): Promise<AuthSession | null> {
  try {
    const res = await fetch("/api/auth/session", { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { session: AuthSession | null };
    return data.session ?? null;
  } catch {
    return null;
  }
}

export async function logoutUser(): Promise<void> {
  await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
}

export function getDefaultRouteForRole(role: UserRole): string {
  if (role === "vendor") return "/vendor";
  if (role === "delivery") return "/delivery";
  return "/customer";
}

export function canAccessRoute(role: UserRole | null, pathname: string): boolean {
  if (pathname.startsWith("/customer")) {
    return role === "customer";
  }
  if (pathname.startsWith("/vendor")) {
    return role === "vendor";
  }
  if (pathname.startsWith("/delivery")) {
    return role === "delivery";
  }
  return true;
}

export async function updateSessionUser(patch: Partial<User>): Promise<User | null> {
  const res = await fetch("/api/auth/session", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { user: User };
  return data.user ?? null;
}

export async function signupUser(payload: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  organization?: string;
  cluster?: string;
  designation?: string;
  vendor_node_id?: number;
}): Promise<{ user: User | null; error: string | null }> {
  try {
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as { user?: User; error?: string };
    if (!res.ok || !data.user) {
      return { user: null, error: data.error || "Sign-up failed." };
    }
    return { user: data.user, error: null };
  } catch (err) {
    return { user: null, error: err instanceof Error ? err.message : "Network error." };
  }
}

export async function requestPasswordReset(
  email: string
): Promise<{ ok: boolean; message?: string; error?: string }> {
  try {
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      message?: string;
      error?: string;
    };
    if (!res.ok) {
      return { ok: false, error: data.error || "Could not send reset email." };
    }
    return { ok: true, message: data.message };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Network error." };
  }
}

export async function updateUserPassword(
  password: string
): Promise<{ ok: boolean; message?: string; error?: string }> {
  try {
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      message?: string;
      error?: string;
    };
    if (!res.ok) {
      return { ok: false, error: data.error || "Could not update password." };
    }
    return { ok: true, message: data.message };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Network error." };
  }
}
