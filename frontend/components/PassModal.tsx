"use client";

import { useState } from "react";
import { Copy, Navigation, Phone, ShieldCheck, X } from "lucide-react";
import type { SosRequestItem } from "@/lib/types";

interface PassModalProps {
  sos: SosRequestItem | null;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export default function PassModal({ sos, onClose, onToast }: PassModalProps) {
  const [copied, setCopied] = useState(false);

  if (!sos) return null;

  const supplier = sos.claimed_node;
  const mapsUrl = supplier
    ? `https://www.google.com/maps/dir/?api=1&destination=${supplier.lat},${supplier.lng}`
    : "https://www.google.com/maps";

  const handleCopy = async () => {
    const summary = [
      `*SparePulse Nagpur — Pickup Pass ${sos.pass_code}*`,
      `Part: ${sos.part_query}`,
      `Terms: ${
        sos.deal_type === "Emergency Borrow"
          ? "Emergency Borrow (Return within 48 hrs)"
          : "Urgent Purchase"
      }`,
      `Requester: ${sos.requester_name} (${sos.requester_cluster})`,
      `Supplier: ${supplier?.name || "Verified Supplier"} (${supplier?.cluster || ""})`,
      `Phone: ${supplier?.phone || ""}`,
      `Maps: ${mapsUrl}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(summary);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = summary;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    onToast("WhatsApp dispatch summary copied to clipboard");
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-[1080] bg-[#12161F]/70 dark:bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#12161F] rounded-lg shadow-2xl border border-slate-200 dark:border-slate-700 max-w-md w-full overflow-hidden">
        <div className="bg-emerald-600 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-white/15 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-emerald-100">
                Official Gate Authorization
              </div>
              <h3 className="font-display text-base font-extrabold uppercase tracking-wide text-white">
                PART LOCATED — PICKUP PASS READY
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-emerald-100 hover:text-white p-1 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-5 pb-4 text-center bg-white dark:bg-[#12161F]">
          <div className="text-[11px] font-mono font-bold uppercase tracking-widest text-slate-400">
            Gate &amp; Store Pass Code
          </div>
          <div className="text-4xl font-bold tracking-[0.14em] text-[#12161F] dark:text-white font-mono mt-1.5">
            {sos.pass_code || "SP-0000"}
          </div>
          <div className="text-xs font-mono text-slate-400 mt-1.5">
            Issued: {String(sos.created_at || "").replace("T", " ")}
          </div>
        </div>

        <div className="relative flex items-center px-4 bg-white dark:bg-[#12161F]">
          <div className="w-4 h-4 -ml-6 rounded-full bg-[#12161F]/70 dark:bg-black/80 border border-slate-200 dark:border-slate-700 shrink-0" />
          <div className="flex-1 border-t-2 border-dashed border-slate-300 dark:border-slate-700 mx-1" />
          <div className="w-4 h-4 -mr-6 rounded-full bg-[#12161F]/70 dark:bg-black/80 border border-slate-200 dark:border-slate-700 shrink-0" />
        </div>

        <div className="p-5 space-y-4 bg-white dark:bg-[#12161F]">
          <div className="grid grid-cols-2 gap-3 bg-[#F4F6F9] dark:bg-[#1C222D] border border-slate-200 dark:border-slate-700 rounded-md p-3.5 text-xs">
            <div>
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
                Part Needed
              </div>
              <div className="font-bold text-[#12161F] dark:text-white mt-0.5 leading-snug">
                {sos.part_query}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
                Deal Type
              </div>
              <div className="font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5 leading-snug">
                {sos.deal_type === "Emergency Borrow"
                  ? "Emergency Borrow — Return within 48 hrs"
                  : "Urgent Purchase"}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
                Confirmed Supplier
              </div>
              <div className="font-bold text-[#12161F] dark:text-white mt-0.5 leading-snug">
                {supplier?.name || "Verified Nagpur Supplier"}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
                Cluster
              </div>
              <div className="font-medium text-slate-700 dark:text-slate-300 mt-0.5 leading-snug">
                {supplier?.cluster || ""} &bull; {supplier?.node_type || ""}
              </div>
            </div>
            <div className="col-span-2 pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Requester: {sos.requester_name} ({sos.requester_cluster})
              </span>
              {supplier?.phone && (
                <a
                  href={`tel:${supplier.phone.replace(/\s+/g, "")}`}
                  className="inline-flex items-center gap-1 font-mono font-bold text-xs text-[#12161F] dark:text-white hover:text-emerald-700 dark:hover:text-emerald-400 shrink-0"
                >
                  <Phone className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  <span>{supplier.phone}</span>
                </a>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#12161F] dark:bg-[#1C222D] hover:bg-[#1C222D] dark:hover:bg-slate-700 border border-transparent dark:border-slate-700 text-white text-xs font-display font-bold uppercase tracking-wider shadow-xs transition-colors"
            >
              <Navigation className="w-4 h-4 text-[#D9232D]" />
              <span>Open in Google Maps</span>
            </a>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs transition-colors cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>
                  {copied ? "Copied WhatsApp Summary!" : "Copy WhatsApp Summary"}
                </span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
