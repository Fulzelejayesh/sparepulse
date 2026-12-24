"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ArrowRight, Download, Plus, Search, X } from "lucide-react";
import PortalShell from "@/components/PortalShell";
import { repoCreateMachine, repoGetMachines } from "@/lib/repository";
import { machineStatusBadgeClass, type Machine, type MachineStatus } from "@/lib/types";

export default function MyMachinesPage() {
  const [machines, setMachines] = useState<Machine[]>([]);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    name: "",
    manufacturer: "",
    model_number: "",
    location: "",
    cluster: "Hingna MIDC",
    status: "Operational" as MachineStatus,
  });

  useEffect(() => {
    let active = true;
    repoGetMachines()
      .then((list) => {
        if (active) setMachines(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const base =
      process.env.NEXT_PUBLIC_SITE_URL ||
      (typeof window !== "undefined" ? window.location.origin : "");
    let cancelled = false;
    Promise.all(
      machines.map(async (m) => {
        const url = await QRCode.toDataURL(`${base}/engineer/machines/${m.id}`, {
          width: 320,
          margin: 2,
          errorCorrectionLevel: "M",
        });
        return [m.id, url] as const;
      })
    ).then((entries) => {
      if (!cancelled) setQrMap(Object.fromEntries(entries));
    });
    return () => {
      cancelled = true;
    };
  }, [machines]);

  const filtered = machines.filter((m) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      m.name.toLowerCase().includes(q) ||
      m.id.toLowerCase().includes(q) ||
      m.location.toLowerCase().includes(q)
    );
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    await repoCreateMachine({
      name: form.name.trim(),
      category: "Industrial Machine",
      manufacturer: form.manufacturer.trim() || "OEM",
      model_number: form.model_number.trim() || "STD",
      serial_number: `SN-${Date.now().toString().slice(-5)}`,
      installation_date: new Date().toISOString().slice(0, 10),
      location: form.location.trim() || "Bay A",
      cluster: form.cluster,
      status: form.status,
      last_maintenance_date: new Date().toISOString().slice(0, 10),
      hourly_downtime_loss_inr: 3500,
      configuration: { custom_fields: [] },
    });
    const refreshed = await repoGetMachines();
    setMachines(refreshed);
    setModalOpen(false);
    setForm({
      name: "",
      manufacturer: "",
      model_number: "",
      location: "",
      cluster: "Hingna MIDC",
      status: "Operational",
    });
  };

  return (
    <PortalShell
      requiredRole="engineer"
      title="Machines"
      subtitle="Scan or download QR labels"
      actions={
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add machine
        </button>
      }
    >
      <div className="space-y-5">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search machines..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-[#12161F] rounded-full border border-slate-200/80 dark:border-slate-800 focus:outline-none focus:border-[#D9232D]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((m) => (
            <div
              key={m.id}
              className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-500">
                    {m.id}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${machineStatusBadgeClass(
                      m.status
                    )}`}
                  >
                    {m.status}
                  </span>
                </div>
                <h2 className="text-base font-semibold truncate">{m.name}</h2>
                <p className="text-xs text-slate-500 truncate">
                  {m.location} &bull; {m.components.length} parts
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <Link
                    href={`/engineer/machines/${m.id}`}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#12161F] dark:bg-white text-white dark:text-[#12161F] text-xs font-semibold"
                  >
                    Open <ArrowRight className="w-3 h-3" />
                  </Link>
                  {qrMap[m.id] && (
                    <a
                      href={qrMap[m.id]}
                      download={`${m.id}-qr.png`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] text-xs font-medium hover:text-[#D9232D]"
                    >
                      <Download className="w-3 h-3" />
                      QR
                    </a>
                  )}
                </div>
              </div>

              {qrMap[m.id] && (
                <div className="shrink-0 p-2 rounded-2xl bg-white border border-slate-200 self-start sm:self-center">
                  <img
                    src={qrMap[m.id]}
                    alt={`QR ${m.id}`}
                    className="w-24 h-24 sm:w-20 sm:h-20 block"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#12161F]/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200 dark:border-slate-700 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Add machine</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <input
                required
                placeholder="Machine name *"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-4 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  placeholder="Brand"
                  value={form.manufacturer}
                  onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                  className="px-3.5 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
                />
                <input
                  placeholder="Model"
                  value={form.model_number}
                  onChange={(e) => setForm({ ...form, model_number: e.target.value })}
                  className="px-3.5 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  placeholder="Location"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  className="px-3.5 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
                />
                <select
                  value={form.cluster}
                  onChange={(e) => setForm({ ...form, cluster: e.target.value })}
                  className="px-3.5 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
                >
                  <option value="Hingna MIDC">Hingna MIDC</option>
                  <option value="MIHAN">MIHAN</option>
                  <option value="Butibori MIDC">Butibori MIDC</option>
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-full bg-[#D9232D] text-white text-xs font-semibold cursor-pointer"
              >
                Save machine
              </button>
            </form>
          </div>
        </div>
      )}
    </PortalShell>
  );
}
