import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import type { MachineComponent } from "@/lib/types";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: machineId } = await context.params;
    const input = (await req.json()) as Omit<MachineComponent, "id">;
    const component: MachineComponent = {
      id: `CMP-${Date.now().toString().slice(-6)}`,
      name: input.name.trim(),
      category: input.category,
      manufacturer: (input.manufacturer || "").trim(),
      model_number: (input.model_number || "").trim(),
      specs: input.specs || {},
      quantity: Math.max(1, Number(input.quantity) || 1),
      installed_date: input.installed_date || new Date().toISOString().slice(0, 10),
      condition: input.condition || "New",
      approved_alternatives: input.approved_alternatives || [],
    };

    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from("machine_components")
      .insert({ ...component, machine_id: machineId })
      .select("*")
      .single();
    if (error) throw error;

    const { machine_id: _mid, ...clean } = data as MachineComponent & { machine_id: string };
    void _mid;
    return NextResponse.json({ component: clean }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
