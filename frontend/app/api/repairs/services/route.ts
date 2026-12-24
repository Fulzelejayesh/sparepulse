import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import type { RepairService } from "@/lib/types";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const vendorNodeId = url.searchParams.get("vendor_node_id");
    const db = getSupabaseAdmin();
    let query = db.from("repair_services").select("*").order("id", { ascending: true });
    if (vendorNodeId) {
      query = query.eq("vendor_node_id", Number(vendorNodeId));
    }
    const { data, error } = await query;
    if (error) throw error;
    return NextResponse.json({ count: (data || []).length, services: data || [] });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const input = (await req.json()) as Omit<RepairService, "id">;
    const created: RepairService = {
      ...input,
      id: `SRV-${String(Date.now()).slice(-6)}`,
    };
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from("repair_services")
      .insert(created)
      .select("*")
      .single();
    if (error) throw error;
    return NextResponse.json({ service: data }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
