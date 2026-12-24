import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError, computeMatchScore, haversineKm } from "@/lib/serverHelpers";
import type { InventoryItem, NodeItem, SearchResultItem } from "@/lib/types";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const q = url.searchParams.get("q") || "";
    const cluster = url.searchParams.get("cluster") || "All";
    const userLat = Number(url.searchParams.get("user_lat") ?? 21.125);
    const userLng = Number(url.searchParams.get("user_lng") ?? 78.99);

    const db = getSupabaseAdmin();
    const [{ data: inv, error: iErr }, { data: nodes, error: nErr }] = await Promise.all([
      db.from("inventory_items").select("*"),
      db.from("nodes").select("*"),
    ]);
    if (iErr) throw iErr;
    if (nErr) throw nErr;

    const nodeMap = new Map<number, NodeItem>((nodes || []).map((n) => [n.id, n]));
    const results: SearchResultItem[] = [];

    for (const item of (inv || []) as InventoryItem[]) {
      const node = nodeMap.get(item.node_id);
      if (!node) continue;
      if (cluster && cluster !== "All" && node.cluster !== cluster) continue;

      const matchScore = computeMatchScore(q, item);
      if (q.trim() && matchScore < 45) continue;

      const distKm = Number(haversineKm(userLat, userLng, node.lat, node.lng).toFixed(2));
      const pickupEtaMins = Math.max(5, Math.round((distKm / 30) * 60 + node.avg_response_mins));
      const proximityScore = Math.max(0, 100 - distKm * 2.5);
      const combinedScore = Number(
        (q.trim() ? 0.76 * matchScore + 0.24 * proximityScore : proximityScore).toFixed(1)
      );

      results.push({
        ...item,
        lat: node.lat,
        lng: node.lng,
        phone: node.phone,
        avg_response_mins: node.avg_response_mins,
        verified: node.verified,
        distance_km: distKm,
        pickup_eta_mins: pickupEtaMins,
        match_score: matchScore,
        combined_score: combinedScore,
      });
    }

    results.sort((a, b) => b.combined_score - a.combined_score || a.distance_km - b.distance_km);
    return NextResponse.json({ count: results.length, results });
  } catch (err) {
    return apiError(err);
  }
}
