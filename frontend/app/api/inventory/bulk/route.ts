import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError, nowStamp } from "@/lib/serverHelpers";
import { encryptSecret, requireRole, writeAuditLog } from "@/lib/security";
import type { InventoryDraftItem } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const auth = await requireRole(["customer", "vendor"]);
    if (auth.error) return auth.error;
    const { profile } = auth;

    const body = (await req.json()) as {
      items: InventoryDraftItem[];
    };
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

    const stamp = nowStamp();
    const rows = (body.items || []).map((item) => ({
      node_id: nodeId,
      owner_type: isCustomer ? "customer" : "vendor",
      owner_profile_id: isCustomer ? profile.auth_user_id : null,
      require_anonymous: isCustomer ? true : Boolean(item.require_anonymous),
      encrypted_pickup_address: item.pickup_address
        ? encryptSecret(item.pickup_address.trim())
        : null,
      encrypted_pickup_phone: item.pickup_phone
        ? encryptSecret(item.pickup_phone.trim())
        : null,
      raw_name: (item.raw_name || item.normalized_name || "").trim(),
      normalized_name: (item.normalized_name || item.raw_name || "").trim(),
      model_number: (item.model_number || "").trim(),
      manufacturer: (item.manufacturer || "").trim(),
      category: item.category,
      description: (item.description || "").trim(),
      quantity: Math.max(1, Number(item.quantity) || 1),
      unit_price_inr: Math.max(0, Number(item.unit_price_inr ?? 0)),
      lead_time_hours: Math.max(0, Number(item.lead_time_hours ?? 1)),
      condition: item.condition || "New",
      availability_type: item.availability_type || "Sell",
      expected_lifespan_hours: item.expected_lifespan_hours ?? null,
      specs: item.specs || {},
      last_updated: stamp,
      node_name: nodeName,
      node_type: nodeType,
      cluster,
    }));

    if (rows.length > 0) {
      const { error } = await db.from("inventory_items").insert(rows);
      if (error) throw error;
    }

    await writeAuditLog(db, {
      actorProfileId: profile.auth_user_id,
      actorRole: profile.role,
      action: "inventory.bulk_imported",
      entityType: "inventory_item",
      entityId: isCustomer ? profile.auth_user_id : String(nodeId),
      metadata: { added_count: rows.length },
    });

    return NextResponse.json(
      {
        status: "ok",
        owner_type: isCustomer ? "customer" : "vendor",
        node_id: nodeId,
        node_name: nodeName,
        added_count: rows.length,
      },
      { status: 201 }
    );
  } catch (err) {
    return apiError(err);
  }
}
