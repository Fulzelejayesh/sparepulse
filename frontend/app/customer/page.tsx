"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Cpu,
  Search,
  Wrench,
} from "lucide-react";
import PortalShell from "@/components/PortalShell";
import { useAuth } from "@/components/AuthContext";
import {
  repoGetInventory,
  repoGetMachines,
  repoGetProcurementRequests,
  repoGetRepairRequests,
} from "@/lib/repository";
import {
  formatInr,
  machineStatusBadgeClass,
  type InventoryItem,
  type Machine,
  type ProcurementRequest,
  type RepairRequest,
} from "@/lib/types";

export default function CustomerOverviewPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [machines, setMachines] = useState<Machine[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [procurements, setProcurements] = useState<ProcurementRequest[]>([]);
  const [repairs, setRepairs] = useState<RepairRequest[]>([]);
  const [searchQ, setSearchQ] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      repoGetMachines(),
      repoGetInventory(),
      repoGetProcurementRequests(),
      repoGetRepairRequests(),
    ])
      .then(([m, inv, proc, rep]) => {
        if (!active) return;
        setMachines(m);
        setInventory(inv);
        setProcurements(proc);
        setRepairs(rep);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const breakdown = machines.find((m) => m.status === "Breakdown");
  const breakdownCount = machines.filter((m) => m.status === "Breakdown").length;
  const operationalCount = machines.filter((m) => m.status === "Operational").length;
  const upcomingMaint = machines.flatMap((m) =>
    m.maintenance_history
      .filter((r) => r.status === "Upcoming")
      .map((r) => ({ ...r, machineName: m.name }))
  );

  const quickMatches = searchQ.trim()
    ? inventory
        .filter((i) => {
          const q = searchQ.toLowerCase();
          return (
            i.normalized_name.toLowerCase().includes(q) ||
            i.model_number.toLowerCase().includes(q) ||
            i.manufacturer.toLowerCase().includes(q) ||
            i.raw_name.toLowerCase().includes(q)
          );
        })
        .slice(0, 4)
    : [];

  return (
    <PortalShell
      requiredRole="customer"
      title={`Hi, ${user?.name?.split(" ")[0] || "Customer"}`}
      subtitle={`${machines.length} machines â€¢ ${breakdownCount} breakdown â€¢ ${procurements.length + repairs.length} open requests`}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-8 space-y-5">
          {/* Embedded Search Hero */}
          <section className="bento-hero-surface rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
                {breakdown ? `${breakdown.name} needs attention` : "Find a spare part"}
              </h2>
              {breakdown && (
                <Link
                  href={`/customer/machines/${breakdown.id}`}
                  className="px-3.5 py-1.5 rounded-full bg-[#D9232D] text-white text-xs font-semibold"
                >
                  Open {breakdown.id}
                </Link>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const q = searchQ.trim();
                router.push(q ? `/customer/search?q=${encodeURIComponent(q)}` : "/customer/search");
              }}
              className="flex items-center gap-2 bg-white dark:bg-[#12161F] border border-slate-200/80 dark:border-slate-700 rounded-full p-1.5 pl-4 shadow-xs"
            >
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search part, model, or brand (e.g. 6205, Omron, B52)..."
                className="w-full bg-transparent text-sm text-[#12161F] dark:text-white placeholder-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[#12161F] dark:bg-[#D9232D] text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                Compare
              </button>
            </form>

            {quickMatches.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {quickMatches.map((item) => (
                  <Link
                    key={item.id}
                    href={`/customer/search?category=${encodeURIComponent(item.category)}&model=${encodeURIComponent(item.model_number)}&mfg=${encodeURIComponent(item.manufacturer)}`}
                    className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-white/90 dark:bg-[#1C222D] text-xs hover:border-[#D9232D] border border-transparent"
                  >
                    <span className="font-semibold truncate">{item.normalized_name}</span>
                    <span className="font-mono text-slate-500 shrink-0">
                      {formatInr(item.unit_price_inr)} &bull; {item.quantity} pcs
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* 3 Compact KPIs */}
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
              <Cpu className="w-4 h-4 text-slate-400" />
              <div className="text-2xl sm:text-3xl font-semibold tabular-nums mt-2">{operationalCount}/{machines.length}</div>
              <div className="text-xs text-slate-500">Running</div>
            </div>
            <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
              <AlertTriangle className="w-4 h-4 text-[#D9232D]" />
              <div className="text-2xl sm:text-3xl font-semibold tabular-nums text-[#D9232D] mt-2">{breakdownCount}</div>
              <div className="text-xs text-slate-500">Breakdowns</div>
            </div>
            <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
              <ClipboardList className="w-4 h-4 text-slate-400" />
              <div className="text-2xl sm:text-3xl font-semibold tabular-nums mt-2">{procurements.length + repairs.length}</div>
              <div className="text-xs text-slate-500">Requests</div>
            </div>
          </div>

          {/* Machines List */}
          <section className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Machines</h2>
              <Link href="/customer/machines" className="text-xs font-semibold text-[#D9232D] inline-flex items-center gap-1">
                All &amp; QRs <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="space-y-2">
              {machines.map((m, idx) => {
                const isHighlight = idx === 0 && m.status === "Breakdown";
                return (
                  <Link
                    key={m.id}
                    href={`/customer/machines/${m.id}`}
                    className={`rounded-2xl px-4 py-3 flex items-center justify-between gap-3 ${
                      isHighlight
                        ? "bg-[#D9232D] text-white"
                        : "bg-[#F4F6F9]/85 dark:bg-[#1C222D]/80 hover:bg-[#EDF0F5]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{m.name}</div>
                      <div className={`text-xs truncate ${isHighlight ? "text-white/80" : "text-slate-500"}`}>
                        <span className="font-mono">{m.id}</span> &bull; {m.location}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                        isHighlight ? "bg-white text-[#D9232D]" : `border ${machineStatusBadgeClass(m.status)}`
                      }`}
                    >
                      {m.status}
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN */}
        <div className="lg:col-span-4 space-y-5">
          <section className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
            <h2 className="text-base font-semibold">Upcoming</h2>
            {upcomingMaint.length === 0 ? (
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                All clear.
              </div>
            ) : (
              upcomingMaint.slice(0, 3).map((u) => (
                <div key={u.id} className="flex items-start gap-2.5 text-xs">
                  <CalendarClock className="w-4 h-4 text-[#D9232D] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">{u.machineName}</div>
                    <div className="text-slate-500">{u.date}</div>
                  </div>
                </div>
              ))
            )}
          </section>

          <section className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Recent orders</h2>
              <Link href="/customer/requests" className="text-xs font-semibold text-[#D9232D]">
                View
              </Link>
            </div>
            {procurements.slice(0, 2).map((p) => (
              <div key={p.id} className="text-xs flex items-center justify-between gap-2">
                <span className="font-medium truncate">{p.part_name}</span>
                <span className="px-2 py-0.5 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] shrink-0">{p.status}</span>
              </div>
            ))}
            {repairs.slice(0, 2).map((r) => (
              <div key={r.id} className="text-xs flex items-center justify-between gap-2">
                <span className="font-medium truncate flex items-center gap-1">
                  <Wrench className="w-3 h-3 text-[#D9232D]" />
                  {r.component_name}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] shrink-0">{r.status}</span>
              </div>
            ))}
          </section>
        </div>
      </div>
    </PortalShell>
  );
}
