"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Plus, Trash2, Truck, Wrench } from "lucide-react";
import PortalShell from "@/components/PortalShell";
import PassModal from "@/components/PassModal";
import { useAuth } from "@/components/AuthContext";
import {
  repoAssignMatchToRider,
  repoClaimSosRequest,
  repoCreateRepairService,
  repoDeleteRepairService,
  repoGetDeliveryRiders,
  repoGetIncomingMatches,
  repoGetProcurementRequests,
  repoGetRepairRequests,
  repoGetRepairServices,
  repoGetSosRequests,
  repoRespondToMatch,
  repoUpdateProcurementStatus,
  repoUpdateRepairRequestStatus,
} from "@/lib/repository";
import {
  CATEGORIES,
  formatInr,
  type CategoryType,
  type IncomingMatchDto,
  type ProcurementRequest,
  type RepairRequest,
  type RepairService,
  type SosRequestItem,
} from "@/lib/types";

export default function VendorRepairsAndRequestsPage() {
  const { user } = useAuth();
  const vendorNodeId = user?.vendor_node_id || 2;

  const [tab, setTab] = useState<"requests" | "blind" | "repairs" | "sos">("requests");
  const [procurements, setProcurements] = useState<ProcurementRequest[]>([]);
  const [repairs, setRepairs] = useState<RepairRequest[]>([]);
  const [services, setServices] = useState<RepairService[]>([]);
  const [sosList, setSosList] = useState<SosRequestItem[]>([]);
  const [blindMatches, setBlindMatches] = useState<IncomingMatchDto[]>([]);
  const [riders, setRiders] = useState<Array<{ id: string; name: string; cluster: string }>>([]);
  const [selectedRiders, setSelectedRiders] = useState<Record<string, string>>({});
  const [pickupCodes, setPickupCodes] = useState<Record<string, string>>({});
  const [activePass, setActivePass] = useState<SosRequestItem | null>(null);
  const [toast, setToast] = useState("");

  // Simple add-service state
  const [srvTitle, setSrvTitle] = useState("");
  const [srvCat, setSrvCat] = useState<CategoryType>("Bearing");
  const [srvPrice, setSrvPrice] = useState("1500");
  const [srvHours, setSrvHours] = useState("8");

  const reload = async () => {
    try {
      const [proc, rep, srv, sos, bm, rd] = await Promise.all([
        repoGetProcurementRequests({ vendor_node_id: vendorNodeId }),
        repoGetRepairRequests({ vendor_node_id: vendorNodeId }),
        repoGetRepairServices(vendorNodeId),
        repoGetSosRequests(),
        repoGetIncomingMatches().catch(() => []),
        repoGetDeliveryRiders().catch(() => []),
      ]);
      setProcurements(proc);
      setRepairs(rep);
      setServices(srv);
      setSosList(sos);
      setBlindMatches(bm);
      setRiders(rd);
    } catch {
      // ignore fetch error when env not yet configured
    }
  };

  useEffect(() => {
    reload();
  }, [vendorNodeId]);

  const handleAddService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!srvTitle.trim()) return;
    const price = Number(srvPrice) || 1000;
    repoCreateRepairService({
      vendor_node_id: vendorNodeId,
      vendor_name: user?.organization || "Vendor",
      cluster: user?.cluster || "Hingna MIDC",
      title: srvTitle.trim(),
      supported_categories: [srvCat],
      supported_machines: ["CNC Turning Center", "Hydraulic Press"],
      estimated_cost_min_inr: Math.round(price * 0.8),
      estimated_cost_max_inr: Math.round(price * 1.2),
      turnaround_hours: Number(srvHours) || 6,
      warranty_months: 3,
      availability: "Available",
      technically_feasible: true,
      description: srvTitle.trim(),
    });
    setSrvTitle("");
    reload();
  };

  return (
    <PortalShell
      requiredRole="vendor"
      title="Repairs & Requests"
      subtitle="Orders, repair jobs, services, and SOS alerts in one place"
    >
      <div className="space-y-5">
        {toast && (
          <div className="px-4 py-2.5 rounded-2xl bg-[#12161F] text-white text-xs font-medium">
            {toast}
          </div>
        )}

        <div className="inline-flex gap-1 p-1.5 rounded-full bg-white dark:bg-[#12161F] border border-slate-200/80 dark:border-slate-800">
          {[
            { id: "requests", label: `Requests (${procurements.length + repairs.length})` },
            { id: "blind", label: `Blind Alerts (${blindMatches.filter((m) => m.status === "pending").length})` },
            { id: "repairs", label: `My Services (${services.length})` },
            { id: "sos", label: `SOS (${sosList.filter((s) => s.status === "OPEN").length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as "requests" | "blind" | "repairs" | "sos")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                tab === t.id
                  ? "bg-[#12161F] dark:bg-white text-white dark:text-[#12161F]"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "requests" && (
          <div className="space-y-3">
            {procurements.map((p) => (
              <div
                key={p.id}
                className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs text-slate-400 font-mono">
                    PART &bull; {p.id} &bull; {p.status}
                  </div>
                  <div className="text-sm font-semibold">{p.part_name}</div>
                  <div className="text-xs text-slate-500">
                    {p.requester_name} &bull; Qty {p.quantity} &bull; {formatInr(p.total_price_inr)}
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  {p.status === "Pending" && (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          await repoUpdateProcurementStatus(p.id, "Confirmed");
                          await reload();
                        }}
                        className="px-4 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await repoUpdateProcurementStatus(p.id, "Cancelled");
                          await reload();
                        }}
                        className="px-4 py-1.5 rounded-full bg-red-50 text-[#D9232D] text-xs font-semibold cursor-pointer"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {p.status === "Confirmed" && (
                    <button
                      type="button"
                      onClick={async () => {
                        await repoUpdateProcurementStatus(p.id, "Dispatched");
                        await reload();
                      }}
                      className="px-4 py-1.5 rounded-full bg-[#12161F] dark:bg-white text-white dark:text-[#12161F] text-xs font-semibold cursor-pointer"
                    >
                      Dispatch
                    </button>
                  )}
                  {p.status === "Dispatched" && (
                    <button
                      type="button"
                      onClick={async () => {
                        await repoUpdateProcurementStatus(p.id, "Delivered");
                        await reload();
                      }}
                      className="px-4 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Delivered
                    </button>
                  )}
                </div>
              </div>
            ))}

            {repairs.map((r) => (
              <div
                key={r.id}
                className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs text-[#D9232D] font-mono flex items-center gap-1">
                    <Wrench className="w-3 h-3" />
                    REPAIR &bull; {r.id} &bull; {r.status}
                  </div>
                  <div className="text-sm font-semibold">{r.component_name}</div>
                  <div className="text-xs text-slate-500">{r.issue_description}</div>
                </div>
                <div className="flex gap-2 shrink-0">
                  {r.status === "Pending" && (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          await repoUpdateRepairRequestStatus(r.id, "Accepted");
                          await reload();
                        }}
                        className="px-4 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await repoUpdateRepairRequestStatus(r.id, "Rejected");
                          await reload();
                        }}
                        className="px-4 py-1.5 rounded-full bg-red-50 text-[#D9232D] text-xs font-semibold cursor-pointer"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {(r.status === "Accepted" || r.status === "In Progress") && (
                    <button
                      type="button"
                      onClick={async () => {
                        await repoUpdateRepairRequestStatus(
                          r.id,
                          r.status === "Accepted" ? "In Progress" : "Completed"
                        );
                        await reload();
                      }}
                      className="px-4 py-1.5 rounded-full bg-[#12161F] dark:bg-white text-white dark:text-[#12161F] text-xs font-semibold cursor-pointer"
                    >
                      {r.status === "Accepted" ? "Start" : "Complete"}
                    </button>
                  )}
                </div>
              </div>
            ))}

            {procurements.length === 0 && repairs.length === 0 && (
              <div className="bg-white dark:bg-[#12161F] rounded-3xl p-8 text-center text-sm text-slate-500">
                No requests yet.
              </div>
            )}
          </div>
        )}

        {tab === "repairs" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 space-y-3">
              {services.map((s) => (
                <div
                  key={s.id}
                  className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-semibold">{s.title}</div>
                    <div className="text-xs text-slate-500">
                      {s.supported_categories.join(", ")} &bull; {formatInr(s.estimated_cost_min_inr)}–{formatInr(s.estimated_cost_max_inr)} &bull; {s.turnaround_hours}h
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      repoDeleteRepairService(s.id);
                      reload();
                    }}
                    className="p-2 rounded-full text-slate-400 hover:text-[#D9232D] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
            <form
              onSubmit={handleAddService}
              className="lg:col-span-5 bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3"
            >
              <h3 className="text-sm font-semibold">Add service</h3>
              <input
                required
                placeholder="Service name *"
                value={srvTitle}
                onChange={(e) => setSrvTitle(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={srvCat}
                  onChange={(e) => setSrvCat(e.target.value as CategoryType)}
                  className="px-2 py-2 text-xs bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="number"
                  placeholder="₹ est."
                  value={srvPrice}
                  onChange={(e) => setSrvPrice(e.target.value)}
                  className="px-3 py-2 text-xs bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
                />
                <input
                  type="number"
                  placeholder="hrs"
                  value={srvHours}
                  onChange={(e) => setSrvHours(e.target.value)}
                  className="px-3 py-2 text-xs bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-full bg-[#D9232D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </form>
          </div>
        )}

        {tab === "blind" && (
          <div className="space-y-3">
            {blindMatches.length === 0 ? (
              <div className="bg-white dark:bg-[#12161F] rounded-3xl p-8 text-center text-sm text-slate-500">
                No blind match alerts yet.
              </div>
            ) : (
              blindMatches.map((m) => (
                <div
                  key={m.match_id}
                  className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs font-mono text-slate-500">
                        {m.package_code} &bull; {m.status.toUpperCase()} &bull; {m.compatibility_status} ({m.compatibility_score}%)
                      </div>
                      <div className="text-base font-semibold">
                        Requested part: {m.part_query || m.inventory_item_name}
                      </div>
                      <div className="text-xs text-slate-500">
                        Your listing: {m.inventory_item_name} &bull; Qty {m.quantity} &bull; {m.urgency} &bull; {formatInr(m.unit_price_inr)}/unit
                      </div>
                      <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                        Requester identity: Anonymous (hidden)
                      </div>
                    </div>
                    {m.status === "pending" && (
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await repoRespondToMatch(m.match_id, "accept", true);
                            setToast(res.notice || "Accepted anonymously. Assign a rider below.");
                            await reload();
                          }}
                          className="px-4 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await repoRespondToMatch(m.match_id, "decline");
                            setToast("Declined privately.");
                            await reload();
                          }}
                          className="px-4 py-1.5 rounded-full bg-red-50 dark:bg-red-950/50 text-[#D9232D] text-xs font-semibold cursor-pointer"
                        >
                          Decline
                        </button>
                      </div>
                    )}
                  </div>
                  {m.status === "accepted" && (
                    <div className="rounded-2xl bg-[#F4F6F9] dark:bg-[#1C222D] p-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                        <Truck className="w-4 h-4 text-[#D9232D]" />
                        Assign to delivery partner:
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={selectedRiders[m.match_id] || riders[0]?.id || ""}
                          onChange={(e) =>
                            setSelectedRiders((prev) => ({
                              ...prev,
                              [m.match_id]: e.target.value,
                            }))
                          }
                          className="px-3 py-1.5 text-xs bg-white dark:bg-[#12161F] dark:text-white rounded-full border border-slate-200 dark:border-slate-700"
                        >
                          {riders.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name} ({r.cluster})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={async () => {
                            const rid = selectedRiders[m.match_id] || riders[0]?.id;
                            if (!rid) return;
                            const res = await repoAssignMatchToRider(m.match_id, rid);
                            if (res.pickup_handover_code) {
                              setPickupCodes((prev) => ({
                                ...prev,
                                [m.match_id]: res.pickup_handover_code!,
                              }));
                            }
                            setToast(`Assigned ${res.package_code} to ${res.rider_name || "rider"}.`);
                            await reload();
                          }}
                          className="px-4 py-1.5 rounded-full bg-[#12161F] dark:bg-white text-white dark:text-[#12161F] text-xs font-semibold cursor-pointer"
                        >
                          Assign to rider
                        </button>
                      </div>
                    </div>
                  )}
                  {pickupCodes[m.match_id] && (
                    <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 px-3 py-2 text-xs font-mono text-emerald-900 dark:text-emerald-200">
                      One-time pickup code for rider: <strong>{pickupCodes[m.match_id]}</strong>
                    </div>
                  )}
                  {m.branding_warning && (
                    <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 px-3 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      Remove all company branding and invoices from the outside of the package.
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === "sos" && (
          <div className="space-y-3">
            {sosList.map((sos) => (
              <div
                key={sos.id}
                className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-semibold">{sos.part_query}</div>
                  <div className="text-xs text-slate-500">
                    {sos.requester_name} &bull; {sos.requester_cluster}
                  </div>
                </div>
                {sos.status === "OPEN" ? (
                  <button
                    type="button"
                    onClick={async () => {
                      const updated = await repoClaimSosRequest(sos.id, vendorNodeId);
                      setToast(`Pass ${updated.pass_code} issued.`);
                      await reload();
                    }}
                    className="px-4 py-2 rounded-full bg-[#D9232D] text-white text-xs font-semibold cursor-pointer"
                  >
                    I have it
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActivePass(sos)}
                    className="px-4 py-2 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] text-xs font-semibold cursor-pointer"
                  >
                    {sos.pass_code}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <PassModal sos={activePass} onClose={() => setActivePass(null)} onToast={setToast} />
    </PortalShell>
  );
}
