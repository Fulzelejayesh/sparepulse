import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import type { RepairRequestStatus } from "@/lib/types";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as {
      status?: RepairRequestStatus;
      vendor_notes?: string;
    };
    const patch: Record<string, unknown> = {
      updated_at: new Date().toISOString().slice(0, 19),
    };
    if (body.status !== undefined) patch.status = body.status;
    if (body.vendor_notes !== undefined) patch.vendor_notes = body.vendor_notes;

    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from("repair_requests")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw error;
    return NextResponse.json({ request: data });
  } catch (err) {
    return apiError(err);
  }
}
