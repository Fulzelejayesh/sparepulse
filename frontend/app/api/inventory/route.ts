import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError, nowStamp } from "@/lib/serverHelpers";
import type { InventoryDraftItem } from "@/lib/types";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const nodeIdParam = url.searchParams.get("node_id");
    const category = url.searchParams.get("category");
    const q = url.searchParams.get("q")?.trim().toLowerCase();

    const db = getSupabaseAdmin();
    let query = db
      .from("inventory_items")
      .select("*")
      .order("id", { ascending: false });

    if (nodeIdParam) {
      query = query.eq("node_id", Number(nodeIdParam));
    }
    if (category && category !== "All") {
      query = query.eq("category", category);
    }

    const { data, error } = await query;
    if (error) throw error;

    let items = data || [];
    if (q) {
      items = items.filter(
        (i) =>
          (i.raw_name || "").toLowerCase().includes(q) ||
          (i.normalized_name || "").toLowerCase().includes(q) ||
          (i.model_number || "").toLowerCase().includes(q) ||
          (i.manufacturer || "").toLowerCase().includes(q) ||
          (i.category || "").toLowerCase().includes(q)
      );
    }

    return NextResponse.json({ count: items.length, items });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const payload = (await req.json()) as InventoryDraftItem & { node_id: number };
    const db = getSupabaseAdmin();

    const { data: node, error: nErr } = await db
      .from("nodes")
      .select("id, name, node_type, cluster")
      .eq("id", payload.node_id)
      .single();
    if (nErr || !node) {
      return NextResponse.json({ error: `Vendor node ${payload.node_id} not found` }, { status: 404 });
    }

    const row = {
      node_id: payload.node_id,
      raw_name: payload.raw_name.trim(),
      normalized_name: payload.normalized_name.trim(),
      model_number: (payload.model_number || "").trim(),
      manufacturer: (payload.manufacturer || "").trim(),
      category: payload.category,
      description: (payload.description || "").trim(),
      quantity: Math.max(1, Number(payload.quantity) || 1),
      unit_price_inr: Math.max(0, Number(payload.unit_price_inr ?? 0)),
      lead_time_hours: Math.max(0, Number(payload.lead_time_hours ?? 1)),
      condition: payload.condition,
      availability_type: payload.availability_type,
      expected_lifespan_hours: payload.expected_lifespan_hours ?? null,
      specs: payload.specs || {},
      last_updated: nowStamp(),
      node_name: node.name,
      node_type: node.node_type,
      cluster: node.cluster,
    };

    const { data, error } = await db
      .from("inventory_items")
      .insert(row)
      .select("*")
      .single();
    if (error) throw error;
    return NextResponse.json({ item: data }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
