import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import { getAuthenticatedProfile } from "@/lib/security";

export const dynamic = "force-dynamic";

/**
 * Server-Sent Events (SSE) stream for live, redacted updates.
 * Strictly requires authentication and emits ONLY aggregate counts/statuses
 * belonging to the caller — NEVER reveals supplier or requester identity.
 */
export async function GET(req: Request) {
  if (!isSupabaseConfigured()) {
    return new Response(
      JSON.stringify({ error: "Supabase not configured" }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  }

  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return new Response(
      JSON.stringify({ error: "Authentication required." }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  }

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
          let snapshot: Record<string, unknown> = {
            role: profile.role,
            timestamp: new Date().toISOString(),
          };

          if (profile.role === "delivery") {
            const { data: jobs } = await db
              .from("delivery_jobs")
              .select("id, status, leg")
              .eq("assigned_rider_id", profile.auth_user_id);
            snapshot = {
              ...snapshot,
              active_jobs_count: (jobs || []).filter(
                (j) => j.status !== "delivered" && j.status !== "cancelled"
              ).length,
            };
          } else if (profile.role === "customer") {
            const [blindRes, incomingRes] = await Promise.all([
              db
                .from("blind_requests")
                .select("id, status")
                .eq("requester_profile_id", profile.auth_user_id),
              db
                .from("blind_request_matches")
                .select("id, status")
                .eq("owner_type", "customer")
                .eq("owner_profile_id", profile.auth_user_id),
            ]);
            snapshot = {
              ...snapshot,
              awaiting_confirmation_count: (blindRes.data || []).filter(
                (r) => r.status === "awaiting_confirmation"
              ).length,
              incoming_matches_count: (incomingRes.data || []).filter(
                (m) => m.status === "pending"
              ).length,
            };
          } else if (profile.role === "vendor" && profile.vendor_node_id) {
            const [procRes, repRes, matchRes] = await Promise.all([
              db
                .from("procurement_requests")
                .select("id, status")
                .eq("vendor_node_id", profile.vendor_node_id),
              db
                .from("repair_requests")
                .select("id, status")
                .eq("vendor_node_id", profile.vendor_node_id),
              db
                .from("blind_request_matches")
                .select("id, status")
                .eq("owner_type", "vendor")
                .eq("owner_node_id", profile.vendor_node_id),
            ]);
            snapshot = {
              ...snapshot,
              pending_procurement_count: (procRes.data || []).filter(
                (p) => p.status === "Pending"
              ).length,
              pending_repair_count: (repRes.data || []).filter(
                (r) => r.status === "Pending"
              ).length,
              incoming_matches_count: (matchRes.data || []).filter(
                (m) => m.status === "pending"
              ).length,
            };
          }

          const { timestamp: _ts, ...keyObj } = snapshot;
          void _ts;
          const key = JSON.stringify(keyObj);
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
