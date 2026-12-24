"use client";

import { useState, useEffect } from "react";
import { Radio, Send, X } from "lucide-react";
import { createSosRequest } from "@/lib/api";
import type { DealType, SosRequestItem, UrgencyType } from "@/lib/types";

interface SosModalProps {
  open: boolean;
  initialQuery: string;
  initialCluster: string;
  onClose: () => void;
  onCreated: (sos: SosRequestItem) => void;
}

export default function SosModal({
  open,
  initialQuery,
  initialCluster,
  onClose,
  onCreated,
}: SosModalProps) {
  const [partQuery, setPartQuery] = useState(initialQuery);
  const [factoryName, setFactoryName] = useState("Shree Ganesh Auto Works");
  const [cluster, setCluster] = useState(initialCluster);
  const [urgency, setUrgency] = useState<UrgencyType>("Line Stopped - Critical");
  const [dealType, setDealType] = useState<DealType>("Emergency Borrow");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setPartQuery(initialQuery);
      setCluster(initialCluster);
      setError("");
    }
  }, [open, initialQuery, initialCluster]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const data = await createSosRequest({
        part_query: partQuery.trim(),
        requester_name: factoryName.trim(),
        requester_cluster: cluster,
        urgency,
        deal_type: dealType,
      });
      onCreated(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send SOS.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1070] bg-[#12161F]/50 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#12161F] rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-700 max-w-md w-full overflow-hidden">
        <div className="px-6 py-5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-red-50 dark:bg-red-950/50 text-[#D9232D] flex items-center justify-center">
              <Radio className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#12161F] dark:text-white">
                Send SOS
              </h3>
              <p className="text-xs text-slate-500">Alert nearby Nagpur suppliers</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] text-slate-500 hover:text-[#12161F] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-3.5">
          <input
            type="text"
            required
            autoFocus
            value={partQuery}
            onChange={(e) => setPartQuery(e.target.value)}
            placeholder="Part needed (e.g. SKF 6205 Bearing) *"
            className="w-full px-4 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] text-[#12161F] dark:text-white border border-slate-200 dark:border-slate-700 rounded-2xl focus:outline-none focus:border-[#D9232D]"
          />

          <input
            type="text"
            required
            value={factoryName}
            onChange={(e) => setFactoryName(e.target.value)}
            placeholder="Your factory name *"
            className="w-full px-4 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] text-[#12161F] dark:text-white border border-slate-200 dark:border-slate-700 rounded-2xl focus:outline-none focus:border-[#D9232D]"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={cluster}
              onChange={(e) => setCluster(e.target.value)}
              className="px-3.5 py-2.5 text-xs font-medium bg-[#F4F6F9] dark:bg-[#1C222D] border border-slate-200 dark:border-slate-700 rounded-2xl"
            >
              <option value="Hingna MIDC">Hingna MIDC</option>
              <option value="MIHAN">MIHAN</option>
              <option value="Butibori MIDC">Butibori MIDC</option>
            </select>
            <select
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as UrgencyType)}
              className="px-3.5 py-2.5 text-xs font-medium bg-[#F4F6F9] dark:bg-[#1C222D] border border-slate-200 dark:border-slate-700 rounded-2xl"
            >
              <option value="Line Stopped - Critical">Critical</option>
              <option value="High">High</option>
            </select>
          </div>

          <select
            value={dealType}
            onChange={(e) => setDealType(e.target.value as DealType)}
            className="w-full px-3.5 py-2.5 text-xs font-medium bg-[#F4F6F9] dark:bg-[#1C222D] border border-slate-200 dark:border-slate-700 rounded-2xl"
          >
            <option value="Emergency Borrow">Emergency Borrow (48h return)</option>
            <option value="Urgent Purchase">Urgent Purchase</option>
          </select>

          {error && (
            <div className="text-xs text-[#D9232D] bg-red-50 rounded-2xl px-3.5 py-2">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-xs font-medium text-slate-500 hover:bg-[#F4F6F9] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? "Sending..." : "Send SOS"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
