import { useNavigate } from "react-router-dom";
import { SalesApp } from "../sales";

/**
 * Integrated Phase 13 Sales History & Invoice Management route wrapper (/sales).
 *
 * Keeps sample sales & overlay persistence (`aparts.sales.previewOverlay.v1`)
 * strictly isolated from Dexie v5 records. Role switching stays strictly
 * inside `sales-preview.html`.
 */
export default function SalesRoutePage() {
  const navigate = useNavigate();

  return (
    <div data-testid="sales-route-page" className="flex flex-col">
      <div className="mb-1 flex items-center justify-end text-xs text-fg-secondary print:hidden">
        <span>Sample data · This browser only</span>
      </div>
      <SalesApp
        role="owner"
        callbacks={{
          onViewCustomer: () => navigate("/customers"),
          onSalesReturn: () => navigate("/sales-returns"),
        }}
      />
    </div>
  );
}
