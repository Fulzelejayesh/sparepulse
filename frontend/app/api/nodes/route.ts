import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import { toPublicNodeDto } from "@/lib/security";
import type { NodeItem } from "@/lib/types";

/**
 * Public catalog directory:
 * Strips supplier phone numbers, exact coordinates, and stock counts so
 * neither vendor stock nor private customer stock is ever exposed publicly.
 */
export async function GET() {
  try {
    const db = getSupabaseAdmin();
    const { data: nodes, error } = await db
      .from("nodes")
      .select("id, name, node_type, cluster, avg_response_mins, verified, capabilities, reliability_score")
      .order("id", { ascending: true });
    if (error) throw error;

    const sanitized = ((nodes || []) as (Partial<NodeItem> & { id: number })[]).map(toPublicNodeDto);
    return NextResponse.json({ count: sanitized.length, nodes: sanitized });
  } catch (err) {
    return apiError(err);
  }
}
