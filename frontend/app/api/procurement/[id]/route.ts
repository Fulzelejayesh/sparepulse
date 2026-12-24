import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import type { ProcurementStatus } from "@/lib/types";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as { status: ProcurementStatus };
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from("procurement_requests")
      .update({
        status: body.status,
        updated_at: new Date().toISOString().slice(0, 19),
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw error;
    return NextResponse.json({ request: data });
  } catch (err) {
    return apiError(err);
  }
}
