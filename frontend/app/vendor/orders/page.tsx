"use client";

import { useEffect, useState } from "react";
import PortalShell from "@/components/PortalShell";
import PassModal from "@/components/PassModal";
import { useAuth } from "@/components/AuthContext";
import {
  repoClaimSosRequest,
  repoGetProcurementRequests,
  repoGetSosRequests,
  repoUpdateProcurementStatus,
} from "@/lib/repository";
import { formatInr, type ProcurementRequest, type SosRequestItem } from "@/lib/types";

export default function VendorOrdersPage() {
  const { user } = useAuth();
  const vendorNodeId = user?.vendor_node_id || 2;
  const [orders, setOrders] = useState<ProcurementRequest[]>([]);
  const [sosList, setSosList] = useState<SosRequestItem[]>([]);
  const [activePass, setActivePass] = useState<SosRequestItem | null>(null);
  const [toast, setToast] = useState("");

  const reload = async () => {
    try {
      const [ord, sos] = await Promise.all([
        repoGetProcurementRequests({ vendor_node_id: vendorNodeId }),
        repoGetSosRequests(),
      ]);
      setOrders(ord);
      setSosList(sos);
    } catch {
      // ignore fetch error when env not yet configured
    }
  };

  useEffect(() => {
    reload();
  }, [vendorNodeId]);

  return (
    <PortalShell
      requiredRole="vendor"
      title="Orders & Dispatch"
      subtitle="Fulfill confirmed procurement orders and claim live SOS pickup passes"
    >
      <div className="space-y-6">
        {toast && (
          <div className="px-4 py-2.5 rounded-2xl bg-[#12161F] text-white text-xs font-medium">
            {toast}
          </div>
        )}

        <section className="space-y-3">
          <h2 className="text-base font-semibold">Procurement orders ({orders.length})</h2>
          {orders.map((o) => (
            <div
              key={o.id}
              className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="text-sm font-semibold">
                  {o.part_name} <span className="font-mono text-xs text-slate-400">({o.id})</span>
                </div>
                <div className="text-xs text-slate-500">
                  {o.requester_name} &bull; Qty {o.quantity} &bull; {formatInr(o.total_price_inr)} &bull; Status: <strong>{o.status}</strong>
                </div>
              </div>
              <div className="flex gap-2">
                {o.status === "Confirmed" && (
                  <button
                    type="button"
                    onClick={async () => {
                      await repoUpdateProcurementStatus(o.id, "Dispatched");
                      await reload();
                    }}
                    className="px-4 py-2 rounded-full bg-[#12161F] text-white text-xs font-semibold cursor-pointer"
                  >
                    Mark dispatched
                  </button>
                )}
                {o.status === "Dispatched" && (
                  <button
                    type="button"
                    onClick={async () => {
                      await repoUpdateProcurementStatus(o.id, "Delivered");
                      await reload();
                    }}
                    className="px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Mark delivered
                  </button>
                )}
              </div>
            </div>
          ))}
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold">Live SOS pickup passes ({sosList.length})</h2>
          {sosList.map((sos) => (
            <div
              key={sos.id}
              className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="text-sm font-semibold">{sos.part_query}</div>
                <div className="text-xs text-slate-500">
                  {sos.requester_name} &bull; {sos.requester_cluster} &bull; {sos.deal_type}
                </div>
              </div>
              {sos.status === "OPEN" ? (
                <button
                  type="button"
                  onClick={async () => {
                    const updated = await repoClaimSosRequest(sos.id, vendorNodeId);
                    setToast(`Issued pass ${updated.pass_code}`);
                    await reload();
                  }}
                  className="px-4 py-2 rounded-full bg-[#D9232D] text-white text-xs font-semibold cursor-pointer"
                >
                  I have it — issue pass
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActivePass(sos)}
                  className="px-4 py-2 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] text-xs font-semibold cursor-pointer"
                >
                  View pass ({sos.pass_code})
                </button>
              )}
            </div>
          ))}
        </section>
      </div>

      <PassModal
        sos={activePass}
        onClose={() => setActivePass(null)}
        onToast={(msg) => setToast(msg)}
      />
    </PortalShell>
  );
}
