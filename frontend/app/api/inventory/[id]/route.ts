import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError, nowStamp } from "@/lib/serverHelpers";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const itemId = Number(id);
    if (!Number.isFinite(itemId)) {
      return NextResponse.json({ error: "Invalid inventory id" }, { status: 400 });
    }
    const patch = (await req.json()) as Record<string, unknown>;
    delete patch.id;
    patch.last_updated = nowStamp();

    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from("inventory_items")
      .update(patch)
      .eq("id", itemId)
      .select("*")
      .single();
    if (error) throw error;
    return NextResponse.json({ item: data });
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
    const itemId = Number(id);
    if (!Number.isFinite(itemId)) {
      return NextResponse.json({ error: "Invalid inventory id" }, { status: 400 });
    }
    const db = getSupabaseAdmin();
    const { error } = await db.from("inventory_items").delete().eq("id", itemId);
    if (error) throw error;
    return NextResponse.json({ status: "deleted", id: itemId });
  } catch (err) {
    return apiError(err);
  }
}
