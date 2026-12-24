"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Camera,
  Check,
  Package,
  Pencil,
  Plus,
  ScanLine,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  analyzePhotoRegister,
  bulkInsertInventory,
  createInventoryItem,
  deleteInventoryItem,
  fetchInventory,
  updateInventoryItem,
} from "@/lib/api";
import {
  AVAILABILITY_TYPES,
  CATEGORIES,
  CONDITIONS,
  type AvailabilityType,
  type CategoryType,
  type ConditionType,
  type InventoryDraftItem,
  type InventoryItem,
} from "@/lib/types";

interface VendorInventoryCrudProps {
  vendorNodeId: number;
  vendorNodeLabel: string;
  onInventoryChanged: () => Promise<void>;
  onToast: (msg: string) => void;
  externalAddTrigger?: number;
}

const EMPTY_FORM: InventoryDraftItem = {
  raw_name: "",
  normalized_name: "",
  category: "Bearing",
  quantity: 1,
  condition: "New",
  availability_type: "Sell",
};

export default function VendorInventoryCrud({
  vendorNodeId,
  vendorNodeLabel,
  onInventoryChanged,
  onToast,
  externalAddTrigger = 0,
}: VendorInventoryCrudProps) {
  const [activeTab, setActiveTab] = useState<"crud" | "photo">("crud");

  // CRUD state
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [notice, setNotice] = useState<{ text: string; type: "error" | "info" } | null>(
    null
  );

  // Add / Edit modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [formData, setFormData] = useState<InventoryDraftItem>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<InventoryItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Photo AI tab state
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoDrafts, setPhotoDrafts] = useState<InventoryDraftItem[]>([]);
  const [photoNotice, setPhotoNotice] = useState<{
    text: string;
    type: "error" | "info";
  } | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setNotice(null);
    try {
      const data = await fetchInventory({
        node_id: vendorNodeId,
        q: searchQ,
        category: categoryFilter,
      });
      setItems(data.items || []);
    } catch (err) {
      setNotice({
        text: err instanceof Error ? err.message : "Failed to load inventory",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [vendorNodeId, searchQ, categoryFilter]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const openAddForm = useCallback(() => {
    setEditingItem(null);
    setFormData(EMPTY_FORM);
    setFormError("");
    setFormOpen(true);
  }, []);

  useEffect(() => {
    if (externalAddTrigger > 0) {
      openAddForm();
    }
  }, [externalAddTrigger, openAddForm]);

  const openEditForm = (item: InventoryItem) => {
    setEditingItem(item);
    setFormData({
      raw_name: item.raw_name,
      normalized_name: item.normalized_name,
      category: item.category,
      quantity: item.quantity,
      condition: item.condition,
      availability_type: item.availability_type,
    });
    setFormError("");
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const raw = formData.raw_name.trim();
    const norm = formData.normalized_name.trim() || raw;
    if (!raw) {
      setFormError("Store register label / short name is required.");
      return;
    }
    if (!norm) {
      setFormError("Standardized part name is required.");
      return;
    }
    if (formData.quantity < 1) {
      setFormError("Quantity must be at least 1.");
      return;
    }

    setSaving(true);
    try {
      if (editingItem) {
        await updateInventoryItem(editingItem.id, {
          ...formData,
          raw_name: raw,
          normalized_name: norm,
        });
        onToast(`Updated "${norm}"`);
      } else {
        await createInventoryItem({
          node_id: vendorNodeId,
          ...formData,
          raw_name: raw,
          normalized_name: norm,
        });
        onToast(`Added "${norm}" to your inventory`);
      }
      setFormOpen(false);
      await loadItems();
      await onInventoryChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save part");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteInventoryItem(deleteTarget.id);
      onToast(`Deleted "${deleteTarget.normalized_name}"`);
      setDeleteTarget(null);
      await loadItems();
      await onInventoryChanged();
    } catch (err) {
      setNotice({
        text: err instanceof Error ? err.message : "Failed to delete item",
        type: "error",
      });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleParsePhoto = async (fileOverride?: File) => {
    const file = fileOverride || photoFile;
    if (!file) {
      setPhotoNotice({
        text: "Please select a photo of a stock register first.",
        type: "error",
      });
      return;
    }
    setPhotoNotice(null);
    setPhotoLoading(true);
    try {
      const data = await analyzePhotoRegister(file);
      const extracted = data.items || [];
      setPhotoDrafts(extracted);
      if (extracted.length === 0) {
        setPhotoNotice({
          text: "No spare parts could be read from this photo.",
          type: "error",
        });
      }
    } catch (err) {
      setPhotoNotice({
        text: err instanceof Error ? err.message : "Failed to analyze register photo",
        type: "error",
      });
    } finally {
      setPhotoLoading(false);
    }
  };

  const handlePublishPhotoDrafts = async () => {
    if (!photoDrafts.length) return;
    setPhotoLoading(true);
    try {
      const res = await bulkInsertInventory(vendorNodeId, photoDrafts);
      setPhotoDrafts([]);
      setPhotoFile(null);
      setPhotoNotice(null);
      setActiveTab("crud");
      await loadItems();
      await onInventoryChanged();
      onToast(`Published ${res.added_count} spares from photo to ${res.node_name}`);
    } catch (err) {
      setPhotoNotice({
        text: err instanceof Error ? err.message : "Failed to publish items",
        type: "error",
      });
    } finally {
      setPhotoLoading(false);
    }
  };

  return (
    <section className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_16px_rgba(18,22,31,0.04)] p-5 sm:p-6 space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-[#12161F] dark:text-white">
            Inventory manager
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-md">
            {vendorNodeLabel}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] border border-slate-200/70 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setActiveTab("crud")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                activeTab === "crud"
                  ? "bg-[#12161F] dark:bg-white text-white dark:text-[#12161F] shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-[#12161F] dark:hover:text-white"
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Items ({items.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("photo")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                activeTab === "photo"
                  ? "bg-[#12161F] dark:bg-white text-white dark:text-[#12161F] shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-[#12161F] dark:hover:text-white"
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Photo AI</span>
            </button>
          </div>

          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add part</span>
          </button>
        </div>
      </div>

      {activeTab === "crud" ? (
        <div className="space-y-4">
          {/* Search & Category Pills */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search your parts by code or name..."
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] text-slate-900 dark:text-white placeholder-slate-400 border border-slate-200/80 dark:border-slate-700 rounded-full focus:outline-none focus:bg-white dark:focus:bg-[#161B26] focus:border-[#12161F] dark:focus:border-slate-500 transition-colors"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-4 py-2.5 text-xs font-medium bg-[#F4F6F9] dark:bg-[#1C222D] text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 rounded-full focus:outline-none cursor-pointer"
            >
              <option value="All">All categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {notice && (
            <div
              className={`px-4 py-2.5 rounded-2xl text-xs font-medium border ${
                notice.type === "error"
                  ? "bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900 text-[#D9232D]"
                  : "bg-amber-50 border-amber-200 text-amber-900"
              }`}
            >
              {notice.text}
            </div>
          )}

          {/* Soft Horizontal Card Rows (matching reference schedule list vibe) */}
          <div className="space-y-2.5 max-h-[540px] overflow-y-auto custom-scrollbar pr-1">
            {loading ? (
              <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                Loading inventory...
              </div>
            ) : items.length === 0 ? (
              <div className="rounded-2xl bg-[#F4F6F9] dark:bg-[#1C222D] p-10 text-center">
                <div className="text-sm font-semibold text-[#12161F] dark:text-white">
                  No parts listed yet
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Click &ldquo;Add part&rdquo; to create your first inventory entry.
                </p>
              </div>
            ) : (
              items.map((item, idx) => {
                const isHighlight = idx === 0 && item.availability_type === "Emergency Borrow";
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center gap-3 transition-all ${
                      isHighlight
                        ? "bg-[#D9232D] text-white shadow-sm"
                        : "bg-[#F4F6F9]/85 dark:bg-[#1C222D]/80 hover:bg-[#EDF0F5] dark:hover:bg-[#242B38] text-[#12161F] dark:text-white"
                    }`}
                  >
                    {/* Qty Column */}
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-12 shrink-0 text-left">
                        <div className="text-sm font-semibold tabular-nums leading-tight">
                          {item.quantity} pcs
                        </div>
                        <div
                          className={`text-[11px] leading-tight mt-0.5 ${
                            isHighlight
                              ? "text-white/80"
                              : "text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          {item.category}
                        </div>
                      </div>

                      {/* Vertical Accent Bar */}
                      <div
                        className={`w-1 h-9 rounded-full shrink-0 ${
                          isHighlight
                            ? "bg-white/85"
                            : item.availability_type === "Emergency Borrow"
                              ? "bg-[#D9232D]"
                              : "bg-emerald-500"
                        }`}
                      />

                      {/* Title & Subtitle */}
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold truncate">
                          {item.normalized_name}
                        </div>
                        <div
                          className={`text-xs truncate mt-0.5 ${
                            isHighlight
                              ? "text-white/80"
                              : "text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          <span className="font-mono">{item.raw_name}</span> &bull;{" "}
                          {item.condition}
                        </div>
                      </div>
                    </div>

                    {/* Right Pills + Actions */}
                    <div className="flex items-center gap-2 shrink-0 sm:ml-auto">
                      <span
                        className={`px-3 py-1 rounded-full text-[11px] font-medium ${
                          isHighlight
                            ? "bg-white text-[#D9232D]"
                            : item.availability_type === "Emergency Borrow"
                              ? "bg-red-50 dark:bg-red-950/60 text-[#D9232D] dark:text-red-300 border border-red-200/70 dark:border-red-900/60"
                              : "bg-white dark:bg-[#12161F] text-emerald-700 dark:text-emerald-400 border border-slate-200/70 dark:border-slate-700"
                        }`}
                      >
                        {item.availability_type === "Emergency Borrow" ? "Borrow" : "Sell"}
                      </span>

                      <button
                        type="button"
                        onClick={() => openEditForm(item)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                          isHighlight
                            ? "bg-white/20 hover:bg-white/30 text-white"
                            : "bg-white dark:bg-[#12161F] hover:bg-[#12161F] hover:text-white text-[#12161F] dark:text-slate-200 border border-slate-200/80 dark:border-slate-700"
                        }`}
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        title="Delete item"
                        className={`inline-flex items-center justify-center w-8 h-8 rounded-full transition-colors cursor-pointer ${
                          isHighlight
                            ? "bg-white/20 hover:bg-white text-white hover:text-[#D9232D]"
                            : "bg-white dark:bg-[#12161F] hover:bg-[#D9232D] text-slate-500 hover:text-white border border-slate-200/80 dark:border-slate-700"
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        /* Photo AI Tab */
        <div className="space-y-4">
          <div className="bento-hero-surface border border-slate-200/70 dark:border-slate-700 rounded-2xl p-4">
            <div className="text-sm font-semibold text-[#12161F] dark:text-white">
              Extract stock from a register photo
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Upload a handwritten or printed store register to preview mock-cleaned
              entries and add them directly to your inventory.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0] || null;
                setPhotoFile(f);
                if (f) handleParsePhoto(f);
              }}
              className="flex-1 text-xs sm:text-sm text-slate-700 dark:text-slate-200 file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-[#12161F] file:text-white hover:file:bg-[#1C222D] border border-slate-200 dark:border-slate-700 rounded-full p-1.5 bg-[#F4F6F9] dark:bg-[#1C222D] cursor-pointer"
            />
            <button
              type="button"
              disabled={photoLoading}
              onClick={() => handleParsePhoto()}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer shrink-0 disabled:opacity-60"
            >
              <ScanLine className="w-3.5 h-3.5" />
              <span>Extract items</span>
            </button>
          </div>

          {photoLoading && (
            <div className="flex items-center justify-center gap-3 py-8 bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl">
              <div className="w-5 h-5 border-2 border-[#D9232D] border-t-transparent rounded-full animate-spin" />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Extracting spare entries...
              </span>
            </div>
          )}

          {photoNotice && (
            <div
              className={`px-4 py-2.5 rounded-2xl text-xs font-medium border ${
                photoNotice.type === "error"
                  ? "bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900 text-[#D9232D]"
                  : "bg-amber-50 border-amber-200 text-amber-900"
              }`}
            >
              {photoNotice.text}
            </div>
          )}

          {photoDrafts.length > 0 && (
            <div className="space-y-2.5">
              {photoDrafts.map((d, idx) => (
                <div
                  key={`${d.raw_name}-${idx}`}
                  className="rounded-2xl bg-[#F4F6F9] dark:bg-[#1C222D] px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#12161F] dark:text-white truncate">
                      {d.normalized_name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {d.raw_name} &bull; {d.quantity} pcs
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setPhotoDrafts((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="w-8 h-8 rounded-full bg-white dark:bg-[#12161F] hover:bg-[#D9232D] text-slate-500 hover:text-white flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={handlePublishPhotoDrafts}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-semibold bg-[#D9232D] hover:bg-[#B91C1C] text-white shadow-sm cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Add {photoDrafts.length} parts to inventory</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Inventory Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-[1060] bg-[#12161F]/50 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFormOpen(false);
          }}
        >
          <div className="bg-white dark:bg-[#12161F] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 max-w-md w-full overflow-hidden">
            <div className="px-6 py-5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#D9232D]">
                  Inventory record
                </div>
                <h3 className="text-lg font-semibold text-[#12161F] dark:text-white">
                  {editingItem ? "Update spare part" : "Add new spare part"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] text-slate-500 hover:text-[#12161F] dark:hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Store register label / short name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.raw_name}
                  onChange={(e) =>
                    setFormData((f) => ({ ...f, raw_name: e.target.value }))
                  }
                  placeholder="e.g., SKF 6205 ball brg"
                  className="w-full px-4 py-2.5 text-sm font-mono bg-[#F4F6F9] dark:bg-[#1C222D] text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-2xl focus:outline-none focus:bg-white dark:focus:bg-[#12161F] focus:border-[#D9232D]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Standardized part name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.normalized_name}
                  onChange={(e) =>
                    setFormData((f) => ({ ...f, normalized_name: e.target.value }))
                  }
                  placeholder="e.g., SKF 6205 Deep Groove Ball Bearing 25x52x15mm"
                  className="w-full px-4 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-2xl focus:outline-none focus:bg-white dark:focus:bg-[#12161F] focus:border-[#D9232D]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Category
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) =>
                      setFormData((f) => ({
                        ...f,
                        category: e.target.value as CategoryType,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-2xl focus:outline-none focus:border-[#D9232D]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={formData.quantity}
                    onChange={(e) =>
                      setFormData((f) => ({
                        ...f,
                        quantity: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                    className="w-full px-4 py-2.5 text-sm font-mono bg-[#F4F6F9] dark:bg-[#1C222D] text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-2xl focus:outline-none focus:bg-white dark:focus:bg-[#12161F] focus:border-[#D9232D]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Condition
                  </label>
                  <select
                    value={formData.condition}
                    onChange={(e) =>
                      setFormData((f) => ({
                        ...f,
                        condition: e.target.value as ConditionType,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-2xl focus:outline-none focus:border-[#D9232D]"
                  >
                    {CONDITIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Availability
                  </label>
                  <select
                    value={formData.availability_type}
                    onChange={(e) =>
                      setFormData((f) => ({
                        ...f,
                        availability_type: e.target.value as AvailabilityType,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-2xl focus:outline-none focus:border-[#D9232D]"
                  >
                    {AVAILABILITY_TYPES.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {formError && (
                <div className="text-xs font-medium text-[#D9232D] bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-2xl px-3.5 py-2">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2.5 rounded-full text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-[#F4F6F9] dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-semibold bg-[#D9232D] hover:bg-[#B91C1C] disabled:opacity-60 text-white shadow-sm cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {saving
                      ? "Saving..."
                      : editingItem
                        ? "Save changes"
                        : "Add part"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[1065] bg-[#12161F]/50 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteTarget(null);
          }}
        >
          <div className="bg-white dark:bg-[#12161F] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 max-w-sm w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-50 dark:bg-red-950/50 text-[#D9232D] flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#12161F] dark:text-white">
                  Delete inventory item?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  This removes <strong>{deleteTarget.normalized_name}</strong> (
                  <code className="font-mono">{deleteTarget.raw_name}</code>) from
                  your store inventory.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-full text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-[#F4F6F9] dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-full text-xs font-semibold bg-[#D9232D] hover:bg-[#B91C1C] disabled:opacity-60 text-white cursor-pointer"
              >
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
