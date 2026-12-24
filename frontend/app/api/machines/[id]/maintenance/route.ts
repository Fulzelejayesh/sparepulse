import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import type { MaintenanceRecord } from "@/lib/types";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: machineId } = await context.params;
    const record = (await req.json()) as Omit<MaintenanceRecord, "id" | "machine_id">;
    const db = getSupabaseAdmin();

    const newRecord: MaintenanceRecord = {
      ...record,
      id: `MNT-${Date.now().toString().slice(-6)}`,
      machine_id: machineId,
    };

    const { error } = await db.from("maintenance_records").insert(newRecord);
    if (error) throw error;

    if (record.status === "Completed" && record.date) {
      await db
        .from("machines")
        .update({ last_maintenance_date: record.date })
        .eq("id", machineId);
    }

    // Return updated machine
    const { data: machine, error: mErr } = await db
      .from("machines")
      .select("*")
      .eq("id", machineId)
      .single();
    if (mErr) throw mErr;

    const [{ data: components }, { data: maintenance }, { data: docs }] = await Promise.all([
      db.from("machine_components").select("*").eq("machine_id", machineId),
      db
        .from("maintenance_records")
        .select("*")
        .eq("machine_id", machineId)
        .order("date", { ascending: false }),
      db
        .from("machine_documents")
        .select("*")
        .eq("machine_id", machineId)
        .order("uploaded_at", { ascending: false }),
    ]);

    return NextResponse.json(
      {
        record: newRecord,
        machine: {
          ...machine,
          components: components || [],
          maintenance_history: maintenance || [],
          documents: docs || [],
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return apiError(err);
  }
}
