import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import type { ImportRecord } from "@/lib/types";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const vendorNodeId = url.searchParams.get("vendor_node_id");

    const db = getSupabaseAdmin();
    let query = db
      .from("import_records")
      .select("*")
      .order("created_at", { ascending: false });

    if (vendorNodeId) query = query.eq("vendor_node_id", Number(vendorNodeId));

    const { data, error } = await query;
    if (error) throw error;
    return NextResponse.json({ count: (data || []).length, records: data || [] });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const payload = (await req.json()) as Omit<ImportRecord, "id" | "created_at">;
    const created: ImportRecord = {
      ...payload,
      id: `IMP-${Date.now().toString().slice(-6)}`,
      created_at: new Date().toISOString().slice(0, 19),
    };

    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from("import_records")
      .insert(created)
      .select("*")
      .single();
    if (error) throw error;
    return NextResponse.json({ record: data }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
