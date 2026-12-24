"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Trash2,
  Upload,
} from "lucide-react";
import PortalShell from "@/components/PortalShell";
import { useAuth } from "@/components/AuthContext";
import {
  downloadSampleInventoryTemplate,
  mockExtractDocumentFile,
  parseSpreadsheetFile,
  revalidateImportDraft,
} from "@/lib/inventoryImport";
import {
  repoAddImportRecord,
  repoCreateInventoryItem,
  repoGetInventory,
} from "@/lib/repository";
import {
  CATEGORIES,
  type CategoryType,
  type ImportRowDraft,
  type ImportSourceType,
  type InventoryItem,
} from "@/lib/types";

export default function VendorSmartImportPage() {
  const { user } = useAuth();
  const vendorNodeId = user?.vendor_node_id || 2;

  const [existing, setExisting] = useState<InventoryItem[]>([]);
  const [rows, setRows] = useState<ImportRowDraft[]>([]);
  const [filename, setFilename] = useState("");
  const [sourceType, setSourceType] = useState<ImportSourceType>("xlsx");
  const [isMock, setIsMock] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<{
    imported: number;
    skipped: number;
    failed: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    repoGetInventory({ node_id: vendorNodeId })
      .then((list) => {
        if (active) setExisting(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [vendorNodeId]);

  const handleFile = async (file: File) => {
    setError("");
    setNotice("");
    setSummary(null);
    setLoading(true);
    setFilename(file.name);

    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith(".xlsx") || lower.endsWith(".xls") || lower.endsWith(".csv")) {
        const res = await parseSpreadsheetFile(file, existing, vendorNodeId);
        setRows(res.rows);
        setSourceType(res.sourceType);
        setIsMock(false);
        setNotice(`Parsed ${res.rows.length} rows using SheetJS (${res.sourceType.toUpperCase()}). Review warnings before importing.`);
      } else if (lower.endsWith(".pdf") || file.type.startsWith("image/")) {
        const res = await mockExtractDocumentFile(file, existing, vendorNodeId);
        setRows(res.rows);
        setSourceType(res.sourceType);
        setIsMock(true);
        setNotice(res.notice);
      } else {
        throw new Error("Unsupported file type. Upload .xlsx, .csv, .pdf, or an image.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to parse file.");
    } finally {
      setLoading(false);
    }
  };

  const updateRow = (rowId: string, patch: Partial<ImportRowDraft>) => {
    setRows((prev) =>
      prev.map((r) =>
        r.row_id === rowId
          ? revalidateImportDraft({ ...r, ...patch }, existing, vendorNodeId)
          : r
      )
    );
  };

  const handleImport = async () => {
    let imported = 0;
    let skipped = 0;
    let failed = 0;

    setLoading(true);
    setError("");
    try {
      for (const r of rows) {
        if (!r.selected) {
          skipped += 1;
          continue;
        }
        const hasBlockingIssue =
          !r.normalized_name.trim() ||
          !r.category ||
          Number.isNaN(Number(r.quantity)) ||
          Number(r.quantity) < 1;

        if (hasBlockingIssue) {
          failed += 1;
          continue;
        }

        await repoCreateInventoryItem({
          node_id: vendorNodeId,
          raw_name: r.raw_name || r.normalized_name,
          normalized_name: r.normalized_name.trim(),
          model_number: r.model_number.trim(),
          manufacturer: r.manufacturer.trim(),
          category: r.category as CategoryType,
          description: r.description.trim(),
          quantity: Number(r.quantity),
          unit_price_inr: r.unit_price_inr !== "" ? Number(r.unit_price_inr) : 0,
          lead_time_hours: r.lead_time_hours !== "" ? Number(r.lead_time_hours) : 1,
          condition: r.condition,
          availability_type: r.availability_type,
          specs: r.specs,
        });
        imported += 1;
      }

      await repoAddImportRecord({
        vendor_node_id: vendorNodeId,
        filename: filename || "import",
        source_type: sourceType,
        is_mock_extraction: isMock,
        total_rows: rows.length,
        imported_count: imported,
        skipped_count: skipped,
        failed_count: failed,
      });

      setSummary({ imported, skipped, failed });
      const refreshed = await repoGetInventory({ node_id: vendorNodeId });
      setExisting(refreshed);
      setRows([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <PortalShell
      requiredRole="vendor"
      title="Smart Inventory Import"
      subtitle="Bulk import .xlsx / .csv files with SheetJS, or preview PDF/image extraction (mock adapter)"
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => downloadSampleInventoryTemplate("xlsx")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white dark:bg-[#12161F] border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#D9232D]" />
            XLSX template
          </button>
          <button
            type="button"
            onClick={() => downloadSampleInventoryTemplate("csv")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white dark:bg-[#12161F] border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Upload Area */}
        <section className="bg-white dark:bg-[#12161F] rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950/50 text-[#D9232D] flex items-center justify-center mx-auto">
            <Upload className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-semibold">Upload inventory file</h2>
            <p className="text-xs text-slate-500 mt-1">
              Supports <strong>.xlsx</strong>, <strong>.csv</strong> (real SheetJS parsing), plus <strong>.pdf</strong> &amp; <strong>images</strong> (clearly labelled mock extraction adapter).
            </p>
          </div>
          <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#12161F] dark:bg-[#D9232D] text-white text-xs font-semibold cursor-pointer">
            <FileSpreadsheet className="w-4 h-4" />
            <span>Choose file</span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv,.pdf,image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
                e.target.value = "";
              }}
            />
          </label>
        </section>

        {loading && (
          <div className="text-sm text-slate-500 text-center py-4">Parsing file...</div>
        )}

        {error && (
          <div className="px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-[#D9232D] text-xs font-medium">
            {error}
          </div>
        )}

        {notice && (
          <div
            className={`px-4 py-3 rounded-2xl text-xs font-medium border flex items-start gap-2 ${
              isMock
                ? "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200"
                : "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200"
            }`}
          >
            {isMock ? <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /> : <FileText className="w-4 h-4 shrink-0 mt-0.5" />}
            <span>{notice}</span>
          </div>
        )}

        {summary && (
          <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-3xl p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="w-5 h-5" />
              <div className="text-sm font-semibold">
                Import complete: {summary.imported} imported &bull; {summary.skipped} skipped &bull; {summary.failed} failed
              </div>
            </div>
          </div>
        )}

        {/* Editable Preview Table */}
        {rows.length > 0 && (
          <section className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4 overflow-x-auto">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-semibold">
                Editable preview ({rows.length} rows)
              </h3>
              <button
                type="button"
                onClick={handleImport}
                className="px-5 py-2.5 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
              >
                Confirm &amp; import selected
              </button>
            </div>

            <table className="w-full text-xs text-left min-w-[820px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                  <th className="py-2 pr-2">Use</th>
                  <th className="py-2 px-2">Product Name</th>
                  <th className="py-2 px-2">Model</th>
                  <th className="py-2 px-2">Mfg</th>
                  <th className="py-2 px-2">Category</th>
                  <th className="py-2 px-2">Qty</th>
                  <th className="py-2 px-2">Price (₹)</th>
                  <th className="py-2 px-2">Validation</th>
                  <th className="py-2 pl-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((r) => (
                  <tr key={r.row_id}>
                    <td className="py-2.5 pr-2">
                      <input
                        type="checkbox"
                        checked={r.selected}
                        onChange={(e) => updateRow(r.row_id, { selected: e.target.checked })}
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <input
                        value={r.normalized_name}
                        onChange={(e) => updateRow(r.row_id, { normalized_name: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#F4F6F9] dark:bg-[#1C222D] border border-slate-200 dark:border-slate-700"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <input
                        value={r.model_number}
                        onChange={(e) => updateRow(r.row_id, { model_number: e.target.value })}
                        className="w-28 px-2 py-1.5 rounded-lg bg-[#F4F6F9] dark:bg-[#1C222D] border border-slate-200 dark:border-slate-700 font-mono"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <input
                        value={r.manufacturer}
                        onChange={(e) => updateRow(r.row_id, { manufacturer: e.target.value })}
                        className="w-24 px-2 py-1.5 rounded-lg bg-[#F4F6F9] dark:bg-[#1C222D] border border-slate-200 dark:border-slate-700"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <select
                        value={r.category}
                        onChange={(e) => updateRow(r.row_id, { category: e.target.value as CategoryType | "" })}
                        className="px-2 py-1.5 rounded-lg bg-[#F4F6F9] dark:bg-[#1C222D] border border-slate-200 dark:border-slate-700"
                      >
                        <option value="">Select</option>
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-2">
                      <input
                        type="number"
                        value={r.quantity}
                        onChange={(e) => updateRow(r.row_id, { quantity: e.target.value })}
                        className="w-16 px-2 py-1.5 rounded-lg bg-[#F4F6F9] dark:bg-[#1C222D] border border-slate-200 dark:border-slate-700 font-mono"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <input
                        type="number"
                        value={r.unit_price_inr}
                        onChange={(e) => updateRow(r.row_id, { unit_price_inr: e.target.value })}
                        className="w-20 px-2 py-1.5 rounded-lg bg-[#F4F6F9] dark:bg-[#1C222D] border border-slate-200 dark:border-slate-700 font-mono"
                      />
                    </td>
                    <td className="py-2.5 px-2 max-w-[200px]">
                      {r.issues.length === 0 ? (
                        <span className="text-emerald-600 font-semibold">Ready</span>
                      ) : (
                        <div className="space-y-0.5 text-[11px] text-[#D9232D]">
                          {r.issues.map((iss) => (
                            <div key={iss}>&bull; {iss}</div>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 pl-2">
                      <button
                        type="button"
                        onClick={() => setRows((prev) => prev.filter((x) => x.row_id !== r.row_id))}
                        className="text-slate-400 hover:text-[#D9232D] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </div>
    </PortalShell>
  );
}
