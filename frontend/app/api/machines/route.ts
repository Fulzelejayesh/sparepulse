import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import type { Machine, MachineComponent, MachineDocument, MaintenanceRecord } from "@/lib/types";

export async function GET() {
  try {
    const db = getSupabaseAdmin();
    const [
      { data: machines, error: mErr },
      { data: components, error: cErr },
      { data: maintenance, error: hErr },
      { data: docs, error: dErr },
    ] = await Promise.all([
      db.from("machines").select("*").order("created_at", { ascending: false }),
      db.from("machine_components").select("*"),
      db.from("maintenance_records").select("*").order("date", { ascending: false }),
      db.from("machine_documents").select("*").order("uploaded_at", { ascending: false }),
    ]);
    if (mErr) throw mErr;
    if (cErr) throw cErr;
    if (hErr) throw hErr;
    if (dErr) throw dErr;

    const compByM = new Map<string, MachineComponent[]>();
    for (const c of (components || []) as (MachineComponent & { machine_id: string })[]) {
      const { machine_id, ...rest } = c;
      const arr = compByM.get(machine_id) || [];
      arr.push(rest);
      compByM.set(machine_id, arr);
    }

    const maintByM = new Map<string, MaintenanceRecord[]>();
    for (const r of (maintenance || []) as MaintenanceRecord[]) {
      const arr = maintByM.get(r.machine_id) || [];
      arr.push(r);
      maintByM.set(r.machine_id, arr);
    }

    const docByM = new Map<string, MachineDocument[]>();
    for (const d of (docs || []) as MachineDocument[]) {
      const arr = docByM.get(d.machine_id) || [];
      arr.push(d);
      docByM.set(d.machine_id, arr);
    }

    const hydrated: Machine[] = (machines || []).map((m) => ({
      ...m,
      components: compByM.get(m.id) || [],
      maintenance_history: maintByM.get(m.id) || [],
      documents: docByM.get(m.id) || [],
    }));

    return NextResponse.json({ count: hydrated.length, machines: hydrated });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const input = (await req.json()) as Omit<
      Machine,
      "id" | "maintenance_history" | "documents" | "components"
    > & { id?: string };

    const db = getSupabaseAdmin();
    const { count } = await db.from("machines").select("id", { count: "exact", head: true });
    const nextNum = String((count || 0) + 1).padStart(3, "0");
    const prefix =
      input.cluster === "MIHAN"
        ? "MIH"
        : input.cluster === "Butibori MIDC"
          ? "BTB"
          : "HNG";

    const id = input.id?.trim() || `MCH-${prefix}-${nextNum}-${Date.now().toString().slice(-3)}`;
    const row = {
      id,
      name: input.name,
      category: input.category,
      manufacturer: input.manufacturer || "",
      model_number: input.model_number || "",
      serial_number: input.serial_number || "",
      installation_date: input.installation_date || "",
      location: input.location || "",
      cluster: input.cluster || "Hingna MIDC",
      status: input.status || "Operational",
      last_maintenance_date: input.last_maintenance_date || "",
      hourly_downtime_loss_inr: Number(input.hourly_downtime_loss_inr || 0),
      configuration: input.configuration || { custom_fields: [] },
    };

    const { data, error } = await db.from("machines").insert(row).select("*").single();
    if (error) throw error;

    const machine: Machine = {
      ...data,
      components: [],
      maintenance_history: [],
      documents: [],
    };
    return NextResponse.json({ machine }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
