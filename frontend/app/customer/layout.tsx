import type { ReactNode } from "react";
import PortalNavbarLayout from "@/components/PortalNavbarLayout";

export default function CustomerLayout({ children }: { children: ReactNode }) {
  return <PortalNavbarLayout requiredRole="customer">{children}</PortalNavbarLayout>;
}
