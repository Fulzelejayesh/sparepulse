import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError, nowStamp } from "@/lib/serverHelpers";
import type { InventoryDraftItem } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      node_id: number;
      items: InventoryDraftItem[];
    };
    const db = getSupabaseAdmin();

    const { data: node, error: nErr } = await db
      .from("nodes")
      .select("id, name, node_type, cluster")
      .eq("id", body.node_id)
      .single();
    if (nErr || !node) {
      return NextResponse.json({ error: `Vendor node ${body.node_id} not found` }, { status: 404 });
    }

    const stamp = nowStamp();
    const rows = (body.items || []).map((item) => ({
      node_id: body.node_id,
      raw_name: item.raw_name.trim(),
      normalized_name: item.normalized_name.trim(),
      model_number: (item.model_number || "").trim(),
      manufacturer: (item.manufacturer || "").trim(),
      category: item.category,
      description: (item.description || "").trim(),
      quantity: Math.max(1, Number(item.quantity) || 1),
      unit_price_inr: Math.max(0, Number(item.unit_price_inr ?? 0)),
      lead_time_hours: Math.max(0, Number(item.lead_time_hours ?? 1)),
      condition: item.condition,
      availability_type: item.availability_type,
      expected_lifespan_hours: item.expected_lifespan_hours ?? null,
      specs: item.specs || {},
      last_updated: stamp,
      node_name: node.name,
      node_type: node.node_type,
      cluster: node.cluster,
    }));

    if (rows.length > 0) {
      const { error } = await db.from("inventory_items").insert(rows);
      if (error) throw error;
    }

    return NextResponse.json(
      {
        status: "ok",
        node_id: body.node_id,
        node_name: node.name,
        added_count: rows.length,
      },
      { status: 201 }
    );
  } catch (err) {
    return apiError(err);
  }
}
