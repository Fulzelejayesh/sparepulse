import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import type { NodeItem } from "@/lib/types";

export async function GET() {
  try {
    const db = getSupabaseAdmin();
    const [{ data: nodes, error: nErr }, { data: inv, error: iErr }] = await Promise.all([
      db.from("nodes").select("*").order("id", { ascending: true }),
      db.from("inventory_items").select("node_id, quantity"),
    ]);
    if (nErr) throw nErr;
    if (iErr) throw iErr;

    const stats = new Map<number, { count: number; units: number }>();
    for (const row of inv || []) {
      const prev = stats.get(row.node_id) || { count: 0, units: 0 };
      prev.count += 1;
      prev.units += Number(row.quantity || 0);
      stats.set(row.node_id, prev);
    }

    const enriched: NodeItem[] = (nodes || []).map((n) => {
      const st = stats.get(n.id) || { count: 0, units: 0 };
      return {
        ...n,
        part_count: st.count,
        total_units: st.units,
      };
    });

    return NextResponse.json({ count: enriched.length, nodes: enriched });
  } catch (err) {
    return apiError(err);
  }
}
