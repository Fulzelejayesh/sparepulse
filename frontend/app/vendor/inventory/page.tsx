"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import PortalShell from "@/components/PortalShell";
import VendorInventoryCrud from "@/components/VendorInventoryCrud";
import { useAuth } from "@/components/AuthContext";

export default function VendorInventoryPage() {
  const { user } = useAuth();
  const [toast, setToast] = useState("");
  const vendorNodeId = user?.vendor_node_id || 2;

  return (
    <PortalShell
      requiredRole="vendor"
      title="Inventory"
      subtitle="Add, edit, and delete spare-part listings with full specification support"
    >
      {toast && (
        <div className="mb-4 px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {toast}
        </div>
      )}
      <VendorInventoryCrud
        vendorNodeId={vendorNodeId}
        vendorNodeLabel={`${user?.organization || "Vendor Store"} • ${user?.cluster || ""}`}
        onInventoryChanged={async () => {}}
        onToast={(msg) => {
          setToast(msg);
          setTimeout(() => setToast(""), 3500);
        }}
      />
    </PortalShell>
  );
}
