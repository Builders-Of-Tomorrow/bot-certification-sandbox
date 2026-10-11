import React from "react";
import { Coins } from "lucide-react";
import SalesEmptyState from "@/components/sales/SalesEmptyState";

// Reuse the existing Materials tab; keep commissions unchanged.
export { default as SalesMaterialsTab } from "@/components/sales/SalesMaterialsTab";

export function CommissionsTab() {
  return (
    <SalesEmptyState
      icon={Coins}
      title="Commissions coming soon"
      description="Commission tracking will appear here once it's configured. No commission records exist yet."
    />
  );
}