import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const patch = (await req.json()) as Record<string, unknown>;
    delete patch.id;
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from("repair_services")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw error;
    return NextResponse.json({ service: data });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = getSupabaseAdmin();
    const { error } = await db.from("repair_services").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ status: "deleted", id });
  } catch (err) {
    return apiError(err);
  }
}
