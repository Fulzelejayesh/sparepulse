import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import { requireRole, writeAuditLog } from "@/lib/security";
import type { BlindRequestDto, CategoryType, PartSpecs } from "@/lib/types";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireRole(["customer"]);
    if (auth.error) return auth.error;
    const { profile } = auth;
    const { id } = await context.params;

    const db = getSupabaseAdmin();
    const { data: row, error } = await db
      .from("blind_requests")
      .select("*")
      .eq("id", id)
      .eq("requester_profile_id", profile.auth_user_id)
      .maybeSingle();

    if (error) throw error;
    // Uniform 404 prevents IDOR & ID enumeration
    if (!row) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }

    let hubName: string | undefined;
    if (row.effective_anonymous && row.hub_id) {
      const { data: hub } = await db
        .from("delivery_hubs")
        .select("name")
        .eq("id", row.hub_id)
        .maybeSingle();
      hubName = hub?.name;
    }

    let supplier: { name: string; cluster: string } | undefined;
    if (!row.effective_anonymous && row.accepted_match_id) {
      const { data: match } = await db
        .from("blind_request_matches")
        .select("owner_type, owner_node_id")
        .eq("id", row.accepted_match_id)
        .maybeSingle();
      if (match?.owner_type === "vendor" && match.owner_node_id) {
        const { data: node } = await db
          .from("nodes")
          .select("name, cluster")
          .eq("id", match.owner_node_id)
          .maybeSingle();
        if (node) supplier = { name: node.name, cluster: node.cluster };
      }
    }

    const dto: BlindRequestDto = {
      id: row.id,
      package_code: row.package_code,
      machine_id: row.machine_id,
      category: row.category as CategoryType,
      part_query: row.part_query,
      target_model: row.target_model,
      target_manufacturer: row.target_manufacturer,
      target_specs: (row.target_specs as PartSpecs) || {},
      quantity: row.quantity,
      urgency: row.urgency,
      requested_anonymous: Boolean(row.requested_anonymous),
      effective_anonymous: Boolean(row.effective_anonymous),
      forced_anonymous_by_supplier: Boolean(row.forced_anonymous_by_supplier),
      requester_confirmed: Boolean(row.requester_confirmed),
      status: row.status,
      eta_band: row.eta_band ?? null,
      unit_price_inr: row.unit_price_inr !== null ? Number(row.unit_price_inr) : null,
      total_price_inr: row.total_price_inr !== null ? Number(row.total_price_inr) : null,
      ...(hubName ? { hub_name: hubName } : {}),
      ...(supplier ? { supplier } : {}),
      created_at: row.created_at,
      updated_at: row.updated_at,
    };

    await writeAuditLog(db, {
      actorProfileId: profile.auth_user_id,
      actorRole: profile.role,
      action: "blind_request.viewed",
      entityType: "blind_request",
      entityId: row.id,
    });

    return NextResponse.json({ request: dto });
  } catch (err) {
    return apiError(err);
  }
}
