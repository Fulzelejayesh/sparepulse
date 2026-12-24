import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { apiError } from "@/lib/serverHelpers";
import type { DealType, NodeItem, SosRequestItem, UrgencyType } from "@/lib/types";

export async function GET() {
  try {
    const db = getSupabaseAdmin();
    const [{ data: sosList, error: sErr }, { data: nodes, error: nErr }] = await Promise.all([
      db.from("sos_requests").select("*").order("id", { ascending: false }),
      db.from("nodes").select("id, name, node_type, cluster, phone, lat, lng"),
    ]);
    if (sErr) throw sErr;
    if (nErr) throw nErr;

    const nodeMap = new Map<number, Partial<NodeItem>>((nodes || []).map((n) => [n.id, n]));
    const requests: SosRequestItem[] = (sosList || []).map((s) => {
      const node = s.claimed_by_node_id ? nodeMap.get(s.claimed_by_node_id) : null;
      return {
        ...s,
        claimed_node: node
          ? {
              id: node.id!,
              name: node.name!,
              node_type: node.node_type!,
              cluster: node.cluster!,
              phone: node.phone!,
              lat: node.lat!,
              lng: node.lng!,
            }
          : null,
      };
    });

    return NextResponse.json({
      count: requests.length,
      open_count: requests.filter((r) => r.status === "OPEN").length,
      requests,
    });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const payload = (await req.json()) as {
      requester_name: string;
      requester_cluster: string;
      part_query: string;
      urgency: UrgencyType;
      deal_type: DealType;
    };
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from("sos_requests")
      .insert({
        requester_name: payload.requester_name.trim(),
        requester_cluster: payload.requester_cluster,
        part_query: payload.part_query.trim(),
        urgency: payload.urgency,
        deal_type: payload.deal_type,
        status: "OPEN",
        claimed_by_node_id: null,
        pass_code: null,
        created_at: new Date().toISOString().slice(0, 19),
      })
      .select("*")
      .single();
    if (error) throw error;

    const created: SosRequestItem = { ...data, claimed_node: null };
    return NextResponse.json({ request: created }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
