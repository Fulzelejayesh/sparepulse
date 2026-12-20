"use client";

import { useState } from "react";
import { CheckCircle2, Phone, X } from "lucide-react";
import { availabilityBadgeClass, type SearchResultItem } from "@/lib/types";

interface ContactModalProps {
  item: SearchResultItem | null;
  onClose: () => void;
}

export default function ContactModal({ item, onClose }: ContactModalProps) {
  const [note, setNote] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-[1050] bg-[#12161F]/65 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#12161F] rounded-lg shadow-2xl border border-slate-200 dark:border-slate-700 max-w-md w-full overflow-hidden">
        <div className="bg-[#12161F] dark:bg-[#0B0E14] text-white px-5 py-4 flex items-center justify-between border-b-2 border-[#D9232D]">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#D9232D] font-bold">
              Direct Store Dispatch
            </span>
            <h3 className="font-display text-lg font-bold uppercase text-white mt-0.5">
              {item.node_name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="bg-[#F4F6F9] dark:bg-[#1C222D] border border-slate-200 dark:border-slate-700 rounded-md p-3.5 space-y-2">
            <div className="font-bold text-[#12161F] dark:text-white text-sm">
              {item.normalized_name}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Store label:{" "}
              <code className="font-mono bg-white dark:bg-[#12161F] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 px-1.5 py-0.5 rounded">
                {item.raw_name}
              </code>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-semibold pt-0.5">
              <span
                className={`px-2 py-0.5 rounded border ${availabilityBadgeClass(
                  item.availability_type
                )}`}
              >
                {item.availability_type} &bull; {item.quantity} pcs ({item.condition})
              </span>
              <span className="font-mono px-2 py-0.5 rounded bg-white dark:bg-[#12161F] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                {item.distance_km} km &bull; ~{item.pickup_eta_mins}m ETA
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 rounded-md px-4 py-3">
            <div>
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Direct Store Contact
              </div>
              <div className="text-base font-bold font-mono text-[#12161F] dark:text-white mt-0.5">
                {item.phone}
              </div>
            </div>
            <a
              href={`tel:${item.phone.replace(/\s+/g, "")}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Call Now</span>
            </a>
          </div>

          <div>
            <label
              htmlFor="modalNote"
              className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
            >
              Pickup Hold Note (Optional)
            </label>
            <input
              id="modalNote"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Line 2 down, sending runner in 10 mins"
              className="w-full px-3.5 py-2 text-sm bg-white dark:bg-[#1C222D] text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-[#12161F] dark:focus:border-slate-400"
            />
          </div>

          {confirmed && (
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 rounded-md px-3 py-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Hold request logged. Call the store number above to confirm pickup.
              </span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => setConfirmed(true)}
              className="px-4 py-2 rounded-md text-xs font-display font-bold uppercase tracking-wider bg-[#12161F] dark:bg-[#D9232D] hover:bg-[#1C222D] dark:hover:bg-[#B91C1C] text-white cursor-pointer"
            >
              Log Hold Request
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
