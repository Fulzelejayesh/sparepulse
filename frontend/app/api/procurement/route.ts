import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import type { ProcurementRequest } from "@/lib/types";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const vendorNodeId = url.searchParams.get("vendor_node_id");
    const requesterUserId = url.searchParams.get("requester_user_id");

    const db = getSupabaseAdmin();
    let query = db
      .from("procurement_requests")
      .select("*")
      .order("created_at", { ascending: false });

    if (vendorNodeId) query = query.eq("vendor_node_id", Number(vendorNodeId));
    if (requesterUserId) query = query.eq("requester_user_id", requesterUserId);

    const { data, error } = await query;
    if (error) throw error;
    return NextResponse.json({ count: (data || []).length, requests: data || [] });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const input = (await req.json()) as Omit<
      ProcurementRequest,
      "id" | "status" | "created_at" | "updated_at"
    >;
    const now = new Date().toISOString().slice(0, 19);
    const created: ProcurementRequest = {
      ...input,
      id: `PRC-${Date.now().toString().slice(-6)}`,
      status: "Pending",
      created_at: now,
      updated_at: now,
    };
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from("procurement_requests")
      .insert(created)
      .select("*")
      .single();
    if (error) throw error;
    return NextResponse.json({ request: data }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
