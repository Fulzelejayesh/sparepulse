"use client";

import { useEffect, useState } from "react";
import { Plus, Radio } from "lucide-react";
import PortalShell from "@/components/PortalShell";
import SosModal from "@/components/SosModal";
import PassModal from "@/components/PassModal";
import { useAuth } from "@/components/AuthContext";
import { repoGetSosRequests } from "@/lib/repository";
import type { SosRequestItem } from "@/lib/types";

export default function CustomerSosPage() {
  const { user } = useAuth();
  const [requests, setRequests] = useState<SosRequestItem[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [activePass, setActivePass] = useState<SosRequestItem | null>(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    repoGetSosRequests()
      .then((list) => {
        if (active) setRequests(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <PortalShell
      requiredRole="customer"
      title="Emergency SOS"
      subtitle="Broadcast critical line-down alerts to nearby Nagpur MIDC suppliers"
      actions={
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Broadcast SOS
        </button>
      }
    >
      <div className="space-y-4">
        {toast && (
          <div className="px-4 py-2.5 rounded-2xl bg-[#12161F] text-white text-xs font-medium">
            {toast}
          </div>
        )}

        {requests.length === 0 ? (
          <div className="bg-white dark:bg-[#12161F] rounded-3xl p-10 text-center text-sm text-slate-500">
            No active SOS alerts.
          </div>
        ) : (
          requests.map((sos) => (
            <div
              key={sos.id}
              className={`bg-white dark:bg-[#12161F] rounded-3xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                sos.status === "OPEN"
                  ? "border-red-200 dark:border-red-900"
                  : "border-slate-200/80 dark:border-slate-800"
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                      sos.status === "OPEN"
                        ? "bg-[#D9232D] text-white"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {sos.status === "OPEN" ? sos.urgency : `CLAIMED â€¢ ${sos.pass_code}`}
                  </span>
                  <span className="text-xs text-slate-400">{sos.deal_type}</span>
                </div>
                <div className="text-base font-semibold">{sos.part_query}</div>
                <div className="text-xs text-slate-500">
                  {sos.requester_name} &bull; {sos.requester_cluster}
                </div>
              </div>

              {sos.status === "CLAIMED" ? (
                <button
                  type="button"
                  onClick={() => setActivePass(sos)}
                  className="px-4 py-2 rounded-full bg-[#12161F] text-white text-xs font-semibold cursor-pointer"
                >
                  View pickup pass
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D9232D]">
                  <Radio className="w-4 h-4 animate-pulse" />
                  Awaiting supplier
                </span>
              )}
            </div>
          ))
        )}
      </div>

      <SosModal
        open={modalOpen}
        initialQuery=""
        initialCluster={user?.cluster || "Hingna MIDC"}
        onClose={() => setModalOpen(false)}
        onCreated={(sos) => {
          setRequests((prev) => [sos, ...prev]);
          setModalOpen(false);
          setToast(`SOS broadcasted for "${sos.part_query}"`);
        }}
      />
      <PassModal
        sos={activePass}
        onClose={() => setActivePass(null)}
        onToast={(msg) => setToast(msg)}
      />
    </PortalShell>
  );
}
