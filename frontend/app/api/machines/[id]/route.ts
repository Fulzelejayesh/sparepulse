import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import type { Machine, MachineComponent, MachineDocument, MaintenanceRecord } from "@/lib/types";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = getSupabaseAdmin();
    const { data: machine, error: mErr } = await db
      .from("machines")
      .select("*")
      .ilike("id", id.trim())
      .maybeSingle();

    if (mErr) throw mErr;
    if (!machine) {
      return NextResponse.json({ error: `Machine ${id} not found` }, { status: 404 });
    }

    const [
      { data: components },
      { data: maintenance },
      { data: docs },
    ] = await Promise.all([
      db.from("machine_components").select("*").eq("machine_id", machine.id),
      db
        .from("maintenance_records")
        .select("*")
        .eq("machine_id", machine.id)
        .order("date", { ascending: false }),
      db
        .from("machine_documents")
        .select("*")
        .eq("machine_id", machine.id)
        .order("uploaded_at", { ascending: false }),
    ]);

    const result: Machine = {
      ...machine,
      components: ((components || []) as (MachineComponent & { machine_id: string })[]).map(
        ({ machine_id: _mid, ...rest }) => {
          void _mid;
          return rest;
        }
      ),
      maintenance_history: (maintenance || []) as MaintenanceRecord[],
      documents: (docs || []) as MachineDocument[],
    };
    return NextResponse.json({ machine: result });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const patch = (await req.json()) as Partial<Machine>;
    const allowed: Record<string, unknown> = {};
    if (patch.name !== undefined) allowed.name = patch.name;
    if (patch.category !== undefined) allowed.category = patch.category;
    if (patch.manufacturer !== undefined) allowed.manufacturer = patch.manufacturer;
    if (patch.model_number !== undefined) allowed.model_number = patch.model_number;
    if (patch.serial_number !== undefined) allowed.serial_number = patch.serial_number;
    if (patch.installation_date !== undefined) allowed.installation_date = patch.installation_date;
    if (patch.location !== undefined) allowed.location = patch.location;
    if (patch.cluster !== undefined) allowed.cluster = patch.cluster;
    if (patch.status !== undefined) allowed.status = patch.status;
    if (patch.last_maintenance_date !== undefined)
      allowed.last_maintenance_date = patch.last_maintenance_date;
    if (patch.hourly_downtime_loss_inr !== undefined)
      allowed.hourly_downtime_loss_inr = Number(patch.hourly_downtime_loss_inr);
    if (patch.configuration !== undefined) allowed.configuration = patch.configuration;

    const db = getSupabaseAdmin();
    if (Object.keys(allowed).length > 0) {
      const { error } = await db.from("machines").update(allowed).eq("id", id);
      if (error) throw error;
    }

    // Re-fetch hydrated machine
    return GET(req, context);
  } catch (err) {
    return apiError(err);
  }
}
