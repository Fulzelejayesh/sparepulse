import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import { checkRateLimit, requireRole, writeAuditLog } from "@/lib/security";
import type { ProcurementRequest } from "@/lib/types";

export async function GET(req: Request) {
  try {
    const auth = await requireRole(["customer", "vendor"]);
    if (auth.error) return auth.error;
    const { profile } = auth;

    const db = getSupabaseAdmin();
    let query = db
      .from("procurement_requests")
      .select("*")
      .order("created_at", { ascending: false });

    // Strict server-side ownership scoping
    if (profile.role === "customer") {
      query = query.eq("requester_user_id", profile.app_user_id);
    } else if (profile.role === "vendor") {
      if (!profile.vendor_node_id) return NextResponse.json({ count: 0, requests: [] });
      query = query.eq("vendor_node_id", profile.vendor_node_id);
    }

    const url = new URL(req.url);
    void url;
    const { data, error } = await query;
    if (error) throw error;
    return NextResponse.json({ count: (data || []).length, requests: data || [] });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const auth = await requireRole(["customer"]);
    if (auth.error) return auth.error;
    const { profile } = auth;

    const rl = checkRateLimit(`procurement:${profile.auth_user_id}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please wait before submitting again." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const input = (await req.json()) as Omit<
      ProcurementRequest,
      "id" | "status" | "created_at" | "updated_at"
    >;

    const db = getSupabaseAdmin();

    // Prevent self-request and block direct requests for private customer stock
    if (input.inventory_item_id) {
      const { data: inv } = await db
        .from("inventory_items")
        .select("id, owner_type, owner_profile_id, node_id, node_name, require_anonymous, unit_price_inr, lead_time_hours")
        .eq("id", input.inventory_item_id)
        .maybeSingle();

      if (!inv) {
        return NextResponse.json({ error: "Part listing not found." }, { status: 404 });
      }
      if (inv.owner_profile_id && inv.owner_profile_id === profile.auth_user_id) {
        return NextResponse.json(
          { error: "You cannot request your own listed spare part." },
          { status: 400 }
        );
      }
      if (inv.owner_type === "customer" || inv.require_anonymous) {
        return NextResponse.json(
          {
            error:
              "This part requires an anonymous blind request. Use the Blind Request flow instead.",
          },
          { status: 403 }
        );
      }
    }

    const now = new Date().toISOString().slice(0, 19);
    const created: ProcurementRequest = {
      ...input,
      id: `PRC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      requester_user_id: profile.app_user_id,
      requester_name: profile.name,
      status: "Pending",
      created_at: now,
      updated_at: now,
    };

    const { data, error } = await db
      .from("procurement_requests")
      .insert(created)
      .select("*")
      .single();
    if (error) throw error;

    await writeAuditLog(db, {
      actorProfileId: profile.auth_user_id,
      actorRole: profile.role,
      action: "procurement.created",
      entityType: "procurement_request",
      entityId: created.id,
    });

    return NextResponse.json({ request: data }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
