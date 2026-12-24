import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import type { MachineComponent } from "@/lib/types";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; componentId: string }> }
) {
  try {
    const { id: machineId, componentId } = await context.params;
    const patch = (await req.json()) as Record<string, unknown>;
    delete patch.id;
    delete patch.machine_id;

    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from("machine_components")
      .update(patch)
      .eq("id", componentId)
      .eq("machine_id", machineId)
      .select("*")
      .single();
    if (error) throw error;

    const { machine_id: _mid, ...clean } = data as MachineComponent & { machine_id: string };
    void _mid;
    return NextResponse.json({ component: clean });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string; componentId: string }> }
) {
  try {
    const { id: machineId, componentId } = await context.params;
    const db = getSupabaseAdmin();
    const { error } = await db
      .from("machine_components")
      .delete()
      .eq("id", componentId)
      .eq("machine_id", machineId);
    if (error) throw error;

    return NextResponse.json({ status: "deleted", id: componentId });
  } catch (err) {
    return apiError(err);
  }
}
