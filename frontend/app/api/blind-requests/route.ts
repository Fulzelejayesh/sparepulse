import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import { evaluateCompatibility } from "@/lib/compatibilityEngine";
import {
  checkRateLimit,
  computeEtaBand,
  generateOpaquePackageCode,
  requireRole,
  writeAuditLog,
} from "@/lib/security";
import type { BlindRequestDto, CategoryType, PartSpecs } from "@/lib/types";

function toRequesterBlindDto(
  row: Record<string, unknown>,
  hubName?: string | null,
  supplierInfo?: { name: string; cluster: string } | null
): BlindRequestDto {
  const effectiveAnonymous = Boolean(row.effective_anonymous);
  const dto: BlindRequestDto = {
    id: String(row.id),
    package_code: String(row.package_code),
    machine_id: String(row.machine_id),
    category: row.category as CategoryType,
    part_query: String(row.part_query || ""),
    target_model: String(row.target_model || ""),
    target_manufacturer: String(row.target_manufacturer || ""),
    target_specs: (row.target_specs as PartSpecs) || {},
    quantity: Number(row.quantity || 1),
    urgency: row.urgency as BlindRequestDto["urgency"],
    requested_anonymous: Boolean(row.requested_anonymous),
    effective_anonymous: effectiveAnonymous,
    forced_anonymous_by_supplier: Boolean(row.forced_anonymous_by_supplier),
    requester_confirmed: Boolean(row.requester_confirmed),
    status: row.status as BlindRequestDto["status"],
    eta_band: (row.eta_band as string | null) ?? null,
    unit_price_inr:
      row.unit_price_inr !== null && row.unit_price_inr !== undefined
        ? Number(row.unit_price_inr)
        : null,
    total_price_inr:
      row.total_price_inr !== null && row.total_price_inr !== undefined
        ? Number(row.total_price_inr)
        : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };

  if (hubName && effectiveAnonymous) {
    dto.hub_name = hubName;
  }
  // NEVER include supplier identity when anonymous
  if (!effectiveAnonymous && supplierInfo) {
    dto.supplier = supplierInfo;
  }
  return dto;
}

