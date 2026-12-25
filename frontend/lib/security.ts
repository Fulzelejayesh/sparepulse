import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdmin, getSupabaseAuthServer } from "./supabase/server";
import type { InventoryItem, NodeItem, UserRole } from "./types";

export interface AuthProfile {
  auth_user_id: string;
  app_user_id: string;
  name: string;
  email: string;
  role: UserRole;
  organization: string;
  cluster: string;
  designation: string;
  vendor_node_id: number | null;
  avatar_initials: string;
}

// =============================================================================
// Secret Key Management (server-only)
// =============================================================================
function getEncryptionKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY?.trim();
  if (raw) {
    if (/^[0-9a-fA-F]{64}$/.test(raw)) {
      return Buffer.from(raw, "hex");
    }
    return crypto.createHash("sha256").update(raw).digest();
  }
  // Deterministic dev-only fallback derived from SUPABASE_SERVICE_ROLE_KEY so local
  // tests work without crashing; production MUST set ENCRYPTION_KEY.
  const fallback = process.env.SUPABASE_SERVICE_ROLE_KEY || "sparepulse-dev-only-enc-key";
  return crypto.createHash("sha256").update(`enc:${fallback}`).digest();
}

function getHmacSecret(): string {
  const raw = process.env.HMAC_SECRET?.trim();
  if (raw) return raw;
  const fallback = process.env.SUPABASE_SERVICE_ROLE_KEY || "sparepulse-dev-only-hmac-key";
  return `hmac:${fallback}`;
}

// =============================================================================
// AES-256-GCM Encryption for Supplier Pickup Address & Contact
// =============================================================================
export function encryptSecret(plaintext: string): string {
  if (!plaintext) return "";
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${authTag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptSecret(ciphertext: string | null | undefined): string {
  if (!ciphertext) return "";
  const parts = ciphertext.split(".");
  if (parts.length !== 3) return "";
  const [ivB64, tagB64, dataB64] = parts;
  const key = getEncryptionKey();
  const iv = Buffer.from(ivB64, "base64url");
  const authTag = Buffer.from(tagB64, "base64url");
  const encrypted = Buffer.from(dataB64, "base64url");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}

// =============================================================================
// Random Opaque Codes & HMAC-SHA256 One-Time Handover Codes
// =============================================================================
export function generateOpaquePackageCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(10);
  let out = "PKG-";
  for (let i = 0; i < 10; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function generateHandoverCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashHandoverCode(code: string, salt: string): string {
  return crypto
    .createHmac("sha256", getHmacSecret())
    .update(`${salt}:${code.trim()}`)
    .digest("hex");
}

export function verifyHandoverCodeHash(code: string, salt: string, expectedHash: string): boolean {
  const actualHex = hashHandoverCode(code, salt);
  const actual = Buffer.from(actualHex, "hex");
  const expected = Buffer.from(expectedHash, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

// =============================================================================
// Signed QR Payloads (NO identity included)
// =============================================================================
export interface QrPayload {
  pkg: string;
  leg: "direct" | "leg1" | "leg2";
  exp: number; // unix ms
}

export function signQrPayload(payload: QrPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getHmacSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyQrPayload(token: string): QrPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getHmacSecret())
    .update(encoded)
    .digest("base64url");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as QrPayload;
    if (!parsed.pkg || !parsed.leg || typeof parsed.exp !== "number") return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

// =============================================================================
// Coarse ETA Band (never reveals exact ETA or exact distance)
// =============================================================================
export function computeEtaBand(leadTimeHours: number): string {
  const h = Number(leadTimeHours) || 0;
  if (h <= 1.5) return "1–2 hrs";
  if (h <= 3.5) return "2–4 hrs";
  if (h <= 8) return "4–8 hrs";
  if (h <= 24) return "Same day";
  return "1–2 days";
}

// =============================================================================
// Sliding-Window In-Memory Rate Limiter
// =============================================================================
const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests = 15,
  windowMs = 60_000
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const prev = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (prev.length >= maxRequests) {
    const oldest = prev[0];
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000)),
    };
  }
  prev.push(now);
  rateBuckets.set(key, prev);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - prev.length),
    retryAfterSec: 0,
  };
}

