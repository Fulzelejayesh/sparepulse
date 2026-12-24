"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, Wrench } from "lucide-react";
import PortalShell from "@/components/PortalShell";
import { useAuth } from "@/components/AuthContext";
import {
  repoCreateRepairService,
  repoDeleteRepairService,
  repoGetRepairServices,
} from "@/lib/repository";
import { CATEGORIES, formatInr, type CategoryType, type RepairService } from "@/lib/types";

export default function VendorRepairsPage() {
  const { user } = useAuth();
  const vendorNodeId = user?.vendor_node_id || 2;
  const [services, setServices] = useState<RepairService[]>([]);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<CategoryType>("Bearing");
  const [minCost, setMinCost] = useState("1000");
  const [maxCost, setMaxCost] = useState("2500");
  const [turnaround, setTurnaround] = useState("8");
  const [warranty, setWarranty] = useState("3");
  const [feasible, setFeasible] = useState(true);

  useEffect(() => {
    let active = true;
    repoGetRepairServices(vendorNodeId)
      .then((list) => {
        if (active) setServices(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [vendorNodeId]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await repoCreateRepairService({
      vendor_node_id: vendorNodeId,
      vendor_name: user?.organization || "Vendor",
      cluster: user?.cluster || "Hingna MIDC",
      title: title.trim(),
      supported_categories: [category],
      supported_machines: ["CNC Turning Center", "Hydraulic Press"],
      estimated_cost_min_inr: Number(minCost) || 0,
      estimated_cost_max_inr: Number(maxCost) || 0,
      turnaround_hours: Number(turnaround) || 4,
      warranty_months: Number(warranty) || 0,
      availability: "Available",
      technically_feasible: feasible,
      description: `Offered by ${user?.organization || "Vendor"}.`,
    });
    setServices(await repoGetRepairServices(vendorNodeId));
    setTitle("");
  };

  return (
    <PortalShell
      requiredRole="vendor"
      title="Repair Services"
      subtitle="Offer and manage repair & overhaul services alongside your spare-part inventory"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-3">
          {services.length === 0 ? (
            <div className="bg-white dark:bg-[#12161F] rounded-3xl p-8 text-center text-sm text-slate-500">
              No repair services added yet. Use the form to list your first service.
            </div>
          ) : (
            services.map((s) => (
              <div
                key={s.id}
                className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 flex items-start justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Wrench className="w-4 h-4 text-[#D9232D]" />
                    <span className="text-sm font-semibold">{s.title}</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {s.supported_categories.join(", ")} &bull;{" "}
                    {formatInr(s.estimated_cost_min_inr)} – {formatInr(s.estimated_cost_max_inr)} &bull;{" "}
                    {s.turnaround_hours}h turnaround &bull; {s.warranty_months}m warranty
                  </div>
                  <div className="flex gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700">
                      {s.availability}
                    </span>
                    {!s.technically_feasible && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-[#D9232D]">
                        Marked Infeasible
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await repoDeleteRepairService(s.id);
                    setServices(await repoGetRepairServices(vendorNodeId));
                  }}
                  className="p-2 rounded-full text-slate-400 hover:bg-red-50 hover:text-[#D9232D] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={handleAdd}
          className="lg:col-span-5 bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-3.5"
        >
          <h2 className="text-base font-semibold">Add repair service</h2>
          <input
            required
            placeholder="Service title *"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as CategoryType)}
            className="w-full px-4 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              placeholder="Min cost (₹)"
              value={minCost}
              onChange={(e) => setMinCost(e.target.value)}
              className="px-3.5 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
            />
            <input
              type="number"
              placeholder="Max cost (₹)"
              value={maxCost}
              onChange={(e) => setMaxCost(e.target.value)}
              className="px-3.5 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              placeholder="Turnaround (hrs)"
              value={turnaround}
              onChange={(e) => setTurnaround(e.target.value)}
              className="px-3.5 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
            />
            <input
              type="number"
              placeholder="Warranty (months)"
              value={warranty}
              onChange={(e) => setWarranty(e.target.value)}
              className="px-3.5 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
            />
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={feasible}
              onChange={(e) => setFeasible(e.target.checked)}
            />
            Technically feasible &amp; safe to recommend
          </label>
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-[#D9232D] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Save service
          </button>
        </form>
      </div>
    </PortalShell>
  );
}
