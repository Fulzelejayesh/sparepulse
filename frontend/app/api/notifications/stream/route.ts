import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Server-Sent Events (SSE) stream for live SOS, procurement, and repair updates.
 * Clients connect via: new EventSource("/api/notifications/stream?vendor_node_id=2")
 */
export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return new Response(
      JSON.stringify({ error: "Supabase not configured" }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  }

  const url = new URL(req.url);
  const vendorNodeId = url.searchParams.get("vendor_node_id");
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      let lastKey = "";

      const send = (event: string, data: unknown) => {
        if (closed) return;
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      const poll = async () => {
        if (closed) return;
        try {
          const db = getSupabaseAdmin();
          let procQ = db
            .from("procurement_requests")
            .select("id, status, updated_at")
            .order("updated_at", { ascending: false })
            .limit(10);
          let repQ = db
            .from("repair_requests")
            .select("id, status, updated_at")
            .order("updated_at", { ascending: false })
            .limit(10);
          if (vendorNodeId) {
            procQ = procQ.eq("vendor_node_id", Number(vendorNodeId));
            repQ = repQ.eq("vendor_node_id", Number(vendorNodeId));
          }
          const [sosRes, procRes, repRes] = await Promise.all([
            db
              .from("sos_requests")
              .select("id, status, pass_code, part_query, requester_cluster")
              .order("id", { ascending: false })
              .limit(10),
            procQ,
            repQ,
          ]);

          const snapshot = {
            open_sos_count: (sosRes.data || []).filter((s) => s.status === "OPEN").length,
            pending_procurement_count: (procRes.data || []).filter((p) => p.status === "Pending").length,
            pending_repair_count: (repRes.data || []).filter((r) => r.status === "Pending").length,
            latest_sos: (sosRes.data || [])[0] || null,
            timestamp: new Date().toISOString(),
          };
          const key = JSON.stringify({
            o: snapshot.open_sos_count,
            p: snapshot.pending_procurement_count,
            r: snapshot.pending_repair_count,
            s: snapshot.latest_sos?.id,
            ss: snapshot.latest_sos?.status,
          });
          if (key !== lastKey) {
            lastKey = key;
            send("update", snapshot);
          } else {
            send("heartbeat", { ts: snapshot.timestamp });
          }
        } catch (err) {
          send("error", { message: err instanceof Error ? err.message : "Poll error" });
        }
      };

      send("connected", { ok: true, ts: new Date().toISOString() });
      void poll();
      const timer = setInterval(() => void poll(), 5000);

      req.signal.addEventListener("abort", () => {
        closed = true;
        clearInterval(timer);
        try {
          controller.close();
        } catch {
          // already closed
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
