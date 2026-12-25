"use client";

import type { ReactNode } from "react";
import type { UserRole } from "@/lib/types";

interface PortalShellProps {
  requiredRole: UserRole;
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}

// Persistent navbar now lives in app/customer/layout.tsx & app/vendor/layout.tsx
// so the sliding active pill never unmounts or snaps during route transitions.
export default function PortalShell({
  title,
  subtitle,
  actions,
  children,
}: PortalShellProps) {
  return (
    <div className="space-y-6">
      {(title || subtitle || actions) && (
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight truncate">
                {title}
              </h1>
            )}
            {subtitle && (
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 truncate">
                {subtitle}
              </p>
            )}
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </div>
      )}

      {children}
    </div>
  );
}
