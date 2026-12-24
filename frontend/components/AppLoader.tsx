"use client";

import { useEffect, useState } from "react";
import { Zap } from "lucide-react";

export default function AppLoader() {
  const [visible, setVisible] = useState(true);
  const [mounted, setMounted] = useState(true);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setVisible(false), 550);
    const removeTimer = setTimeout(() => setMounted(false), 900);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(removeTimer);
    };
  }, []);

  if (!mounted) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[2000] flex flex-col items-center justify-center gap-4 bg-[#F4F6F9] dark:bg-[#0B0E14] transition-opacity duration-300 ${
        visible ? "opacity-100" : "opacity-0 pointer-events-none"
      }`}
    >
      <div className="w-12 h-12 rounded-2xl bg-[#12161F] dark:bg-[#1C222D] flex items-center justify-center shadow-lg">
        <Zap className="w-6 h-6 text-[#D9232D]" />
      </div>
      <div className="w-28 h-[3px] rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
        <div className="loader-beam h-full w-2/5 rounded-full bg-[#D9232D]" />
      </div>
    </div>
  );
}
