import { NextResponse } from "next/server";
import type { InventoryItem } from "./types";

export function apiError(err: unknown, fallbackStatus = 500) {
  let message = "Unexpected server error";
  if (err instanceof Error) {
    message = err.message;
  } else if (typeof err === "string") {
    message = err;
  } else if (err && typeof err === "object" && "message" in err && typeof err.message === "string") {
    message = err.message;
  }
  const status = message.toLowerCase().includes("not configured")
    ? 503
    : message.toLowerCase().includes("not found")
      ? 404
      : fallbackStatus;
  return NextResponse.json({ error: message }, { status });
}

export function nowStamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const r = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dPhi = toRad(lat2 - lat1);
  const dLambda = toRad(lng2 - lng1);
  const a =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLambda / 2) ** 2;
  return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function computeMatchScore(query: string, item: InventoryItem): number {
  const q = query.toLowerCase().trim();
  if (!q) return 100;
  const qCompact = q.replace(/[^a-z0-9]/g, "");
  const specText = Object.values(item.specs || {}).join(" ");
  const haystack = `${item.raw_name} ${item.normalized_name} ${item.model_number} ${item.manufacturer} ${item.category} ${specText}`.toLowerCase();
  const hayCompact = haystack.replace(/[^a-z0-9]/g, "");

  if (haystack.includes(q) || (qCompact.length >= 3 && hayCompact.includes(qCompact))) {
    return 96;
  }
  const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
  if (tokens.length === 0) return 0;
  const hits = tokens.filter((t) => {
    const tc = t.replace(/[^a-z0-9]/g, "");
    return haystack.includes(t) || (tc.length >= 2 && hayCompact.includes(tc));
  }).length;
  if (hits === 0) return 0;
  return Math.round((hits / tokens.length) * 90);
}
