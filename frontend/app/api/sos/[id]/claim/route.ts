import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import type { SosRequestItem } from "@/lib/types";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const sosId = Number(id);
    const body = (await req.json()) as { node_id: number };
    const db = getSupabaseAdmin();

    const { data: node, error: nErr } = await db
      .from("nodes")
      .select("id, name, node_type, cluster, phone, lat, lng")
      .eq("id", body.node_id)
      .single();
    if (nErr || !node) {
      return NextResponse.json({ error: `Node ${body.node_id} not found` }, { status: 404 });
    }

    const passCode = `SP-${Math.floor(1000 + Math.random() * 9000)}`;
    const { data, error } = await db
      .from("sos_requests")
      .update({
        status: "CLAIMED",
        claimed_by_node_id: node.id,
        pass_code: passCode,
      })
      .eq("id", sosId)
      .select("*")
      .single();
    if (error) throw error;

    const updated: SosRequestItem = {
      ...data,
      claimed_node: node,
    };
    return NextResponse.json({ request: updated });
  } catch (err) {
    return apiError(err);
  }
}
