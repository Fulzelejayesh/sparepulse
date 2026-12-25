"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Inbox, Truck } from "lucide-react";
import PortalShell from "@/components/PortalShell";
import {
  repoAssignMatchToRider,
  repoGetDeliveryRiders,
  repoGetIncomingMatches,
  repoRespondToMatch,
} from "@/lib/repository";
import { formatInr, type IncomingMatchDto } from "@/lib/types";

export default function CustomerIncomingPage() {
  const [matches, setMatches] = useState<IncomingMatchDto[]>([]);
  const [riders, setRiders] = useState<Array<{ id: string; name: string; cluster: string }>>([]);
  const [selectedRiders, setSelectedRiders] = useState<Record<string, string>>({});
  const [pickupCodes, setPickupCodes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  const reload = async () => {
    setLoading(true);
    try {
      const [list, riderList] = await Promise.all([
        repoGetIncomingMatches(),
        repoGetDeliveryRiders().catch(() => []),
      ]);
      setMatches(list);
      setRiders(riderList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load incoming alerts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  const respond = async (matchId: string, decision: "accept" | "decline") => {
    setError("");
    try {
      const res = await repoRespondToMatch(matchId, decision, true);
      setToast(
        res.notice ||
          (decision === "decline"
            ? "Request declined privately (looks identical to no match for requester)."
            : "Accepted anonymously. Now assign a delivery partner below.")
      );
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to respond.");
    }
  };

  const assignRider = async (matchId: string) => {
    setError("");
    const riderId = selectedRiders[matchId] || riders[0]?.id;
    if (!riderId) {
      setError("No delivery partner available.");
      return;
    }
    try {
      const res = await repoAssignMatchToRider(matchId, riderId);
      if (res.pickup_handover_code) {
        setPickupCodes((prev) => ({ ...prev, [matchId]: res.pickup_handover_code! }));
      }
      setToast(
        res.already_assigned
          ? `Delivery already assigned for ${res.package_code}.`
          : `Assigned ${res.package_code} to ${res.rider_name}. It is now live on their /delivery dashboard.`
      );
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to assign delivery partner.");
    }
  };

  return (
    <PortalShell
      requiredRole="customer"
      title="Incoming Match Alerts"
      subtitle="Shows the requested part name only — requester identity stays anonymous"
    >
      <div className="space-y-4">
        {toast && (
          <div className="px-4 py-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}
        {error && (
          <div className="px-4 py-3 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-[#D9232D] text-xs font-medium">
            {error}
          </div>
        )}

        {loading ? (
          <div className="bg-white dark:bg-[#12161F] rounded-3xl p-8 text-center text-sm text-slate-500">
            Checking incoming match alerts...
          </div>
        ) : matches.length === 0 ? (
          <div className="bg-white dark:bg-[#12161F] rounded-3xl p-10 text-center space-y-2 text-sm text-slate-500">
            <Inbox className="w-6 h-6 mx-auto text-slate-400" />
            <div>No incoming blind requests right now.</div>
          </div>
        ) : (
          matches.map((m) => (
            <div
              key={m.match_id}
              className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-500">
                    <span>{m.package_code}</span>
                    <span>&bull; {m.status.toUpperCase()}</span>
                    <span>&bull; {m.compatibility_status} ({m.compatibility_score}%)</span>
                  </div>
                  <div className="text-base font-semibold">
                    Requested part: {m.part_query || m.inventory_item_name}
                  </div>
                  <div className="text-xs text-slate-500">
                    Your listing: {m.inventory_item_name} &bull; Need: {m.quantity} pcs &bull;
                    Urgency: {m.urgency} &bull; {formatInr(m.unit_price_inr)}/unit
                  </div>
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                    Requester identity: Anonymous (hidden)
                  </div>
                </div>

                {m.status === "pending" && (
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void respond(m.match_id, "accept")}
                      className="px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => void respond(m.match_id, "decline")}
                      className="px-4 py-2 rounded-full bg-red-50 dark:bg-red-950/50 text-[#D9232D] text-xs font-semibold cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                )}
              </div>

              {m.status === "accepted" && (
                <div className="rounded-2xl bg-[#F4F6F9] dark:bg-[#1C222D] p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-medium">
                    <Truck className="w-4 h-4 text-[#D9232D]" />
                    <span>Assign to delivery partner (sends job to /delivery dashboard):</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={selectedRiders[m.match_id] || riders[0]?.id || ""}
                      onChange={(e) =>
                        setSelectedRiders((prev) => ({
                          ...prev,
                          [m.match_id]: e.target.value,
                        }))
                      }
                      className="px-3.5 py-2 text-xs bg-white dark:bg-[#12161F] dark:text-white rounded-full border border-slate-200 dark:border-slate-700"
                    >
                      {riders.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.cluster})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => void assignRider(m.match_id)}
                      className="px-4 py-2 rounded-full bg-[#12161F] dark:bg-white text-white dark:text-[#12161F] text-xs font-semibold cursor-pointer"
                    >
                      Assign to rider
                    </button>
                  </div>
                </div>
              )}

              {pickupCodes[m.match_id] && (
                <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 px-3.5 py-2.5 text-xs text-emerald-900 dark:text-emerald-200 font-mono">
                  One-time pickup handover code for rider: <strong>{pickupCodes[m.match_id]}</strong>
                </div>
              )}

              {m.branding_warning && (
                <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    Remove all company branding, logos, and invoices from the outside of the
                    package before handing it to the Leg 1 rider.
                  </span>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </PortalShell>
  );
}
