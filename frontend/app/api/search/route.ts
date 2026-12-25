import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError, computeMatchScore } from "@/lib/serverHelpers";
import { computeEtaBand } from "@/lib/security";
import type { InventoryItem } from "@/lib/types";

/**
 * Hardened public/catalog keyword search:
 * - Strictly excludes ALL customer-owned private stock (owner_type = 'customer').
 * - Redacts supplier name, node_id, phone, exact coordinates, exact distance,
 *   exact stock count, and exact ETA — returning only allow-listed catalog fields
 *   plus a coarse ETA band.
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const q = url.searchParams.get("q") || "";
    const cluster = url.searchParams.get("cluster") || "All";
    const category = url.searchParams.get("category") || "All";

    const db = getSupabaseAdmin();
    let query = db
      .from("inventory_items")
      .select(
        "id, raw_name, normalized_name, model_number, manufacturer, category, description, unit_price_inr, lead_time_hours, condition, availability_type, specs, cluster, require_anonymous, owner_type"
      )
      .eq("owner_type", "vendor")
      .gt("quantity", 0);

    if (cluster && cluster !== "All") {
      query = query.eq("cluster", cluster);
    }
    if (category && category !== "All") {
      query = query.eq("category", category);
    }

    const { data: inv, error } = await query;
    if (error) throw error;

    const results = [];
    for (const item of (inv || []) as Partial<InventoryItem>[]) {
      const matchScore = computeMatchScore(q, item as InventoryItem);
      if (q.trim() && matchScore < 45) continue;

      results.push({
        id: item.id,
        raw_name: item.raw_name,
        normalized_name: item.normalized_name,
        model_number: item.model_number,
        manufacturer: item.manufacturer,
        category: item.category,
        description: item.description,
        unit_price_inr: Number(item.unit_price_inr || 0),
        condition: item.condition,
        availability_type: item.availability_type,
        specs: item.specs || {},
        cluster: item.cluster || "Nagpur MIDC",
        requires_anonymous: Boolean(item.require_anonymous),
        eta_band: computeEtaBand(Number(item.lead_time_hours || 2)),
        match_score: matchScore,
        combined_score: matchScore,
        // Explicitly redacted — never reveal identity, exact stock, or exact distance:
        node_id: null,
        node_name: "Verified Local Supplier",
        node_type: "Hidden for anonymity",
        verified: true,
      });
    }

    results.sort((a, b) => b.combined_score - a.combined_score);
    return NextResponse.json({ count: results.length, results });
  } catch (err) {
    return apiError(err);
  }
}
