"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, Send } from "lucide-react";
import PortalShell from "@/components/PortalShell";
import {
  repoConfirmBlindRequest,
  repoCreateBlindRequest,
  repoGetBlindRequests,
  repoGetDeliveryRiders,
  repoGetMachines,
} from "@/lib/repository";
import {
  CATEGORIES,
  formatInr,
  type BlindRequestDto,
  type CategoryType,
  type Machine,
} from "@/lib/types";

export default function BlindRequestPage() {
  const [machines, setMachines] = useState<Machine[]>([]);
  const [requests, setRequests] = useState<BlindRequestDto[]>([]);
  const [riders, setRiders] = useState<Array<{ id: string; name: string; cluster: string }>>([]);

  const [machineId, setMachineId] = useState("");
  const [category, setCategory] = useState<CategoryType>("Bearing");
  const [targetModel, setTargetModel] = useState("");
  const [targetMfg, setTargetMfg] = useState("");
  const [qty, setQty] = useState("1");
  const [urgency, setUrgency] = useState<"Line Stopped - Critical" | "High" | "Standard">("High");
  const [anonymousDelivery, setAnonymousDelivery] = useState(true);
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryPhone, setDeliveryPhone] = useState("");

  const [confirming, setConfirming] = useState<BlindRequestDto | null>(null);
  const [selectedRiderId, setSelectedRiderId] = useState("");
  const [deliveryCode, setDeliveryCode] = useState("");
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  const reload = async () => {
    const [m, r, rd] = await Promise.all([
      repoGetMachines().catch(() => []),
      repoGetBlindRequests().catch(() => []),
      repoGetDeliveryRiders().catch(() => []),
    ]);
    setMachines(m);
    if (!machineId && m[0]) setMachineId(m[0].id);
    setRequests(r);
    setRiders(rd);
    if (!selectedRiderId && rd[0]) setSelectedRiderId(rd[0].id);
  };

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setToast("");
    try {
      const created = await repoCreateBlindRequest({
        machine_id: machineId,
        category,
        part_query: `${targetMfg} ${targetModel}`.trim() || category,
        target_model: targetModel.trim() || undefined,
        target_manufacturer: targetMfg.trim() || undefined,
        quantity: Math.max(1, Number(qty) || 1),
        urgency,
        anonymous_delivery: anonymousDelivery,
        delivery_address: deliveryAddress.trim() || undefined,
        delivery_phone: deliveryPhone.trim() || undefined,
      });
      setToast(`Blind request ${created.package_code} submitted.`);
      setTargetModel("");
      setTargetMfg("");
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit blind request.");
    }
  };

  const handleConfirm = async () => {
    if (!confirming) return;
    setError("");
    try {
      const res = await repoConfirmBlindRequest(confirming.id, {
        delivery_address: deliveryAddress.trim() || "Registered Factory Gate",
        delivery_phone: deliveryPhone.trim() || "+91 00000 00000",
        requester_rider_id: selectedRiderId || undefined,
      });
      if (res.delivery_code) setDeliveryCode(res.delivery_code);
      setToast(
        `Confirmed ${res.package_code} (${res.effective_anonymous ? "Anonymous 2-leg hub route" : "Direct delivery"}).`
      );
      setConfirming(null);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Confirmation failed.");
    }
  };

  return (
    <PortalShell
      requiredRole="customer"
      title="Blind Spare Request"
      subtitle="Privately match compatible stock across vendors & factories without exposing identities"
    >
      <div className="space-y-5">
        {toast && (
          <div className="px-4 py-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs font-medium">
            {toast}
            {deliveryCode && (
              <span className="ml-2 font-mono font-bold">
                Final delivery handover code: {deliveryCode}
              </span>
            )}
          </div>
        )}
        {error && (
          <div className="px-4 py-3 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-[#D9232D] text-xs font-medium">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-3"
          >
            <h2 className="text-base font-semibold">New blind request</h2>

            <select
              required
              value={machineId}
              onChange={(e) => setMachineId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-2xl border border-slate-200 dark:border-slate-700"
            >
              {machines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id} — {m.name}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryType)}
                className="px-3 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-2xl border border-slate-200 dark:border-slate-700"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={urgency}
                onChange={(e) =>
                  setUrgency(
                    e.target.value as "Line Stopped - Critical" | "High" | "Standard"
                  )
                }
                className="px-3 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-2xl border border-slate-200 dark:border-slate-700"
              >
                <option value="Line Stopped - Critical">Line Stopped - Critical</option>
                <option value="High">High</option>
                <option value="Standard">Standard</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                placeholder="Model (e.g. 6205-2RS1)"
                value={targetModel}
                onChange={(e) => setTargetModel(e.target.value)}
                className="px-3.5 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-2xl border border-slate-200 dark:border-slate-700"
              />
              <input
                placeholder="Manufacturer (e.g. SKF)"
                value={targetMfg}
                onChange={(e) => setTargetMfg(e.target.value)}
                className="px-3.5 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-2xl border border-slate-200 dark:border-slate-700"
              />
            </div>

            <input
              type="number"
              min={1}
              placeholder="Quantity *"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="w-full px-4 py-2 text-sm font-mono bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-2xl border border-slate-200 dark:border-slate-700"
            />
            <input
              placeholder="Delivery address (shared only with Leg 2 / Direct rider)"
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              className="w-full px-4 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-2xl border border-slate-200 dark:border-slate-700"
            />
            <input
              placeholder="Delivery contact phone"
              value={deliveryPhone}
              onChange={(e) => setDeliveryPhone(e.target.value)}
              className="w-full px-4 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-2xl border border-slate-200 dark:border-slate-700"
            />

            <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={anonymousDelivery}
                onChange={(e) => setAnonymousDelivery(e.target.checked)}
                className="mt-0.5 accent-[#D9232D]"
              />
              <span>
                <strong>Anonymous delivery</strong> — routes via neutral hub with two separate
                riders so supplier and requester never see each other.
              </span>
            </label>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Submit blind request
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {requests.length === 0 ? (
              <div className="bg-white dark:bg-[#12161F] rounded-3xl p-8 text-center text-sm text-slate-500">
                No blind requests submitted yet.
              </div>
            ) : (
              requests.map((r) => (
                <div
                  key={r.id}
                  className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-mono text-slate-500">
                      {r.package_code} &bull; {r.machine_id}
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#F4F6F9] dark:bg-[#1C222D]">
                      {r.status === "no_match" ? "No match available" : r.status}
                    </span>
                  </div>
                  <div className="text-sm font-semibold">
                    {r.part_query} ({r.quantity} pcs)
                  </div>
                  <div className="text-xs text-slate-500 flex flex-wrap gap-2">
                    {r.effective_anonymous ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Anonymous delivery
                      </span>
                    ) : (
                      <span>Supplier: {r.supplier?.name || "Confirmed"}</span>
                    )}
                    {r.eta_band && <span>&bull; ETA: {r.eta_band}</span>}
                    {r.total_price_inr !== null && (
                      <span>&bull; {formatInr(r.total_price_inr)}</span>
                    )}
                  </div>
                  {r.forced_anonymous_by_supplier && r.status === "awaiting_confirmation" && (
                    <div className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 rounded-2xl px-3 py-2">
                      The matched supplier requires anonymity. Confirming will use the anonymous
                      two-leg neutral hub delivery route.
                    </div>
                  )}
                  {r.status === "awaiting_confirmation" && (
                    <button
                      type="button"
                      onClick={() => setConfirming(r)}
                      className="px-4 py-1.5 rounded-full bg-[#12161F] dark:bg-white text-white dark:text-[#12161F] text-xs font-semibold cursor-pointer"
                    >
                      Confirm &amp; dispatch
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {confirming && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200 dark:border-slate-700 max-w-md w-full p-6 space-y-3">
            <h3 className="text-base font-semibold">Confirm dispatch ({confirming.package_code})</h3>
            {confirming.effective_anonymous && (
              <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 rounded-2xl p-3">
                Anonymous two-leg route active: Leg 1 rider takes the opaque package to the
                neutral hub. Your chosen Leg 2 rider delivers it from the hub to you.
              </p>
            )}
            <input
              placeholder="Delivery address *"
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              className="w-full px-4 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-2xl border border-slate-200 dark:border-slate-700"
            />
            <input
              placeholder="Delivery phone *"
              value={deliveryPhone}
              onChange={(e) => setDeliveryPhone(e.target.value)}
              className="w-full px-4 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-2xl border border-slate-200 dark:border-slate-700"
            />
            {riders.length > 0 && (
              <select
                value={selectedRiderId}
                onChange={(e) => setSelectedRiderId(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-2xl border border-slate-200 dark:border-slate-700"
              >
                {riders.map((rd) => (
                  <option key={rd.id} value={rd.id}>
                    {rd.name} ({rd.cluster})
                  </option>
                ))}
              </select>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirming(null)}
                className="px-4 py-2 rounded-full text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirm()}
                className="px-5 py-2 rounded-full bg-[#D9232D] text-white text-xs font-semibold cursor-pointer"
              >
                Confirm delivery
              </button>
            </div>
          </div>
        </div>
      )}
    </PortalShell>
  );
}
