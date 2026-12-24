"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import PortalShell from "@/components/PortalShell";
import { useAuth } from "@/components/AuthContext";
import { repoUpdateNode } from "@/lib/repository";

export default function VendorSettingsPage() {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [org, setOrg] = useState(user?.organization || "");
  const [offersParts, setOffersParts] = useState(true);
  const [offersRepair, setOffersRepair] = useState(true);
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({ name: name.trim(), organization: org.trim() });
    if (user?.vendor_node_id) {
      const capabilities: ("parts" | "repair")[] = [];
      if (offersParts) capabilities.push("parts");
      if (offersRepair) capabilities.push("repair");
      repoUpdateNode(user.vendor_node_id, {
        name: org.trim(),
        capabilities: capabilities.length ? capabilities : ["parts"],
      });
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <PortalShell requiredRole="vendor" title="Settings" subtitle="Store profile and service capabilities">
      <form
        onSubmit={handleSave}
        className="max-w-lg bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-4"
      >
        <div>
          <label className="text-xs font-semibold text-slate-500">Manager Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full mt-1 px-4 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-500">Store Name</label>
          <input
            value={org}
            onChange={(e) => setOrg(e.target.value)}
            className="w-full mt-1 px-4 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] rounded-2xl border border-slate-200 dark:border-slate-700"
          />
        </div>
        <div className="space-y-2 pt-1">
          <div className="text-xs font-semibold text-slate-500">Capabilities offered</div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={offersParts} onChange={(e) => setOffersParts(e.target.checked)} />
            Spare Parts Supply
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={offersRepair} onChange={(e) => setOffersRepair(e.target.checked)} />
            Repair &amp; Overhaul Services
          </label>
        </div>
        {saved && (
          <div className="text-xs text-emerald-700 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            Settings saved.
          </div>
        )}
        <button
          type="submit"
          className="px-5 py-2.5 rounded-full bg-[#D9232D] text-white text-xs font-semibold cursor-pointer"
        >
          Save settings
        </button>
      </form>
    </PortalShell>
  );
}
