"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import PortalShell from "@/components/PortalShell";
import { useAuth } from "@/components/AuthContext";

export default function EngineerSettingsPage() {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [org, setOrg] = useState(user?.organization || "");
  const [cluster, setCluster] = useState(user?.cluster || "Hingna MIDC");
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({ name: name.trim(), organization: org.trim(), cluster });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <PortalShell requiredRole="engineer" title="Settings" subtitle="Engineer profile and workspace preferences">
      <form
        onSubmit={handleSave}
        className="max-w-lg bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-4"
      >
        <div>
          <label className="text-xs font-semibold text-slate-500">Full Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full mt-1 px-4 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-500">Organization</label>
          <input
            value={org}
            onChange={(e) => setOrg(e.target.value)}
            className="w-full mt-1 px-4 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-500">Primary Industrial Cluster</label>
          <select
            value={cluster}
            onChange={(e) => setCluster(e.target.value)}
            className="w-full mt-1 px-4 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
          >
            <option value="Hingna MIDC">Hingna MIDC</option>
            <option value="MIHAN">MIHAN</option>
            <option value="Butibori MIDC">Butibori MIDC</option>
          </select>
        </div>
        {saved && (
          <div className="text-xs text-emerald-700 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            Profile saved.
          </div>
        )}
        <button
          type="submit"
          className="px-5 py-2.5 rounded-full bg-[#D9232D] text-white text-xs font-semibold cursor-pointer"
        >
          Save preferences
        </button>
      </form>
    </PortalShell>
  );
}
