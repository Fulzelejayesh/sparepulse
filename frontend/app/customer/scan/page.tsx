"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import PortalShell from "@/components/PortalShell";
import { repoGetMachineById } from "@/lib/repository";

function extractMachineId(decoded: string): string {
  const cleaned = decoded.trim();
  const idMatch = cleaned.match(/MCH-[A-Z0-9]+-\d+/i);
  if (idMatch) return idMatch[0].toUpperCase();

  try {
    const url = new URL(cleaned);
    const segments = url.pathname.split("/").filter(Boolean);
    const last = segments[segments.length - 1];
    if (last) return decodeURIComponent(last).toUpperCase();
  } catch {
    // not a full URL
  }

  const parts = cleaned.split("/").filter(Boolean);
  return decodeURIComponent(parts[parts.length - 1] || cleaned).toUpperCase();
}

export default function ScanMachinePage() {
  const router = useRouter();
  const [status, setStatus] = useState<string>("");
  const [error, setError] = useState<string>("");
  const handledRef = useRef(false);

  useEffect(() => {
    let active = true;
    let instance: { stop: () => Promise<void>; clear: () => void; isScanning?: boolean } | null =
      null;

    const navigateToMachine = async (decodedText: string) => {
      if (handledRef.current) return;
      const id = extractMachineId(decodedText);
      const found = await repoGetMachineById(id);

      if (!found) {
        setError(`No machine found for QR "${id}"`);
        return;
      }

      handledRef.current = true;
      setError("");
      setStatus(`Opening ${found.id}...`);

      const target = `/customer/machines/${encodeURIComponent(found.id)}`;
      if (instance) {
        instance
          .stop()
          .then(() => instance?.clear())
          .catch(() => {})
          .finally(() => {
            window.location.assign(target);
          });
      } else {
        window.location.assign(target);
      }
    };

    (async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (!active) return;

        const container = document.getElementById("qr-only-reader");
        if (!container) return;
        container.innerHTML = "";

        const qr = new Html5Qrcode("qr-only-reader");
        instance = qr;

        const config = {
          fps: 10,
          qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
            const size = Math.min(
              260,
              Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.72)
            );
            return { width: size, height: size };
          },
          aspectRatio: 1,
        };

        try {
          await qr.start({ facingMode: "environment" }, config, navigateToMachine, () => {});
        } catch {
          if (!active) return;
          await qr.start({ facingMode: "user" }, config, navigateToMachine, () => {});
        }
      } catch {
        if (active) setError("Allow camera access to scan a machine QR.");
      }
    })();

    return () => {
      active = false;
      const current = instance;
      instance = null;
      if (current) {
        current
          .stop()
          .then(() => current.clear())
          .catch(() => {});
      }
    };
  }, []);

  return (
    <PortalShell requiredRole="customer">
      <div className="w-full max-w-md mx-auto flex flex-col items-center justify-center gap-4 pt-2 sm:pt-6">
        <div className="relative w-full aspect-square rounded-3xl overflow-hidden bg-black shadow-xl">
          <div id="qr-only-reader" className="w-full h-full" />

          {/* Minimal scanning frame overlay */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
            <div className="relative w-[68%] h-[68%]">
              <span className="absolute top-0 left-0 w-7 h-7 border-t-[3px] border-l-[3px] border-white/90 rounded-tl-2xl" />
              <span className="absolute top-0 right-0 w-7 h-7 border-t-[3px] border-r-[3px] border-white/90 rounded-tr-2xl" />
              <span className="absolute bottom-0 left-0 w-7 h-7 border-b-[3px] border-l-[3px] border-white/90 rounded-bl-2xl" />
              <span className="absolute bottom-0 right-0 w-7 h-7 border-b-[3px] border-r-[3px] border-white/90 rounded-br-2xl" />
              <span className="qr-scan-beam absolute left-3 right-3 h-[2px] bg-[#D9232D] rounded-full shadow-[0_0_12px_rgba(217,35,45,0.85)]" />
            </div>
          </div>

          <button
            type="button"
            onClick={() => router.back()}
            aria-label="Close scanner"
            className="absolute top-3.5 right-3.5 z-20 w-10 h-10 rounded-full bg-black/65 text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {status && (
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 text-center">
            {status}
          </p>
        )}
        {error && (
          <p className="text-xs font-medium text-[#D9232D] text-center px-3">
            {error}
          </p>
        )}
      </div>
    </PortalShell>
  );
}
