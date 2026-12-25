"use client";

import { useEffect, useState } from "react";
import { Lock, Plus, Trash2, Upload } from "lucide-react";
import PortalShell from "@/components/PortalShell";
import {
  repoCreateInventoryItem,
  repoDeleteInventoryItem,
  repoGetInventory,
} from "@/lib/repository";
import { parseSpreadsheetFile, mockExtractDocumentFile } from "@/lib/inventoryImport";
import {
  CATEGORIES,
  CONDITIONS,
  formatInr,
  type CategoryType,
  type ConditionType,
  type InventoryItem,
} from "@/lib/types";

export default function CustomerListingsPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const [name, setName] = useState("");
  const [model, setModel] = useState("");
  const [mfg, setMfg] = useState("");
  const [category, setCategory] = useState<CategoryType>("Bearing");
  const [condition, setCondition] = useState<ConditionType>("Unused Spare");
  const [qty, setQty] = useState("1");
  const [price, setPrice] = useState("0");
  const [leadHours, setLeadHours] = useState("2");
  const [pickupAddress, setPickupAddress] = useState("");
  const [pickupPhone, setPickupPhone] = useState("");

  const reload = async () => {
    setLoading(true);
    try {
      const list = await repoGetInventory();
      setItems(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load listings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setError("");
    try {
      await repoCreateInventoryItem({
        raw_name: name.trim(),
        normalized_name: name.trim(),
        model_number: model.trim(),
        manufacturer: mfg.trim(),
        category,
        condition,
        availability_type: "Sell",
        quantity: Math.max(1, Number(qty) || 1),
        unit_price_inr: Math.max(0, Number(price) || 0),
        lead_time_hours: Math.max(0.5, Number(leadHours) || 2),
        require_anonymous: true,
        pickup_address: pickupAddress.trim() || undefined,
        pickup_phone: pickupPhone.trim() || undefined,
      });
      setName("");
      setModel("");
      setMfg("");
      setQty("1");
      setPrice("0");
      setPickupAddress("");
      setPickupPhone("");
      setToast("Private listing saved. Invisible to public search & competitors.");
      setTimeout(() => setToast(""), 4000);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save listing.");
    }
  };

  const handleImportFile = async (file: File) => {
    setError("");
    try {
      const lower = file.name.toLowerCase();
      let draftRows;
      if (lower.endsWith(".xlsx") || lower.endsWith(".xls") || lower.endsWith(".csv")) {
        const res = await parseSpreadsheetFile(file, items, 0);
        draftRows = res.rows;
      } else {
        const res = await mockExtractDocumentFile(file, items, 0);
        draftRows = res.rows;
      }
      const valid = draftRows.filter((r) => r.normalized_name.trim() && r.category);
      for (const r of valid) {
        await repoCreateInventoryItem({
          raw_name: r.raw_name || r.normalized_name,
          normalized_name: r.normalized_name,
          model_number: r.model_number,
          manufacturer: r.manufacturer,
          category: r.category as CategoryType,
          condition: r.condition,
          availability_type: "Sell",
          quantity: Math.max(1, Number(r.quantity) || 1),
          unit_price_inr: r.unit_price_inr ? Number(r.unit_price_inr) : 0,
          lead_time_hours: r.lead_time_hours ? Number(r.lead_time_hours) : 2,
          require_anonymous: true,
          specs: r.specs,
        });
      }
      setToast(`Imported ${valid.length} private listings (anonymous by default).`);
      setTimeout(() => setToast(""), 4000);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
    }
  };

  return (
    <PortalShell
      requiredRole="customer"
      title="My Private Listings"
      subtitle="Sell surplus factory spares anonymously — never shown in public search, map, or analytics"
    >
      <div className="space-y-5">
        <div className="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            Customer stock is <strong>strictly private</strong> and always uses{" "}
            <strong>anonymous two-leg delivery</strong>. Pickup address &amp; phone are encrypted
            with AES-256-GCM and decrypted only for the assigned Leg 1 rider.
          </span>
        </div>

        {toast && (
          <div className="px-4 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs font-medium">
            {toast}
          </div>
        )}
        {error && (
          <div className="px-4 py-2.5 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-[#D9232D] text-xs font-medium">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleAdd}
            className="lg:col-span-5 bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Add private spare part</h2>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] text-xs font-medium cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#D9232D]" />
                <span>Import</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv,.pdf,image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImportFile(f);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>

            <input
              required
              placeholder="Part name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-2xl border border-slate-200 dark:border-slate-700"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                placeholder="Model number"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="px-3.5 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-2xl border border-slate-200 dark:border-slate-700"
              />
              <input
                placeholder="Manufacturer"
                value={mfg}
                onChange={(e) => setMfg(e.target.value)}
                className="px-3.5 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-2xl border border-slate-200 dark:border-slate-700"
              />
            </div>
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
                value={condition}
                onChange={(e) => setCondition(e.target.value as ConditionType)}
                className="px-3 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-2xl border border-slate-200 dark:border-slate-700"
              >
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <input
                type="number"
                min={1}
                placeholder="Qty"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="px-3 py-2 text-sm font-mono bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-2xl border border-slate-200 dark:border-slate-700"
              />
              <input
                type="number"
                min={0}
                placeholder="Price ₹"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="px-3 py-2 text-sm font-mono bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-2xl border border-slate-200 dark:border-slate-700"
              />
              <input
                type="number"
                min={0.5}
                step={0.5}
                placeholder="Hrs"
                value={leadHours}
                onChange={(e) => setLeadHours(e.target.value)}
                className="px-3 py-2 text-sm font-mono bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-2xl border border-slate-200 dark:border-slate-700"
              />
            </div>
            <input
              placeholder="Pickup address (encrypted AES-256-GCM)"
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              className="w-full px-4 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-2xl border border-slate-200 dark:border-slate-700"
            />
            <input
              placeholder="Pickup phone (encrypted AES-256-GCM)"
              value={pickupPhone}
              onChange={(e) => setPickupPhone(e.target.value)}
              className="w-full px-4 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] dark:text-white rounded-2xl border border-slate-200 dark:border-slate-700"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Save private listing
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {loading ? (
              <div className="bg-white dark:bg-[#12161F] rounded-3xl p-8 text-center text-sm text-slate-500">
                Loading your private listings...
              </div>
            ) : items.length === 0 ? (
              <div className="bg-white dark:bg-[#12161F] rounded-3xl p-8 text-center text-sm text-slate-500">
                No private listings yet. Add surplus stock to receive anonymous match alerts.
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 flex items-start justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300">
                        Always Anonymous
                      </span>
                      <span className="text-xs font-mono text-slate-500">
                        {item.manufacturer} {item.model_number}
                      </span>
                    </div>
                    <div className="text-sm font-semibold">{item.normalized_name}</div>
                    <div className="text-xs text-slate-500">
                      {item.category} &bull; {item.quantity} pcs &bull; {formatInr(item.unit_price_inr)} &bull; {item.condition}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await repoDeleteInventoryItem(item.id);
                      await reload();
                    }}
                    className="p-2 rounded-full text-slate-400 hover:bg-red-50 hover:text-[#D9232D] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </PortalShell>
  );
}
