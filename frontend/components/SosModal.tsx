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
      setError(err instanceof Error ? err.message : "Failed to send SOS broadcast");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1070] bg-[#12161F]/65 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#12161F] rounded-lg shadow-2xl border border-slate-200 dark:border-slate-700 max-w-md w-full overflow-hidden">
        <div className="px-5 py-4 bg-[#12161F] dark:bg-[#0B0E14] text-white flex items-center justify-between border-b-2 border-[#D9232D]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-[#D9232D] flex items-center justify-center text-white">
              <Radio className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-red-400">
                Live Breakdown Alert
              </span>
              <h3 className="font-display text-base font-extrabold uppercase text-white">
                Broadcast Urgent SOS
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          <div>
            <label
              htmlFor="sosPartInput"
              className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
            >
              Part Needed *
            </label>
            <input
              id="sosPartInput"
              type="text"
              required
              autoFocus
              value={partQuery}
              onChange={(e) => setPartQuery(e.target.value)}
              placeholder="e.g., 24V Solenoid Valve, SKF 6205 Bearing"
              className="w-full px-3.5 py-2.5 text-sm font-medium bg-white dark:bg-[#1C222D] text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-[#D9232D]"
            />
          </div>

          <div>
            <label
              htmlFor="sosFactoryInput"
              className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
            >
              Your Factory Name *
            </label>
            <input
              id="sosFactoryInput"
              type="text"
              required
              value={factoryName}
              onChange={(e) => setFactoryName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-medium bg-white dark:bg-[#1C222D] text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-[#D9232D]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="sosClusterSelect"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
              >
                Cluster
              </label>
              <select
                id="sosClusterSelect"
                value={cluster}
                onChange={(e) => setCluster(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-medium bg-[#F4F6F9] dark:bg-[#1C222D] text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-[#D9232D]"
              >
                <option value="Hingna MIDC">Hingna MIDC</option>
                <option value="MIHAN">MIHAN</option>
                <option value="Butibori MIDC">Butibori MIDC</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="sosUrgencySelect"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
              >
                Urgency
              </label>
              <select
                id="sosUrgencySelect"
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as UrgencyType)}
                className="w-full px-3 py-2.5 text-sm font-medium bg-[#F4F6F9] dark:bg-[#1C222D] text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-[#D9232D]"
              >
                <option value="Line Stopped - Critical">Line Stopped - Critical</option>
                <option value="High">High</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="sosDealTypeSelect"
              className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
            >
              Deal Type
            </label>
            <select
              id="sosDealTypeSelect"
              value={dealType}
              onChange={(e) => setDealType(e.target.value as DealType)}
              className="w-full px-3 py-2.5 text-sm font-medium bg-[#F4F6F9] dark:bg-[#1C222D] text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-[#D9232D]"
            >
              <option value="Emergency Borrow">
                Emergency Borrow (Return within 48 hrs)
              </option>
              <option value="Urgent Purchase">Urgent Purchase</option>
            </select>
          </div>

          {error && (
            <div className="text-xs font-medium text-[#D9232D] bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-md px-3 py-2">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-md text-xs font-display font-bold uppercase tracking-wider bg-[#D9232D] hover:bg-[#B91C1C] disabled:opacity-60 text-white shadow-xs transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? "Sending..." : "Send SOS Broadcast"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
