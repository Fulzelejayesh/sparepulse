"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  ArrowLeft,
  Clock,
  Download,
  Plus,
  Printer,
  QrCode,
  Search,
  Wrench,
} from "lucide-react";
import PortalShell from "@/components/PortalShell";
import {
  repoAddMaintenanceRecord,
  repoGetMachineById,
  repoUpdateMachine,
} from "@/lib/repository";
import {
  formatInr,
  machineStatusBadgeClass,
  type Machine,
  type MachineStatus,
  type MaintenanceRecordType,
} from "@/lib/types";

export default function MachineDetailPage() {
  const params = useParams<{ id: string }>();
  const machineId = params?.id ? decodeURIComponent(params.id) : "";

  const [machine, setMachine] = useState<Machine | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [tab, setTab] = useState<"overview" | "config" | "components" | "maintenance" | "qr">(
    "overview"
  );

  // Add Maintenance form
  const [mntType, setMntType] = useState<MaintenanceRecordType>("Replacement");
  const [mntSummary, setMntSummary] = useState("");
  const [mntComponent, setMntComponent] = useState("");
  const [mntCost, setMntCost] = useState("");
  const [mntNotes, setMntNotes] = useState("");

  // Dynamic custom config field
  const [cfgLabel, setCfgLabel] = useState("");
  const [cfgValue, setCfgValue] = useState("");
  const [cfgUnit, setCfgUnit] = useState("");

  const [isLocalhost, setIsLocalhost] = useState(false);

  useEffect(() => {
    let active = true;
    setIsLocalhost(
      typeof window !== "undefined" &&
        (window.location.hostname === "localhost" ||
          window.location.hostname === "127.0.0.1")
    );
    repoGetMachineById(machineId)
      .then((m) => {
        if (!active) return;
        if (!m) {
          setNotFound(true);
          return;
        }
        setMachine(m);
        const base =
          process.env.NEXT_PUBLIC_SITE_URL ||
          (typeof window !== "undefined" ? window.location.origin : "");
        const qrPayload = `${base}/customer/machines/${m.id}`;
        QRCode.toDataURL(qrPayload, { width: 320, margin: 2, errorCorrectionLevel: "M" })
          .then((url) => {
            if (active) setQrDataUrl(url);
          })
          .catch(() => {});
      })
      .catch(() => {
        if (active) setNotFound(true);
      });
    return () => {
      active = false;
    };
  }, [machineId]);

  const handleStatusChange = async (status: MachineStatus) => {
    if (!machine) return;
    const updated = await repoUpdateMachine(machine.id, { status });
    setMachine(updated);
  };

  const handleAddMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!machine || !mntSummary.trim()) return;
    const updated = await repoAddMaintenanceRecord(machine.id, {
      type: mntType,
      date: new Date().toISOString().slice(0, 10),
      summary: mntSummary.trim(),
      component_name: mntComponent || undefined,
      cost_inr: mntCost ? Number(mntCost) : undefined,
      notes: mntNotes.trim() || undefined,
      status: mntType === "Scheduled" ? "Upcoming" : "Completed",
    });
    setMachine(updated);
    setMntSummary("");
    setMntComponent("");
    setMntCost("");
    setMntNotes("");
  };

  const handleAddCustomConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!machine || !cfgLabel.trim() || !cfgValue.trim()) return;
    const nextFields = [
      ...machine.configuration.custom_fields,
      {
        key: cfgLabel.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
        label: cfgLabel.trim(),
        value: cfgValue.trim(),
        unit: cfgUnit.trim() || undefined,
      },
    ];
    const updated = await repoUpdateMachine(machine.id, {
      configuration: { ...machine.configuration, custom_fields: nextFields },
    });
    setMachine(updated);
    setCfgLabel("");
    setCfgValue("");
    setCfgUnit("");
  };

  if (notFound) {
    return (
      <PortalShell requiredRole="customer" title="Machine not found">
        <div className="bg-white dark:bg-[#12161F] rounded-3xl p-10 text-center space-y-4">
          <div className="text-lg font-semibold">No machine found for ID &ldquo;{machineId}&rdquo;</div>
          <Link
            href="/customer/machines"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#12161F] text-white text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Machines
          </Link>
        </div>
      </PortalShell>
    );
  }

  if (!machine) {
    return <div className="text-sm text-slate-500 py-8">Loading machine...</div>;
  }

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "config", label: "Configuration" },
    { id: "components", label: `Components (${machine.components.length})` },
    { id: "maintenance", label: `History (${machine.maintenance_history.length})` },
    { id: "qr", label: "QR Code" },
  ] as const;

  const configEntries = [
    ["Voltage", machine.configuration.voltage],
    ["Power Rating", machine.configuration.power_rating],
    ["Current", machine.configuration.current],
    ["RPM", machine.configuration.rpm],
    ["Operating Temp", machine.configuration.operating_temperature],
    ["Capacity", machine.configuration.capacity],
    ...machine.configuration.custom_fields.map((f) => [
      f.label,
      `${f.value}${f.unit ? ` ${f.unit}` : ""}`,
    ]),
  ].filter(([, v]) => Boolean(v));

  return (
    <PortalShell
      requiredRole="customer"
      title={machine.name}
      subtitle={`${machine.id} â€¢ ${machine.manufacturer} ${machine.model_number}`}
      actions={
        <div className="flex items-center gap-2">
          <Link
            href="/customer/machines"
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-white dark:bg-[#12161F] border border-slate-200 dark:border-slate-700 text-xs font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Machines
          </Link>
          <select
            value={machine.status}
            onChange={(e) => handleStatusChange(e.target.value as MachineStatus)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${machineStatusBadgeClass(
              machine.status
            )}`}
          >
            <option value="Operational">Operational</option>
            <option value="Degraded">Degraded</option>
            <option value="Breakdown">Breakdown</option>
            <option value="Maintenance">Maintenance</option>
          </select>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Clean Pill Tabs (Documents removed) */}
        <div className="inline-flex flex-wrap gap-1 p-1.5 bg-white dark:bg-[#12161F] rounded-full border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_12px_rgba(18,22,31,0.04)]">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                tab === t.id
                  ? "bg-[#12161F] dark:bg-white text-white dark:text-[#12161F]"
                  : "text-slate-600 dark:text-slate-300 hover:text-[#12161F] dark:hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* OVERVIEW â€” Rich Bento Layout */}
        {tab === "overview" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-8 space-y-4">
              <section className="bento-hero-surface rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/85 dark:bg-[#1C222D] text-xs font-mono font-semibold">
                    {machine.id}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/85 dark:bg-[#1C222D] text-xs font-medium text-[#D9232D]">
                    <Clock className="w-3.5 h-3.5" />
                    Loss: {formatInr(machine.hourly_downtime_loss_inr)}/hr
                  </span>
                </div>
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight">{machine.category}</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                    {machine.location} &bull; {machine.cluster} &bull; Installed {machine.installation_date}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setTab("components")}
                    className="px-4 py-2 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
                  >
                    View components
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("config")}
                    className="px-4 py-2 rounded-full bg-white dark:bg-[#1C222D] border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Edit specs
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("qr")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white dark:bg-[#1C222D] border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    QR label
                  </button>
                </div>
              </section>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {[
                  ["Manufacturer", machine.manufacturer],
                  ["Model Number", machine.model_number],
                  ["Serial Number", machine.serial_number],
                  ["Last Maintenance", machine.last_maintenance_date],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="bg-white dark:bg-[#12161F] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4"
                  >
                    <div className="text-[11px] font-medium text-slate-500">{label}</div>
                    <div className="text-sm font-semibold font-mono mt-1">{val}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4">
                  <div className="text-2xl font-semibold tabular-nums">{machine.components.length}</div>
                  <div className="text-xs text-slate-500 mt-0.5">Parts</div>
                </div>
                <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4">
                  <div className="text-2xl font-semibold tabular-nums">{machine.maintenance_history.length}</div>
                  <div className="text-xs text-slate-500 mt-0.5">Logs</div>
                </div>
              </div>

              {qrDataUrl && (
                <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col items-center gap-3 text-center">
                  <div className="p-2.5 rounded-2xl bg-white border border-slate-200">
                    <img src={qrDataUrl} alt={`QR ${machine.id}`} className="w-32 h-32" />
                  </div>
                  <a
                    href={qrDataUrl}
                    download={`${machine.id}-qr.png`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#12161F] dark:bg-white text-white dark:text-[#12161F] text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download QR
                  </a>
                </div>
              )}
            </div>
          </div>
        )}

        {/* CONFIGURATION â€” Configs on Left, Add Custom Spec on Right */}
        {tab === "config" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-8 bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">Technical specs</h2>
                <span className="text-xs font-mono text-slate-400">
                  {configEntries.length} fields
                </span>
              </div>
              {configEntries.length === 0 ? (
                <div className="text-sm text-slate-500 py-6 text-center">
                  No specs added yet. Use the form on the right to add one.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {configEntries.map(([label, val]) => (
                    <div
                      key={label}
                      className="rounded-2xl bg-[#F4F6F9]/85 dark:bg-[#1C222D]/80 px-4 py-3.5"
                    >
                      <div className="text-[11px] text-slate-500">{label}</div>
                      <div className="text-sm font-semibold font-mono mt-0.5">{val}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={handleAddCustomConfig}
              className="lg:col-span-4 bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-3.5 lg:sticky lg:top-24"
            >
              <div>
                <h3 className="text-base font-semibold">Add custom spec</h3>
                <p className="text-xs text-slate-500 mt-0.5">Add pressure, flow, controller, etc.</p>
              </div>
              <input
                required
                placeholder="Name (e.g. Pressure)"
                value={cfgLabel}
                onChange={(e) => setCfgLabel(e.target.value)}
                className="w-full px-4 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#D9232D]"
              />
              <input
                required
                placeholder="Value (e.g. 210)"
                value={cfgValue}
                onChange={(e) => setCfgValue(e.target.value)}
                className="w-full px-4 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#D9232D]"
              />
              <input
                placeholder="Unit (optional, e.g. bar)"
                value={cfgUnit}
                onChange={(e) => setCfgUnit(e.target.value)}
                className="w-full px-4 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#D9232D]"
              />
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add spec
              </button>
            </form>
          </div>
        )}

        {/* COMPONENTS */}
        {tab === "components" && (
          <div className="space-y-3">
            {machine.components.length === 0 ? (
              <div className="bg-white dark:bg-[#12161F] rounded-3xl p-8 text-center text-sm text-slate-500">
                No components listed yet.
              </div>
            ) : (
              machine.components.map((comp) => {
                const searchParams = new URLSearchParams({
                  category: comp.category,
                  model: comp.model_number,
                  mfg: comp.manufacturer,
                  machineId: machine.id,
                  component: comp.name,
                  specs: JSON.stringify(comp.specs),
                });
                return (
                  <div
                    key={comp.id}
                    className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F4F6F9] dark:bg-[#1C222D]">
                          {comp.category}
                        </span>
                        <span className="font-mono text-xs text-slate-500">
                          {comp.manufacturer} {comp.model_number}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold">{comp.name}</h3>
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(comp.specs).map(([k, v]) => (
                          <span
                            key={k}
                            className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1C222D] text-slate-700 dark:text-slate-300"
                          >
                            {k}: {String(v)}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      <Link
                        href={`/customer/search?${searchParams.toString()}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white text-xs font-semibold"
                      >
                        <Search className="w-3.5 h-3.5" />
                        Find spares
                      </Link>
                      <Link
                        href={`/customer/repairs?category=${encodeURIComponent(
                          comp.category
                        )}&machineId=${machine.id}&component=${encodeURIComponent(comp.name)}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] text-xs font-semibold"
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        Repair vs replace
                      </Link>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* MAINTENANCE HISTORY */}
        {tab === "maintenance" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 space-y-3">
              {machine.maintenance_history.map((rec) => (
                <div
                  key={rec.id}
                  className="bg-white dark:bg-[#12161F] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#F4F6F9] dark:bg-[#1C222D]">
                      {rec.type} &bull; {rec.status}
                    </span>
                    <span className="text-xs font-mono text-slate-400">{rec.date}</span>
                  </div>
                  <div className="text-sm font-semibold">{rec.summary}</div>
                  {rec.component_name && (
                    <div className="text-xs text-slate-500">{rec.component_name}</div>
                  )}
                  {rec.cost_inr !== undefined && (
                    <div className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      {formatInr(rec.cost_inr)}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddMaintenance}
              className="lg:col-span-4 bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3 h-fit"
            >
              <h3 className="text-base font-semibold">Add log</h3>
              <select
                value={mntType}
                onChange={(e) => setMntType(e.target.value as MaintenanceRecordType)}
                className="w-full px-4 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
              >
                <option value="Replacement">Replacement</option>
                <option value="Repair">Repair</option>
                <option value="Preventive">Preventive</option>
                <option value="Breakdown">Breakdown</option>
                <option value="Scheduled">Scheduled</option>
              </select>
              <input
                required
                placeholder="What was done? *"
                value={mntSummary}
                onChange={(e) => setMntSummary(e.target.value)}
                className="w-full px-4 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
              />
              <input
                placeholder="Part name (optional)"
                value={mntComponent}
                onChange={(e) => setMntComponent(e.target.value)}
                className="w-full px-4 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
              />
              <input
                type="number"
                placeholder="Cost â‚¹ (optional)"
                value={mntCost}
                onChange={(e) => setMntCost(e.target.value)}
                className="w-full px-4 py-2 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-full bg-[#D9232D] text-white text-xs font-semibold cursor-pointer"
              >
                Save log
              </button>
            </form>
          </div>
        )}

        {/* QR CODE */}
        {tab === "qr" && (
          <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-8 max-w-sm mx-auto text-center space-y-5">
            <div>
              <h2 className="text-lg font-semibold">{machine.name}</h2>
              <div className="text-xs font-mono text-slate-500 mt-0.5">{machine.id}</div>
            </div>
            {qrDataUrl && (
              <div className="inline-block p-4 rounded-2xl bg-white border border-slate-200">
                <img src={qrDataUrl} alt={`QR ${machine.id}`} className="w-52 h-52" />
              </div>
            )}
            {isLocalhost && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 rounded-2xl px-3 py-2">
                Running on localhost â€” use the in-app scanner here. Phone camera opens this page once deployed or with <code className="font-mono">NEXT_PUBLIC_SITE_URL</code>.
              </p>
            )}
            <div className="flex items-center justify-center gap-2 print:hidden">
              {qrDataUrl && (
                <a
                  href={qrDataUrl}
                  download={`${machine.id}-qr.png`}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#D9232D] text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </a>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#12161F] text-white text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>
            </div>
          </div>
        )}
      </div>
    </PortalShell>
  );
}