export async function GET() {
  try {
    const auth = await requireRole(["customer"]);
    if (auth.error) return auth.error;
    const { profile } = auth;

    const db = getSupabaseAdmin();
    const { data: rows, error } = await db
      .from("blind_requests")
      .select("*")
      .eq("requester_profile_id", profile.auth_user_id)
      .order("created_at", { ascending: false });
    if (error) throw error;

    const hubIds = Array.from(
      new Set((rows || []).map((r) => r.hub_id).filter(Boolean))
    ) as string[];
    const hubMap = new Map<string, string>();
    if (hubIds.length > 0) {
      const { data: hubs } = await db
        .from("delivery_hubs")
        .select("id, name")
        .in("id", hubIds);
      for (const h of hubs || []) hubMap.set(h.id, h.name);
    }

    const results: BlindRequestDto[] = [];
    for (const r of rows || []) {
      let supplierInfo: { name: string; cluster: string } | null = null;
      if (!r.effective_anonymous && r.accepted_match_id) {
        const { data: match } = await db
          .from("blind_request_matches")
          .select("owner_type, owner_node_id")
          .eq("id", r.accepted_match_id)
          .maybeSingle();
        if (match?.owner_type === "vendor" && match.owner_node_id) {
          const { data: node } = await db
            .from("nodes")
            .select("name, cluster")
            .eq("id", match.owner_node_id)
            .maybeSingle();
          if (node) supplierInfo = { name: node.name, cluster: node.cluster };
        }
      }
      results.push(
        toRequesterBlindDto(
          r as Record<string, unknown>,
          r.hub_id ? hubMap.get(r.hub_id) : null,
          supplierInfo
        )
      );
    }

    return NextResponse.json({ count: results.length, requests: results });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const auth = await requireRole(["customer"]);
    if (auth.error) return auth.error;
    const { profile } = auth;

    // Rate limit blind request creation
    const rl = checkRateLimit(`blind:${profile.auth_user_id}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Please wait before submitting another request." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = (await req.json()) as {
      machine_id?: string;
      category?: CategoryType;
      part_query?: string;
      target_model?: string;
      target_manufacturer?: string;
      target_specs?: PartSpecs;
      quantity?: number;
      urgency?: "Line Stopped - Critical" | "High" | "Standard";
      anonymous_delivery?: boolean;
      delivery_address?: string;
      delivery_phone?: string;
    };

    const machineId = (body.machine_id || "").trim();
    if (!machineId) {
      return NextResponse.json(
        { error: "A registered machine_id is required for every request." },
        { status: 400 }
      );
    }
    if (!body.category) {
      return NextResponse.json({ error: "Part category is required." }, { status: 400 });
    }

    const db = getSupabaseAdmin();
    const { data: machine, error: mErr } = await db
      .from("machines")
      .select("id")
      .eq("id", machineId)
      .maybeSingle();
    if (mErr) throw mErr;
    if (!machine) {
      return NextResponse.json(
        { error: `Machine "${machineId}" is not registered.` },
        { status: 400 }
      );
    }

    const qty = Math.max(1, Number(body.quantity) || 1);
    const requestedAnonymous = Boolean(body.anonymous_delivery);
    const packageCode = generateOpaquePackageCode();

    // Server-side private matching across BOTH vendor and customer stock
    // EXCLUDING requester's own stock!
    const { data: candidates, error: cErr } = await db
      .from("inventory_items")
      .select(
        "id, owner_type, owner_profile_id, node_id, category, manufacturer, model_number, specs, quantity, unit_price_inr, lead_time_hours, require_anonymous"
      )
      .eq("category", body.category)
      .gte("quantity", qty);
    if (cErr) throw cErr;

    const matchedRows: Array<{
      inventory_item_id: number;
      owner_type: "vendor" | "customer";
      owner_profile_id: string | null;
      owner_node_id: number | null;
      compatibility_status: "exact" | "compatible" | "unverified";
      compatibility_score: number;
      unit_price_inr: number;
      lead_time_hours: number;
      supplier_requires_anonymous: boolean;
    }> = [];

    for (const item of candidates || []) {
      // Never match requester's own stock!
      if (item.owner_profile_id && item.owner_profile_id === profile.auth_user_id) {
        continue;
      }

      const compat = evaluateCompatibility({
        category: body.category,
        targetModel: body.target_model || undefined,
        targetManufacturer: body.target_manufacturer || undefined,
        targetSpecs: body.target_specs || {},
        candidateModel: item.model_number || "",
        candidateManufacturer: item.manufacturer || "",
        candidateCategory: item.category as CategoryType,
        candidateSpecs: (item.specs as PartSpecs) || {},
      });

      if (compat.status === "disqualified") continue;

      const ownerType: "vendor" | "customer" =
        item.owner_type === "customer" ? "customer" : "vendor";
      matchedRows.push({
        inventory_item_id: item.id,
        owner_type: ownerType,
        owner_profile_id: item.owner_profile_id ?? null,
        owner_node_id: item.node_id ?? null,
        compatibility_status: compat.status,
        compatibility_score: Math.round(compat.score),
        unit_price_inr: Number(item.unit_price_inr || 0),
        lead_time_hours: Number(item.lead_time_hours || 2),
        // Customer-owned stock is ALWAYS anonymous for supplier identity
        supplier_requires_anonymous: ownerType === "customer" ? true : Boolean(item.require_anonymous),
      });
    }

    const status = matchedRows.length > 0 ? "awaiting_supplier" : "no_match";
    const earliestEtaBand =
      matchedRows.length > 0
        ? computeEtaBand(Math.min(...matchedRows.map((m) => m.lead_time_hours)))
        : null;

    const { data: created, error: insErr } = await db
      .from("blind_requests")
      .insert({
        package_code: packageCode,
        requester_profile_id: profile.auth_user_id,
        requester_app_user_id: profile.app_user_id,
        machine_id: machine.id,
        category: body.category,
        part_query: (body.part_query || body.target_model || body.category).trim(),
        target_model: (body.target_model || "").trim(),
        target_manufacturer: (body.target_manufacturer || "").trim(),
        target_specs: body.target_specs || {},
        quantity: qty,
        urgency: body.urgency || "High",
        requested_anonymous: requestedAnonymous,
        effective_anonymous: requestedAnonymous,
        forced_anonymous_by_supplier: false,
        requester_confirmed: false,
        status,
        eta_band: earliestEtaBand,
        delivery_address: (body.delivery_address || "").trim(),
        delivery_phone: (body.delivery_phone || "").trim(),
      })
      .select("*")
      .single();
    if (insErr) throw insErr;

    if (matchedRows.length > 0) {
      const matchInserts = matchedRows.map((m) => ({
        ...m,
        request_id: created.id,
        status: "pending",
      }));
      const { error: mInsErr } = await db
        .from("blind_request_matches")
        .insert(matchInserts);
      if (mInsErr) throw mInsErr;
    }

    await writeAuditLog(db, {
      actorProfileId: profile.auth_user_id,
      actorRole: profile.role,
      action: "blind_request.created",
      entityType: "blind_request",
      entityId: created.id,
      metadata: {
        machine_id: machine.id,
        category: body.category,
        requested_anonymous: requestedAnonymous,
        status,
        // Note: NEVER log match identities here
      },
    });

    // Response reveals NO match count, NO supplier identity, NO stock count, NO exact ETA
    return NextResponse.json(
      {
        request: toRequesterBlindDto(created as Record<string, unknown>),
      },
      { status: 201 }
    );
  } catch (err) {
    return apiError(err);
  }
}
