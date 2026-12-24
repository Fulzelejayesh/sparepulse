import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const nodeId = Number(id);
    if (!Number.isFinite(nodeId)) {
      return NextResponse.json({ error: "Invalid node id" }, { status: 400 });
    }
    const patch = (await req.json()) as Record<string, unknown>;
    delete patch.id;
    delete patch.part_count;
    delete patch.total_units;

    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from("nodes")
      .update(patch)
      .eq("id", nodeId)
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json({ node: { ...data, part_count: 0, total_units: 0 } });
  } catch (err) {
    return apiError(err);
  }
}
