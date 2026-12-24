import type { ReactNode } from "react";
import PortalNavbarLayout from "@/components/PortalNavbarLayout";

export default function EngineerLayout({ children }: { children: ReactNode }) {
  return <PortalNavbarLayout requiredRole="engineer">{children}</PortalNavbarLayout>;
}
