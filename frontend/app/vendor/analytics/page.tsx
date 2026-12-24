"use client";

import { useEffect, useState } from "react";
import PortalShell from "@/components/PortalShell";
import { useAuth } from "@/components/AuthContext";
import { isLowStock } from "@/lib/inventoryValidation";
import {
  repoGetImportRecords,
  repoGetInventory,
  repoGetProcurementRequests,
} from "@/lib/repository";
import { formatInr, type ImportRecord, type InventoryItem, type ProcurementRequest } from "@/lib/types";

export default function VendorAnalyticsPage() {
  const { user } = useAuth();
  const vendorNodeId = user?.vendor_node_id || 2;
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [orders, setOrders] = useState<ProcurementRequest[]>([]);
  const [imports, setImports] = useState<ImportRecord[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      repoGetInventory({ node_id: vendorNodeId }),
      repoGetProcurementRequests({ vendor_node_id: vendorNodeId }),
      repoGetImportRecords(vendorNodeId),
    ])
      .then(([inv, ord, imp]) => {
        if (!active) return;
        setInventory(inv);
        setOrders(ord);
        setImports(imp);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [vendorNodeId]);

  const inventoryValue = inventory.reduce((sum, i) => sum + i.quantity * i.unit_price_inr, 0);
  const lowStockCount = inventory.filter((i) => isLowStock(i)).length;
  const orderValue = orders.reduce((sum, o) => sum + o.total_price_inr, 0);

  const byCategory = inventory.reduce<Record<string, number>>((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + item.quantity;
    return acc;
  }, {});

  return (
    <PortalShell
      requiredRole="vendor"
      title="Analytics"
      subtitle="Concise inventory value, category stock distribution, and import history"
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5">
            <div className="text-xs text-slate-500">Inventory Stock Value</div>
            <div className="text-2xl font-semibold font-mono mt-1">{formatInr(inventoryValue)}</div>
          </div>
          <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5">
            <div className="text-xs text-slate-500">Low-Stock SKUs</div>
            <div className="text-2xl font-semibold text-[#D9232D] mt-1">{lowStockCount}</div>
          </div>
          <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5">
            <div className="text-xs text-slate-500">Procurement Request Value</div>
            <div className="text-2xl font-semibold font-mono mt-1">{formatInr(orderValue)}</div>
          </div>
        </div>

        <section className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-3">
          <h2 className="text-base font-semibold">Units by category</h2>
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
                    style={{ width: `${Math.min(100, (qty / Math.max(1, Math.max(...Object.values(byCategory)))) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-3">
          <h2 className="text-base font-semibold">Import history ({imports.length})</h2>
          {imports.map((imp) => (
            <div key={imp.id} className="rounded-2xl bg-[#F4F6F9] dark:bg-[#1C222D] px-4 py-3 text-xs flex items-center justify-between">
              <div>
                <div className="font-semibold">{imp.filename}</div>
                <div className="text-slate-500">
                  {imp.source_type.toUpperCase()} {imp.is_mock_extraction ? "(Mock adapter)" : "(SheetJS)"}
                </div>
              </div>
              <span className="font-mono">
                +{imp.imported_count} / {imp.skipped_count} skip / {imp.failed_count} fail
              </span>
            </div>
          ))}
        </section>
      </div>
    </PortalShell>
  );
}
