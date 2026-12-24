import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import type { MachineDocument } from "@/lib/types";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: machineId } = await context.params;
    const input = (await req.json()) as Omit<MachineDocument, "id" | "machine_id">;
    if (!input.title?.trim() || !input.reference_url?.trim()) {
      return NextResponse.json(
        { error: "Title and reference_url are required." },
        { status: 400 }
      );
    }

    const doc: MachineDocument = {
      id: `DOC-${Date.now().toString().slice(-6)}`,
      machine_id: machineId,
      title: input.title.trim(),
      doc_type: input.doc_type || "Manual",
      uploaded_at: input.uploaded_at || new Date().toISOString().slice(0, 10),
      file_size: input.file_size || "External link",
      reference_url: input.reference_url.trim(),
    };

    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from("machine_documents")
      .insert(doc)
      .select("*")
      .single();
    if (error) throw error;

    return NextResponse.json({ document: data }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
