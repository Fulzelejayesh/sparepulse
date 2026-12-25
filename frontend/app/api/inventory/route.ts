import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError, nowStamp } from "@/lib/serverHelpers";
import {
  encryptSecret,
  requireRole,
  toOwnerInventoryDto,
  writeAuditLog,
} from "@/lib/security";
import type { InventoryDraftItem } from "@/lib/types";

export async function GET(req: Request) {
  try {
    const auth = await requireRole(["customer", "vendor"]);
    if (auth.error) return auth.error;
    const { profile } = auth;

    const url = new URL(req.url);
    const category = url.searchParams.get("category");
    const q = url.searchParams.get("q")?.trim().toLowerCase();

    const db = getSupabaseAdmin();
    let query = db
      .from("inventory_items")
      .select("*")
      .order("id", { ascending: false });

    // Strict server-side ownership scoping:
    // Customers ONLY see their own private listings; vendors ONLY see their own node's stock.
    if (profile.role === "customer") {
      query = query
        .eq("owner_type", "customer")
        .eq("owner_profile_id", profile.auth_user_id);
    } else {
      if (!profile.vendor_node_id) {
        return NextResponse.json({ count: 0, items: [] });
      }
      query = query
        .eq("owner_type", "vendor")
        .eq("node_id", profile.vendor_node_id);
    }

    if (category && category !== "All") {
      query = query.eq("category", category);
    }

    const { data, error } = await query;
    if (error) throw error;

    let items = (data || []).map((row) => toOwnerInventoryDto(row as Record<string, unknown>));
    if (q) {
      items = items.filter(
        (i) =>
          i.raw_name.toLowerCase().includes(q) ||
          i.normalized_name.toLowerCase().includes(q) ||
          i.model_number.toLowerCase().includes(q) ||
          i.manufacturer.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q)
      );
    }

    return NextResponse.json({ count: items.length, items });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const auth = await requireRole(["customer", "vendor"]);
    if (auth.error) return auth.error;
    const { profile } = auth;

    const payload = (await req.json()) as InventoryDraftItem & { node_id?: number };
    const db = getSupabaseAdmin();

    const isCustomer = profile.role === "customer";
    let nodeId: number | null = null;
    let nodeName = profile.organization || profile.name;
    let nodeType = isCustomer ? "Private Factory Stock" : "Vendor";
    let cluster = profile.cluster || "Hingna MIDC";

    if (!isCustomer) {
      if (!profile.vendor_node_id) {
        return NextResponse.json(
          { error: "Vendor account is not linked to a supplier node." },
          { status: 400 }
        );
      }
      const { data: node, error: nErr } = await db
        .from("nodes")
        .select("id, name, node_type, cluster")
        .eq("id", profile.vendor_node_id)
        .single();
      if (nErr || !node) {
        return NextResponse.json({ error: "Vendor node not found." }, { status: 404 });
      }
      nodeId = node.id;
      nodeName = node.name;
      nodeType = node.node_type;
      cluster = node.cluster;
    }

    const row = {
      node_id: nodeId,
      owner_type: isCustomer ? "customer" : "vendor",
      owner_profile_id: isCustomer ? profile.auth_user_id : null,
      // Customer-owned stock is ALWAYS anonymous for supplier identity
      require_anonymous: isCustomer ? true : Boolean(payload.require_anonymous),
      encrypted_pickup_address: payload.pickup_address
        ? encryptSecret(payload.pickup_address.trim())
        : null,
      encrypted_pickup_phone: payload.pickup_phone
        ? encryptSecret(payload.pickup_phone.trim())
        : null,
      raw_name: (payload.raw_name || payload.normalized_name || "").trim(),
      normalized_name: (payload.normalized_name || payload.raw_name || "").trim(),
      model_number: (payload.model_number || "").trim(),
      manufacturer: (payload.manufacturer || "").trim(),
      category: payload.category,
      description: (payload.description || "").trim(),
      quantity: Math.max(1, Number(payload.quantity) || 1),
      unit_price_inr: Math.max(0, Number(payload.unit_price_inr ?? 0)),
      lead_time_hours: Math.max(0, Number(payload.lead_time_hours ?? 1)),
      condition: payload.condition || "New",
      availability_type: payload.availability_type || "Sell",
      expected_lifespan_hours: payload.expected_lifespan_hours ?? null,
      specs: payload.specs || {},
      last_updated: nowStamp(),
      node_name: nodeName,
      node_type: nodeType,
      cluster,
    };

    const { data, error } = await db
      .from("inventory_items")
      .insert(row)
      .select("*")
      .single();
    if (error) throw error;

    await writeAuditLog(db, {
      actorProfileId: profile.auth_user_id,
      actorRole: profile.role,
      action: "inventory.created",
      entityType: "inventory_item",
      entityId: String(data.id),
      metadata: {
        owner_type: row.owner_type,
        require_anonymous: row.require_anonymous,
        category: row.category,
      },
    });

    return NextResponse.json(
      { item: toOwnerInventoryDto(data as Record<string, unknown>) },
      { status: 201 }
    );
  } catch (err) {
    return apiError(err);
  }
}
