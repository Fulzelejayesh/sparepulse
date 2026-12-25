"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ShoppingCart, Wrench } from "lucide-react";
import PortalShell from "@/components/PortalShell";
import { useAuth } from "@/components/AuthContext";
import { evaluateRepairVsReplace } from "@/lib/repairEngine";
import {
  repoCreateProcurementRequest,
  repoCreateRepairRequest,
  repoGetInventory,
  repoGetMachines,
  repoGetRepairServices,
} from "@/lib/repository";
import {
  CATEGORIES,
  formatInr,
  type CategoryType,
  type InventoryItem,
  type Machine,
  type RepairService,
} from "@/lib/types";

function RepairsContent() {
  const { user } = useAuth();
  const params = useSearchParams();
  const initialCategory = (params.get("category") as CategoryType) || "Motor";
  const initialMachineId = params.get("machineId") || "";
  const initialComponent = params.get("component") || "";

  const [services, setServices] = useState<RepairService[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);

  const [category, setCategory] = useState<CategoryType>(initialCategory);
  const [hourlyLoss, setHourlyLoss] = useState(4000);
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([repoGetRepairServices(), repoGetInventory(), repoGetMachines()])
      .then(([s, inv, m]) => {
        if (!active) return;
        setServices(s);
        setInventory(inv);
        setMachines(m);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const part = inventory.find((i) => i.category === category) || null;
  const service = services.find((s) => s.supported_categories.includes(category)) || null;

  const result = useMemo(() => {
    if (!part || !service) return null;
    return evaluateRepairVsReplace({
      hourlyProductionLossInr: hourlyLoss,
      replaceOption: {
        label: part.normalized_name,
        kind: "replace",
        directCostMin: part.unit_price_inr,
        directCostMax: part.unit_price_inr,
        downtimeHours: part.lead_time_hours,
        warrantyMonths: part.condition === "New" ? 12 : 6,
        expectedLifespanHours: part.expected_lifespan_hours,
        technicallyFeasible: true,
        isConfirmedQuote: false,
        conditionLabel: part.condition,
        availabilityLabel: `${part.quantity} in stock`,
      },
      repairOption: {
        label: service.title,
        kind: "repair",
        directCostMin: service.estimated_cost_min_inr,
        directCostMax: service.estimated_cost_max_inr,
        downtimeHours: service.turnaround_hours,
        warrantyMonths: service.warranty_months,
        expectedLifespanHours: service.expected_lifespan_hours,
        technicallyFeasible: service.technically_feasible,
        isConfirmedQuote: false,
        conditionLabel: "Repaired",
        availabilityLabel: service.availability,
        safetyWarning: service.safety_notes,
      },
    });
  }, [part, service, hourlyLoss]);

  const requestPart = () => {
    if (!part || !user) return;
    const m = machines.find((x) => x.id === initialMachineId);
    repoCreateProcurementRequest({
      inventory_item_id: part.id,
      part_name: part.normalized_name,
      model_number: part.model_number,
      manufacturer: part.manufacturer,
      vendor_node_id: part.node_id ?? 0,
      vendor_name: part.node_name,
      requester_user_id: user.id,
      requester_name: user.name,
      machine_id: m?.id,
      machine_name: m?.name,
      component_name: initialComponent || part.category,
      is_alternative: false,
      customer_verified: true,
      quantity: 1,
      unit_price_inr: part.unit_price_inr,
      total_price_inr: part.unit_price_inr,
      estimated_lead_time_hours: part.lead_time_hours,
    });
    setToast(`Ordered ${part.normalized_name}.`);
    setTimeout(() => setToast(""), 3500);
  };

  const requestRepair = () => {
    if (!service || !user || !service.technically_feasible) return;
    const m = machines.find((x) => x.id === initialMachineId);
    repoCreateRepairRequest({
      service_id: service.id,
      service_title: service.title,
      vendor_node_id: service.vendor_node_id,
      vendor_name: service.vendor_name,
      requester_user_id: user.id,
      requester_name: user.name,
      machine_id: m?.id,
      machine_name: m?.name,
      component_name: initialComponent || `${category} part`,
      issue_description: "Repair requested after cost comparison.",
      estimated_cost_inr: Math.round(
        (service.estimated_cost_min_inr + service.estimated_cost_max_inr) / 2
      ),
      turnaround_hours: service.turnaround_hours,
    });
    setToast(`Repair request sent to ${service.vendor_name}.`);
    setTimeout(() => setToast(""), 3500);
  };

  return (
    <PortalShell
      requiredRole="customer"
      title="Repairs"
      subtitle="Simple cost check: buy new or repair?"
    >
      <div className="space-y-5">
        {toast && (
          <div className="px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {toast}
          </div>
        )}

        {/* Simple 2-input bar */}
        <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <label className="text-[11px] text-slate-500 ml-1">What failed?</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CategoryType)}
              className="w-full mt-1 px-4 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="sm:w-56">
            <label className="text-[11px] text-slate-500 ml-1">Line loss per hour (â‚¹)</label>
            <input
              type="number"
              min={0}
              value={hourlyLoss}
              onChange={(e) => setHourlyLoss(Math.max(0, Number(e.target.value) || 0))}
              className="w-full mt-1 px-4 py-2.5 text-sm font-mono bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
            />
          </div>
        </div>

        {/* Clear Answer Banner */}
        {result && part && service ? (
          <>
            <div className="bento-hero-surface rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-1.5">
              <div className="text-xs font-semibold text-[#D9232D]">Best option</div>
              <h2 className="text-2xl font-semibold">
                {result.recommended === "replace"
                  ? "Buy a replacement"
                  : result.recommended === "repair"
                    ? "Repair the part"
                    : "Costs are similar â€” your call"}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {result.reasons[0]}
              </p>
            </div>

            {/* 2 Clean Choice Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div
                className={`bg-white dark:bg-[#12161F] rounded-3xl border p-6 flex flex-col justify-between gap-5 ${
                  result.recommended === "replace"
                    ? "border-[#D9232D] ring-2 ring-[#D9232D]/15"
                    : "border-slate-200/80 dark:border-slate-800"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Buy replacement</span>
                    {result.recommended === "replace" && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#D9232D] text-white">
                        Cheaper
                      </span>
                    )}
                  </div>
                  <div className="text-base font-semibold">{part.normalized_name}</div>
                  <div className="text-3xl font-semibold font-mono">{formatInr(result.replaceTotalCost)}</div>
                  <div className="space-y-1 text-xs text-slate-500">
                    <div>Part price: {formatInr(part.unit_price_inr)}</div>
                    <div>Wait time: {part.lead_time_hours} hrs ({formatInr(result.replaceDowntimeCost)} loss)</div>
                    <div>Shop: {part.node_name}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={requestPart}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-[#12161F] dark:bg-white text-white dark:text-[#12161F] text-xs font-semibold cursor-pointer"
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  Request part
                </button>
              </div>

              <div
                className={`bg-white dark:bg-[#12161F] rounded-3xl border p-6 flex flex-col justify-between gap-5 ${
                  result.recommended === "repair"
                    ? "border-[#D9232D] ring-2 ring-[#D9232D]/15"
                    : "border-slate-200/80 dark:border-slate-800"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Repair it</span>
                    {!service.technically_feasible ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-[#D9232D]">
                        <AlertTriangle className="w-3 h-3" />
                        Not safe
                      </span>
                    ) : result.recommended === "repair" ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#D9232D] text-white">
                        Cheaper
                      </span>
                    ) : null}
                  </div>
                  <div className="text-base font-semibold">{service.title}</div>
                  <div className="text-3xl font-semibold font-mono">{formatInr(result.repairTotalCost)}</div>
                  <div className="space-y-1 text-xs text-slate-500">
                    <div>
                      Est. repair: {formatInr(service.estimated_cost_min_inr)} â€“{" "}
                      {formatInr(service.estimated_cost_max_inr)}
                    </div>
                    <div>Wait time: {service.turnaround_hours} hrs ({formatInr(result.repairDowntimeCost)} loss)</div>
                    <div>Shop: {service.vendor_name} &bull; {service.warranty_months}m warranty</div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!service.technically_feasible}
                  onClick={requestRepair}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-[#D9232D] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  {service.technically_feasible ? "Request repair" : "Unsafe to repair"}
                </button>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 text-center">
              Total = direct cost + (wait time Ã— hourly line loss). Estimates only â€” confirm vendor quote.
            </p>
          </>
        ) : (
          <div className="bg-white dark:bg-[#12161F] rounded-3xl p-8 text-center text-sm text-slate-500">
            No repair option listed for {category} yet.
          </div>
        )}
      </div>
    </PortalShell>
  );
}

export default function CustomerRepairsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading...</div>}>
      <RepairsContent />
    </Suspense>
  );
}
