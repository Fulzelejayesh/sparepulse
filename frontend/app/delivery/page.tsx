"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, MapPin, Package, ShieldCheck } from "lucide-react";
import PortalShell from "@/components/PortalShell";
import {
  repoGetDeliveryJobs,
  repoUpdateDeliveryJobStatus,
} from "@/lib/repository";
import type { DeliveryJobDto, DeliveryJobStatus } from "@/lib/types";

export default function DeliveryDashboardPage() {
  const [jobs, setJobs] = useState<DeliveryJobDto[]>([]);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  const reload = async () => {
    setLoading(true);
    try {
      const list = await repoGetDeliveryJobs();
      setJobs(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load assigned jobs.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  const advance = async (job: DeliveryJobDto, nextStatus: DeliveryJobStatus) => {
    setError("");
    setToast("");
    try {
      const handoverCode = codes[job.id] || "";
      await repoUpdateDeliveryJobStatus(job.id, nextStatus, handoverCode || undefined);
      setToast(`${job.package_code} marked as ${nextStatus.replace("_", " ")}.`);
      setCodes((prev) => ({ ...prev, [job.id]: "" }));
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update job.");
    }
  };

  return (
    <PortalShell
      requiredRole="delivery"
      title="Delivery Dashboard"
      subtitle="Neutral rider view — shows only the information required for your assigned leg"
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
            Loading assigned jobs...
          </div>
        ) : jobs.length === 0 ? (
          <div className="bg-white dark:bg-[#12161F] rounded-3xl p-10 text-center space-y-2 text-sm text-slate-500">
            <Package className="w-6 h-6 mx-auto text-slate-400" />
            <div>No delivery jobs assigned to you right now.</div>
          </div>
        ) : (
          jobs.map((job) => (
            <div
              key={job.id}
              className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-semibold">{job.package_code}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-[#F4F6F9] dark:bg-[#1C222D]">
                    {job.leg === "direct"
                      ? "Direct"
                      : job.leg === "leg1"
                        ? "Leg 1 (Supplier → Hub)"
                        : "Leg 2 (Hub → Requester)"}
                  </span>
                  {job.is_anonymous && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400">
                      <ShieldCheck className="w-3 h-3" />
                      Anonymous
                    </span>
                  )}
                </div>
                <span className="text-xs font-semibold uppercase text-slate-500">
                  {job.status.replace("_", " ")}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl bg-[#F4F6F9] dark:bg-[#1C222D] p-3 space-y-1">
                  <div className="text-slate-400 uppercase font-semibold flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    Pickup: {job.pickup_label}
                  </div>
                  {job.pickup_address && <div>{job.pickup_address}</div>}
                  {job.pickup_phone && <div className="font-mono">{job.pickup_phone}</div>}
                  {job.leg === "leg2" && job.hub && <div>{job.hub.address}</div>}
                </div>

                <div className="rounded-2xl bg-[#F4F6F9] dark:bg-[#1C222D] p-3 space-y-1">
                  <div className="text-slate-400 uppercase font-semibold flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    Dropoff: {job.dropoff_label}
                  </div>
                  {job.leg === "leg1" && job.hub && <div>{job.hub.address}</div>}
                  {job.dropoff_address && <div>{job.dropoff_address}</div>}
                  {job.dropoff_phone && <div className="font-mono">{job.dropoff_phone}</div>}
                </div>
              </div>

              {job.status !== "delivered" && job.status !== "cancelled" && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {job.status === "assigned" && (
                    <button
                      type="button"
                      onClick={() => void advance(job, "accepted")}
                      className="px-4 py-2 rounded-full bg-[#12161F] dark:bg-white text-white dark:text-[#12161F] text-xs font-semibold cursor-pointer"
                    >
                      Accept job
                    </button>
                  )}

                  {job.status !== "assigned" && (
                    <>
                      <input
                        placeholder="6-digit handover code"
                        value={codes[job.id] || ""}
                        onChange={(e) =>
                          setCodes((prev) => ({ ...prev, [job.id]: e.target.value }))
                        }
                        className="px-3.5 py-2 text-xs font-mono bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-full border border-slate-200 dark:border-slate-700"
                      />
                      {job.status === "accepted" && (
                        <button
                          type="button"
                          onClick={() => void advance(job, "picked_up")}
                          className="px-4 py-2 rounded-full bg-[#D9232D] text-white text-xs font-semibold cursor-pointer"
                        >
                          Confirm picked up
                        </button>
                      )}
                      {job.status === "picked_up" && job.leg === "leg1" && (
                        <button
                          type="button"
                          onClick={() => void advance(job, "at_hub")}
                          className="px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          Confirm dropped at hub
                        </button>
                      )}
                      {job.status === "picked_up" && (job.leg === "leg2" || job.leg === "direct") && (
                        <button
                          type="button"
                          onClick={() => void advance(job, "delivered")}
                          className="px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          Confirm delivered
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </PortalShell>
  );
}
