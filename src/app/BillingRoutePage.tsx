import { useAuth } from "../auth/AuthContext";
import { CloudSales } from "../cloud-sales/CloudSales";
import { useProductCatalog } from "../data";
import { useNavigate } from "react-router-dom";
import "../billing/invoicePrint.css";
import { BillingPage } from "../billing";
import { hasInternalHistory } from "./routes";

/**
 * Integrated Phase 12 Billing & POS route wrapper (/billing).
 *
 * Uses isolated browser storage (`aparts.billing.*.v1`) and INV-DEMO invoices;
 * never modifies Dexie v5 records. Role switching stays strictly inside
 * `billing-preview.html`.
 */
export default function BillingRoutePage() {
  const user = useAuth().session!.user;
  if (user.isDemo) return <DemoPage />;
  if (user.role !== "owner") return <p>Owner access required.</p>;
  return <CloudSales key={user.id} userId={user.id} />;
}
function DemoPage() {
  const { products } = useProductCatalog();
  const navigate = useNavigate();

  function handleBack() {
    if (hasInternalHistory()) {
      navigate(-1);
      return;
    }
    navigate("/", { replace: true });
  }

  return (
    <div data-testid="billing-route-page" className="flex flex-col">
      <div className="no-print mb-1 flex items-center justify-end px-4 text-xs text-fg-secondary md:px-6">
        <span>Sample data · This browser only</span>
      </div>
      <BillingPage
        integrated
        products={products}
        role="owner"
        stickyBottomOffsetClass="bottom-[calc(69px+env(safe-area-inset-bottom))] lg:bottom-0"
        onBack={handleBack}
        onOpenProductDetails={(sku) =>
          navigate(`/inventory/${encodeURIComponent(sku)}`)
        }
      />
    </div>
  );
}
