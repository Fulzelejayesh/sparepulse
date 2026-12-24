"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Inbox,
  Package,
  Upload,
} from "lucide-react";
import PortalShell from "@/components/PortalShell";
import { useAuth } from "@/components/AuthContext";
import { isLowStock } from "@/lib/inventoryValidation";
import {
  repoGetImportRecords,
  repoGetInventory,
  repoGetProcurementRequests,
  repoGetRepairRequests,
} from "@/lib/repository";
import {
  formatInr,
  type ImportRecord,
  type InventoryItem,
  type ProcurementRequest,
  type RepairRequest,
} from "@/lib/types";

export default function VendorOverviewPage() {
  const { user } = useAuth();
  const vendorNodeId = user?.vendor_node_id || 2;

  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [procurements, setProcurements] = useState<ProcurementRequest[]>([]);
  const [repairs, setRepairs] = useState<RepairRequest[]>([]);
  const [imports, setImports] = useState<ImportRecord[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      repoGetInventory({ node_id: vendorNodeId }),
      repoGetProcurementRequests({ vendor_node_id: vendorNodeId }),
      repoGetRepairRequests({ vendor_node_id: vendorNodeId }),
      repoGetImportRecords(vendorNodeId),
    ])
      .then(([inv, proc, rep, imp]) => {
        if (!active) return;
        setInventory(inv);
        setProcurements(proc);
        setRepairs(rep);
        setImports(imp);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [vendorNodeId]);

  const lowStock = inventory.filter((i) => isLowStock(i));
  const stockValue = inventory.reduce((s, i) => s + i.quantity * i.unit_price_inr, 0);
  const pendingCount =
    procurements.filter((p) => p.status === "Pending").length +
    repairs.filter((r) => r.status === "Pending").length;
  const orderValue = procurements.reduce((s, p) => s + p.total_price_inr, 0);

  const byCategory = inventory.reduce<Record<string, number>>((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + item.quantity;
    return acc;
  }, {});
  const maxCat = Math.max(1, ...Object.values(byCategory));

  return (
    <PortalShell
      requiredRole="vendor"
      title={user?.organization || "Vendor"}
      subtitle={`${inventory.length} items • ${lowStock.length} low stock • ${pendingCount} pending`}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-8 space-y-5">
          {/* Blended Overview + Analytics Hero */}
          <section className="bento-hero-surface rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-slate-500">Stock value</div>
              <div className="text-3xl font-semibold font-mono mt-0.5">{formatInr(stockValue)}</div>
              <div className="text-xs text-slate-500 mt-1">
                Order pipeline: {formatInr(orderValue)}
              </div>
            </div>
            <Link
              href="/vendor/requests"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white text-xs font-semibold shrink-0"
            >
              <Inbox className="w-3.5 h-3.5" />
              Repairs &amp; Requests ({pendingCount})
            </Link>
          </section>

          {/* 3 Compact KPIs */}
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
              <Package className="w-4 h-4 text-slate-400" />
              <div className="text-2xl sm:text-3xl font-semibold tabular-nums mt-2">{inventory.length}</div>
              <div className="text-xs text-slate-500">SKUs</div>
            </div>
            <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
              <AlertTriangle className="w-4 h-4 text-[#D9232D]" />
              <div className="text-2xl sm:text-3xl font-semibold tabular-nums text-[#D9232D] mt-2">{lowStock.length}</div>
              <div className="text-xs text-slate-500">Low stock</div>
            </div>
            <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
              <Inbox className="w-4 h-4 text-slate-400" />
              <div className="text-2xl sm:text-3xl font-semibold tabular-nums mt-2">{pendingCount}</div>
              <div className="text-xs text-slate-500">Pending</div>
            </div>
          </div>

          {/* Blended Category Analytics */}
          <section className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Stock by category</h2>
              <Link href="/vendor/inventory" className="text-xs font-semibold text-[#D9232D] inline-flex items-center gap-1">
                Edit stock <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="space-y-2.5">
              {Object.entries(byCategory).map(([cat, qty]) => (
                <div key={cat} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium">{cat}</span>
                    <span className="font-mono text-slate-500">{qty} pcs</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#D9232D]"
                      style={{ width: `${Math.min(100, (qty / maxCat) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN */}
        <div className="lg:col-span-4 space-y-5">
          <section className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
            <h2 className="text-base font-semibold">Low stock</h2>
            {lowStock.length === 0 ? (
              <div className="text-xs text-slate-500">All stocked up.</div>
            ) : (
              lowStock.slice(0, 4).map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium truncate">{item.normalized_name}</span>
                  <span className="px-2 py-0.5 rounded-full bg-red-50 text-[#D9232D] font-semibold shrink-0">
                    {item.quantity} left
                  </span>
                </div>
              ))
            )}
          </section>

          <section className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Recent imports</h2>
              <Link href="/vendor/import" className="text-xs font-semibold text-[#D9232D]">
                Import
              </Link>
            </div>
            {imports.length === 0 ? (
              <div className="text-xs text-slate-500">No imports yet.</div>
            ) : (
              imports.slice(0, 3).map((imp) => (
                <div key={imp.id} className="flex items-center gap-2.5 text-xs">
                  <Upload className="w-4 h-4 text-[#D9232D] shrink-0" />
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{imp.filename}</div>
                    <div className="text-slate-500">+{imp.imported_count} added</div>
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      </div>
    </PortalShell>
  );
}
