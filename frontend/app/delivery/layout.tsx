import type { ReactNode } from "react";
import PortalNavbarLayout from "@/components/PortalNavbarLayout";

export default function DeliveryLayout({ children }: { children: ReactNode }) {
  return <PortalNavbarLayout requiredRole="delivery">{children}</PortalNavbarLayout>;
}
