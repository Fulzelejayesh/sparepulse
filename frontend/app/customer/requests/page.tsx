"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, ClipboardCheck } from "lucide-react";
import PortalShell from "@/components/PortalShell";
import {
  repoAddMaintenanceRecord,
  repoGetProcurementRequests,
  repoGetRepairRequests,
} from "@/lib/repository";
import { formatInr, type ProcurementRequest, type RepairRequest } from "@/lib/types";

export default function CustomerRequestsPage() {
  const [procurements, setProcurements] = useState<ProcurementRequest[]>([]);
  const [repairs, setRepairs] = useState<RepairRequest[]>([]);
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([repoGetProcurementRequests(), repoGetRepairRequests()])
      .then(([p, r]) => {
        if (!active) return;
        setProcurements(p);
        setRepairs(r);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const logToHistory = async (machineId: string, type: "Replacement" | "Repair", summary: string, cost?: number) => {
    await repoAddMaintenanceRecord(machineId, {
      type,
      date: new Date().toISOString().slice(0, 10),
      summary,
      cost_inr: cost,
      status: "Completed",
    });
    setToast(`Logged to machine ${machineId} maintenance history.`);
    setTimeout(() => setToast(""), 3500);
  };

  return (
    <PortalShell
      requiredRole="customer"
      title="Requests & Orders"
      subtitle="Track spare-part procurement requests, repair jobs, and log completed work to machine passports"
    >
      <div className="space-y-6">
        {toast && (
          <div className="px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {toast}
          </div>
        )}

        <section className="space-y-3">
          <h2 className="text-base font-semibold">Procurement requests ({procurements.length})</h2>
          {procurements.map((p) => (
            <div
              key={p.id}
              className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-slate-500">{p.id}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#F4F6F9] dark:bg-[#1C222D]">
                    {p.status}
                  </span>
                  {p.is_alternative && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-sky-700">
                      Alternative (Verified)
                    </span>
                  )}
                </div>
                <div className="text-sm font-semibold">{p.part_name}</div>
                <div className="text-xs text-slate-500">
                  {p.vendor_name} &bull; Qty {p.quantity} &bull; {formatInr(p.total_price_inr)}
                  {p.machine_id ? ` â€¢ Machine: ${p.machine_id}` : ""}
                </div>
              </div>
              {p.machine_id && (
                <button
                  type="button"
                  onClick={() =>
                    logToHistory(
                      p.machine_id!,
                      "Replacement",
                      `Replaced ${p.component_name || p.part_name} (${p.id})`,
                      p.total_price_inr
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#12161F] dark:bg-white text-white dark:text-[#12161F] text-xs font-semibold cursor-pointer shrink-0"
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  Log to machine history
                </button>
              )}
            </div>
          ))}
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold">Repair requests ({repairs.length})</h2>
          {repairs.map((r) => (
            <div
              key={r.id}
              className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-slate-500">{r.id}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#F4F6F9] dark:bg-[#1C222D]">
                    {r.status}
                  </span>
                </div>
                <div className="text-sm font-semibold">{r.component_name} â€” {r.service_title}</div>
                <div className="text-xs text-slate-500">
                  {r.vendor_name} &bull; Est. {formatInr(r.estimated_cost_inr)} &bull; {r.turnaround_hours}h turnaround
                </div>
              </div>
              {r.machine_id && (
                <button
                  type="button"
                  onClick={() =>
                    logToHistory(
                      r.machine_id!,
                      "Repair",
                      `Repair job ${r.id}: ${r.component_name}`,
                      r.estimated_cost_inr
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#12161F] dark:bg-white text-white dark:text-[#12161F] text-xs font-semibold cursor-pointer shrink-0"
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  Log to machine history
                </button>
              )}
            </div>
          ))}
        </section>
      </div>
    </PortalShell>
  );
}
