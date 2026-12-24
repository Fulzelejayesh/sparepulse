import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string; docId: string }> }
) {
  try {
    const { id: machineId, docId } = await context.params;
    const db = getSupabaseAdmin();
    const { error } = await db
      .from("machine_documents")
      .delete()
      .eq("id", docId)
      .eq("machine_id", machineId);
    if (error) throw error;

    return NextResponse.json({ status: "deleted", id: docId });
  } catch (err) {
    return apiError(err);
  }
}
