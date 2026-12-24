import type { ReactNode } from "react";
import PortalNavbarLayout from "@/components/PortalNavbarLayout";

export default function VendorLayout({ children }: { children: ReactNode }) {
  return <PortalNavbarLayout requiredRole="vendor">{children}</PortalNavbarLayout>;
}