// =============================================================================
// Server-Side Auth & RBAC Helpers
// =============================================================================
export async function getAuthenticatedProfile(): Promise<AuthProfile | null> {
  try {
    const authClient = await getSupabaseAuthServer();
    const {
      data: { user: authUser },
    } = await authClient.auth.getUser();
    if (!authUser) return null;

    const db = getSupabaseAdmin();
    const { data: profile, error } = await db
      .from("profiles")
      .select(
        "id, app_user_id, name, email, role, organization, cluster, designation, vendor_node_id, avatar_initials"
      )
      .eq("id", authUser.id)
      .maybeSingle();

    if (error || !profile) return null;
    return {
      auth_user_id: profile.id,
      app_user_id: profile.app_user_id || profile.id,
      name: profile.name,
      email: profile.email,
      role: profile.role as UserRole,
      organization: profile.organization,
      cluster: profile.cluster,
      designation: profile.designation,
      vendor_node_id: profile.vendor_node_id ?? null,
      avatar_initials: profile.avatar_initials,
    };
  } catch {
    return null;
  }
}

export async function requireRole(
  allowedRoles?: UserRole[]
): Promise<{ profile: AuthProfile; error: null } | { profile: null; error: NextResponse }> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return {
      profile: null,
      error: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }
  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    return {
      profile: null,
      error: NextResponse.json({ error: "Forbidden for your role." }, { status: 403 }),
    };
  }
  return { profile, error: null };
}

// =============================================================================
// Security Audit Logger
// =============================================================================
export async function writeAuditLog(
  db: SupabaseClient,
  entry: {
    actorProfileId?: string | null;
    actorRole: string;
    action: string;
    entityType: string;
    entityId: string;
    metadata?: Record<string, unknown>;
  }
): Promise<void> {
  try {
    await db.from("audit_logs").insert({
      actor_profile_id: entry.actorProfileId ?? null,
      actor_role: entry.actorRole,
      action: entry.action,
      entity_type: entry.entityType,
      entity_id: entry.entityId,
      metadata: entry.metadata || {},
    });
  } catch {
    // Do not break user flows if audit table isn't migrated yet
  }
}

// =============================================================================
// Allow-Listed DTO Mappers (never return raw DB rows with sensitive columns)
// =============================================================================
export function toPublicNodeDto(node: Partial<NodeItem> & { id: number }) {
  // Public directory strips phone, exact coordinates, and stock counts
  return {
    id: node.id,
    name: node.name || "",
    node_type: node.node_type || "",
    cluster: node.cluster || "",
    avg_response_mins: node.avg_response_mins ?? 15,
    verified: Boolean(node.verified),
    capabilities: node.capabilities || ["parts"],
    reliability_score: node.reliability_score ?? 90,
  };
}

export function toOwnerInventoryDto(row: Record<string, unknown>): InventoryItem {
  return {
    id: Number(row.id),
    node_id: row.node_id !== null && row.node_id !== undefined ? Number(row.node_id) : null,
    owner_type: (row.owner_type === "customer" ? "customer" : "vendor") as "vendor" | "customer",
    owner_profile_id: (row.owner_profile_id as string | null) ?? null,
    require_anonymous: Boolean(row.require_anonymous),
    raw_name: String(row.raw_name || ""),
    normalized_name: String(row.normalized_name || ""),
    model_number: String(row.model_number || ""),
    manufacturer: String(row.manufacturer || ""),
    category: row.category as InventoryItem["category"],
    description: String(row.description || ""),
    quantity: Number(row.quantity || 0),
    unit_price_inr: Number(row.unit_price_inr || 0),
    lead_time_hours: Number(row.lead_time_hours || 1),
    condition: row.condition as InventoryItem["condition"],
    availability_type: row.availability_type as InventoryItem["availability_type"],
    expected_lifespan_hours:
      row.expected_lifespan_hours !== null && row.expected_lifespan_hours !== undefined
        ? Number(row.expected_lifespan_hours)
        : undefined,
    specs: (row.specs as InventoryItem["specs"]) || {},
    last_updated: String(row.last_updated || ""),
    node_name: String(row.node_name || ""),
    node_type: String(row.node_type || ""),
    cluster: String(row.cluster || ""),
  };
}
