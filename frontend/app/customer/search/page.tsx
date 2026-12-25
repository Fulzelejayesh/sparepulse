"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  MapPin,
  PhoneCall,
  Scale,
  Search,
  ShieldAlert,
  ShoppingCart,
  X,
} from "lucide-react";
import PortalShell from "@/components/PortalShell";
import ContactModal from "@/components/ContactModal";
import { useAuth } from "@/components/AuthContext";
import { searchCompatibleParts, searchParts } from "@/lib/api";
import { repoCreateProcurementRequest, repoGetNodes } from "@/lib/repository";
import {
  CATEGORIES,
  CLUSTERS,
  compatibilityStatusBadgeClass,
  formatInr,
  type CategoryType,
  type CompatibilitySearchItem,
  type NodeItem,
  type PartSpecs,
  type SearchResultItem,
} from "@/lib/types";

const SpareMap = dynamic(() => import("@/components/SpareMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[420px] flex items-center justify-center bg-[#F4F6F9] dark:bg-[#1C222D] text-xs font-mono text-slate-500 rounded-3xl">
      Loading map...
    </div>
  ),
});

function SearchContent() {
  const { user } = useAuth();
  const params = useSearchParams();

  const initialCategory = (params.get("category") as CategoryType) || "Bearing";
  const initialModel = params.get("model") || "6205-2RS1";
  const initialMfg = params.get("mfg") || "SKF";
  const initialQuery = params.get("q") || "";
  const linkedMachineId = params.get("machineId") || undefined;
  const linkedComponentName = params.get("component") || undefined;

  const initialSpecs = useMemo<PartSpecs>(() => {
    const raw = params.get("specs");
    if (raw) {
      try {
        return JSON.parse(raw) as PartSpecs;
      } catch {
        // ignore
      }
    }
    return { bore_mm: 25, od_mm: 52, width_mm: 15, load_kn: 14.8, rpm: 14000 };
  }, [params]);

  const [category, setCategory] = useState<CategoryType>(initialCategory);
  const [targetModel, setTargetModel] = useState(initialModel);
  const [targetMfg, setTargetMfg] = useState(initialMfg);
  const [textQuery, setTextQuery] = useState(initialQuery);
  const [cluster, setCluster] = useState("");
  const [location, setLocation] = useState("Hingna MIDC");
  const [showMap, setShowMap] = useState(false);

  const [nodes, setNodes] = useState<NodeItem[]>([]);
  const [rawCompatible, setRawCompatible] = useState<CompatibilitySearchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [contactItem, setContactItem] = useState<SearchResultItem | null>(null);
  const [orderItem, setOrderItem] = useState<CompatibilitySearchItem | null>(null);
  const [orderQty, setOrderQty] = useState(1);
  const [verifiedAck, setVerifiedAck] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (initialQuery) setTextQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    let active = true;
    repoGetNodes()
      .then((list) => {
        if (active) setNodes(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const coords = CLUSTERS[location] || CLUSTERS["Hingna MIDC"];

  useEffect(() => {
    let active = true;
    setLoading(true);
    const trimmed = textQuery.trim();

    if (trimmed) {
      // Proper keyword search across ALL categories via /api/search
      searchParts({
        q: trimmed,
        cluster: cluster || undefined,
        user_lat: coords.lat,
        user_lng: coords.lng,
      })
        .then((res) => {
          if (!active) return;
          const mapped: CompatibilitySearchItem[] = res.results.map((item) => ({
            ...item,
            compatibility: {
              status: "compatible",
              score: Math.round(item.match_score),
              comparisons: [],
              reasons: [],
              disqualificationReasons: [],
              missingCriticalSpecs: [],
              requiresCustomerVerification: false,
            },
          }));
          setRawCompatible(mapped);
        })
        .catch(() => {
          if (active) setRawCompatible([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      searchCompatibleParts({
        category,
        targetModel: targetModel.trim() || undefined,
        targetManufacturer: targetMfg.trim() || undefined,
        targetSpecs: initialSpecs,
        user_lat: coords.lat,
        user_lng: coords.lng,
        cluster: cluster || undefined,
      })
        .then((list) => {
          if (active) setRawCompatible(list);
        })
        .catch(() => {
          if (active) setRawCompatible([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    return () => {
      active = false;
    };
  }, [textQuery, category, targetModel, targetMfg, initialSpecs, coords.lat, coords.lng, cluster]);

  const allEvaluated = rawCompatible;

  const compareItems = allEvaluated.filter((i) => compareIds.includes(i.id));

  const toggleCompare = (id: number) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  };

  const handleConfirmOrder = async () => {
    if (!orderItem || !user) return;
    if (orderItem.compatibility.requiresCustomerVerification && !verifiedAck) return;
    await repoCreateProcurementRequest({
      inventory_item_id: orderItem.id,
      part_name: orderItem.normalized_name,
      model_number: orderItem.model_number,
      manufacturer: orderItem.manufacturer,
      vendor_node_id: orderItem.node_id ?? 0,
      vendor_name: orderItem.node_name,
      requester_user_id: user.id,
      requester_name: user.name,
      machine_id: linkedMachineId,
      machine_name: linkedMachineId,
      component_name: linkedComponentName,
      is_alternative: orderItem.compatibility.status !== "exact",
      customer_verified: verifiedAck || orderItem.compatibility.status === "exact",
      quantity: orderQty,
      unit_price_inr: orderItem.unit_price_inr,
      total_price_inr: orderItem.unit_price_inr * orderQty,
      estimated_lead_time_hours: orderItem.lead_time_hours,
      notes: orderItem.compatibility.reasons.join(" "),
    });
    setToast(`Procurement request created for ${orderItem.normalized_name}`);
    setOrderItem(null);
    setVerifiedAck(false);
    setOrderQty(1);
    setTimeout(() => setToast(""), 4000);
  };

  const renderCard = (item: CompatibilitySearchItem) => {
    const c = item.compatibility;
    const isCompared = compareIds.includes(item.id);
    return (
      <div
        key={item.id}
        className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${compatibilityStatusBadgeClass(
                  c.status
                )}`}
              >
                {c.status} &bull; {c.score}%
              </span>
              <span className="font-mono text-xs text-slate-500">
                {item.manufacturer} {item.model_number}
              </span>
              {c.requiresCustomerVerification && c.status !== "disqualified" && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="w-3 h-3" />
                  Verify before order
                </span>
              )}
            </div>
            <h3 className="text-base font-semibold">{item.normalized_name}</h3>
            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
              <span className="font-medium text-[#12161F] dark:text-slate-200">{item.node_name}</span>
              {item.verified && <BadgeCheck className="w-3.5 h-3.5 text-emerald-500" />}
              <span>&bull; {item.distance_km} km</span>
              <span>&bull; ~{item.lead_time_hours}h lead</span>
              <span>&bull; {item.quantity} in stock</span>
            </div>
          </div>

          <div className="text-left sm:text-right shrink-0">
            <div className="text-lg font-semibold font-mono">{formatInr(item.unit_price_inr)}</div>
            <div className="text-[11px] text-slate-400">per unit (est.)</div>
          </div>
        </div>

        {/* Reason summary */}
        <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
          {c.disqualificationReasons.map((r) => (
            <div key={r} className="text-[#D9232D] font-medium flex items-start gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{r}</span>
            </div>
          ))}
          {c.reasons.slice(0, 2).map((r) => (
            <div key={r}>{r}</div>
          ))}
        </div>

        {/* Spec badges */}
        {c.comparisons.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {c.comparisons.map((spec) => (
              <span
                key={spec.key}
                title={spec.note}
                className={`px-2 py-0.5 rounded-full text-[11px] font-mono border ${
                  spec.outcome === "match"
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900"
                    : spec.outcome === "tolerance"
                      ? "bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-900"
                      : spec.outcome === "missing"
                        ? "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-900"
                        : "bg-red-50 dark:bg-red-950/40 text-[#D9232D] border-red-200 dark:border-red-900"
                }`}
              >
                {spec.label}: {spec.candidateValue !== undefined ? `${spec.candidateValue}${spec.unit || ""}` : "MISSING"}
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => toggleCompare(item.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer border ${
              isCompared
                ? "bg-[#12161F] text-white border-[#12161F]"
                : "bg-[#F4F6F9] dark:bg-[#1C222D] border-transparent text-slate-600 dark:text-slate-300"
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>{isCompared ? "Comparing" : "Compare"}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setContactItem(item)}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] text-xs font-semibold cursor-pointer"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              Call
            </button>
            {c.status !== "disqualified" && (
              <button
                type="button"
                onClick={() => {
                  setOrderItem(item);
                  setVerifiedAck(c.status === "exact");
                }}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                Request part
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <PortalShell
      requiredRole="customer"
      title="Spare-Part Compatibility Search"
      subtitle={
        linkedComponentName
          ? `Finding compatible replacements for ${linkedComponentName} (${linkedMachineId})`
          : "Rule-based technical specification matching across local vendors"
      }
      actions={
        <button
          type="button"
          onClick={() => setShowMap((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white dark:bg-[#12161F] border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
        >
          <MapPin className="w-3.5 h-3.5 text-[#D9232D]" />
          <span>{showMap ? "Hide map" : "Show map"}</span>
        </button>
      }
    >
      <div className="space-y-5">
        {toast && (
          <div className="px-4 py-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {toast}
          </div>
        )}

        {/* Search Controls */}
        <section className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CategoryType)}
              className="px-3.5 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              placeholder="Target model (e.g. 6205-2RS1)"
              value={targetModel}
              onChange={(e) => setTargetModel(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
            />
            <input
              placeholder="Manufacturer (e.g. SKF)"
              value={targetMfg}
              onChange={(e) => setTargetMfg(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
            />
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
            >
              <option value="Hingna MIDC">Hub: Hingna MIDC</option>
              <option value="MIHAN">Hub: MIHAN</option>
              <option value="Butibori MIDC">Hub: Butibori MIDC</option>
            </select>
            <select
              value={cluster}
              onChange={(e) => setCluster(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
            >
              <option value="">All clusters</option>
              <option value="Hingna MIDC">Hingna MIDC</option>
              <option value="MIHAN">MIHAN</option>
              <option value="Butibori MIDC">Butibori MIDC</option>
            </select>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              placeholder="Filter results by keyword, manufacturer, or code..."
              value={textQuery}
              onChange={(e) => setTextQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-full border border-slate-200 dark:border-slate-700"
            />
          </div>
        </section>

        {showMap && (
          <div className="h-[420px] rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#12161F]">
            <SpareMap
              allNodes={nodes}
              results={allEvaluated.filter((i) => i.compatibility.status !== "disqualified")}
              selectedLocation={location}
              clusterFilter={cluster}
              activeResultId={null}
              onSelectResult={() => {}}
              fitTrigger={allEvaluated.length}
            />
          </div>
        )}

        {/* Side-by-side comparison table */}
        {compareItems.length > 0 && (
          <section className="bg-white dark:bg-[#12161F] rounded-3xl border border-[#D9232D]/40 p-5 space-y-3 overflow-x-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Side-by-side comparison ({compareItems.length}/3)</h2>
              <button
                type="button"
                onClick={() => setCompareIds([])}
                className="text-xs text-slate-500 hover:text-[#D9232D] cursor-pointer"
              >
                Clear
              </button>
            </div>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  <th className="py-2 pr-3 text-slate-500">Attribute</th>
                  {compareItems.map((i) => (
                    <th key={i.id} className="py-2 px-3 font-semibold">{i.manufacturer} {i.model_number}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                <tr>
                  <td className="py-2 pr-3 text-slate-500">Compatibility</td>
                  {compareItems.map((i) => (
                    <td key={i.id} className="py-2 px-3 font-semibold uppercase">{i.compatibility.status} ({i.compatibility.score}%)</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-3 text-slate-500">Unit Price</td>
                  {compareItems.map((i) => (
                    <td key={i.id} className="py-2 px-3 font-mono">{formatInr(i.unit_price_inr)}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-3 text-slate-500">Lead Time / Stock</td>
                  {compareItems.map((i) => (
                    <td key={i.id} className="py-2 px-3">{i.lead_time_hours}h &bull; {i.quantity} pcs</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-3 text-slate-500">Vendor</td>
                  {compareItems.map((i) => (
                    <td key={i.id} className="py-2 px-3">{i.node_name}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </section>
        )}

        {/* Flat Search Results */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {loading
              ? "Searching..."
              : textQuery.trim()
                ? `Search results for "${textQuery.trim()}" (${allEvaluated.length})`
                : `Search results (${allEvaluated.length})`}
          </h2>
          {!loading && allEvaluated.length === 0 ? (
            <div className="text-xs text-slate-500 bg-white dark:bg-[#12161F] rounded-2xl p-6 text-center">
              No spare parts matched your search. Try another keyword, model number, or brand.
            </div>
          ) : (
            allEvaluated.map(renderCard)
          )}
        </section>
      </div>

      <ContactModal item={contactItem} onClose={() => setContactItem(null)} />

      {/* Initiate Procurement Request Modal */}
      {orderItem && (
        <div
          className="fixed inset-0 z-50 bg-[#12161F]/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOrderItem(null);
          }}
        >
          <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200 dark:border-slate-700 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Initiate procurement request</h3>
              <button type="button" onClick={() => setOrderItem(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-sm">
              <div className="font-semibold">{orderItem.normalized_name}</div>
              <div className="text-xs text-slate-500">
                {orderItem.node_name} &bull; {formatInr(orderItem.unit_price_inr)}/unit
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Quantity</label>
              <input
                type="number"
                min={1}
                max={orderItem.quantity}
                value={orderQty}
                onChange={(e) => setOrderQty(Math.max(1, Number(e.target.value) || 1))}
                className="w-full mt-1 px-4 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
              />
            </div>
            {orderItem.compatibility.requiresCustomerVerification && (
              <label className="flex items-start gap-2.5 text-xs bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-2xl p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={verifiedAck}
                  onChange={(e) => setVerifiedAck(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I have verified technical specifications and approve this{" "}
                  <strong>{orderItem.compatibility.status}</strong> component for procurement.
                </span>
              </label>
            )}
            <div className="flex items-center justify-between pt-2">
              <span className="text-sm font-mono font-bold">
                Total: {formatInr(orderItem.unit_price_inr * orderQty)}
              </span>
              <button
                type="button"
                disabled={orderItem.compatibility.requiresCustomerVerification && !verifiedAck}
                onClick={handleConfirmOrder}
                className="px-5 py-2.5 rounded-full bg-[#D9232D] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                Submit request
              </button>
            </div>
          </div>
        </div>
      )}
    </PortalShell>
  );
}

export default function SparePartSearchPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading search...</div>}>
      <SearchContent />
    </Suspense>
  );
}
