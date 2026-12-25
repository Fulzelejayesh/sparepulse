import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import { requireRole } from "@/lib/security";
import type { IncomingMatchDto } from "@/lib/types";

/**
 * Private alert inbox for stock owners (both customers with private listings
 * and vendors). Returns ONLY matches belonging to the caller.
 * Never reveals requester identity on anonymous requests.
 */
export async function GET() {
  try {
    const auth = await requireRole(["customer", "vendor"]);
    if (auth.error) return auth.error;
    const { profile } = auth;

    const db = getSupabaseAdmin();
    let matchQuery = db
      .from("blind_request_matches")
      .select("*")
      .order("created_at", { ascending: false });

    if (profile.role === "customer") {
      matchQuery = matchQuery
        .eq("owner_type", "customer")
        .eq("owner_profile_id", profile.auth_user_id);
    } else {
      if (!profile.vendor_node_id) {
        return NextResponse.json({ count: 0, matches: [] });
      }
      matchQuery = matchQuery
        .eq("owner_type", "vendor")
        .eq("owner_node_id", profile.vendor_node_id);
    }

    const { data: matches, error } = await matchQuery;
    if (error) throw error;
    if (!matches || matches.length === 0) {
      return NextResponse.json({ count: 0, matches: [] });
    }

    const reqIds = Array.from(new Set(matches.map((m) => m.request_id)));
    const invIds = Array.from(new Set(matches.map((m) => m.inventory_item_id)));

    const [{ data: reqRows }, { data: invRows }] = await Promise.all([
      db
        .from("blind_requests")
        .select("id, package_code, category, part_query, target_model, quantity, urgency, requested_anonymous, effective_anonymous, created_at")
        .in("id", reqIds),
      db
        .from("inventory_items")
        .select("id, normalized_name")
        .in("id", invIds),
    ]);

    const reqMap = new Map((reqRows || []).map((r) => [r.id, r]));
    const invMap = new Map((invRows || []).map((i) => [i.id, i.normalized_name]));

    const result: IncomingMatchDto[] = matches
      .map((m) => {
        const r = reqMap.get(m.request_id);
        if (!r) return null;
        const isAnon = Boolean(r.effective_anonymous || r.requested_anonymous || m.supplier_requires_anonymous);
        return {
          match_id: m.id,
          request_id: m.request_id,
          package_code: r.package_code,
          category: r.category,
          part_query: r.part_query,
          target_model: r.target_model,
          quantity: r.quantity,
          urgency: r.urgency,
          requested_anonymous: Boolean(r.requested_anonymous),
          supplier_requires_anonymous: Boolean(m.supplier_requires_anonymous),
          compatibility_status: m.compatibility_status,
          compatibility_score: m.compatibility_score,
          unit_price_inr: Number(m.unit_price_inr || 0),
          status: m.status,
          inventory_item_name: invMap.get(m.inventory_item_id) || "Listed part",
          branding_warning: isAnon && m.status === "accepted",
          created_at: m.created_at,
        } satisfies IncomingMatchDto;
      })
      .filter((x): x is IncomingMatchDto => x !== null);

    return NextResponse.json({ count: result.length, matches: result });
  } catch (err) {
    return apiError(err);
  }
}
