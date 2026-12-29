import { useAuth } from "../auth/AuthContext";
import { CloudSales } from "../cloud-sales/CloudSales";
import { salesInvoices } from "../integration/records";
import { useMemo } from "react";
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
  const user = useAuth().session!.user;
  if (user.isDemo) return <DemoPage />;
  if (user.role !== "owner") return <p>Owner access required.</p>;
  return <CloudSales key={user.id} userId={user.id} />;
}
function DemoPage() {
  const navigate = useNavigate();
  const adapter = useMemo(() => {
    const invoices = salesInvoices();
    return invoices.length
      ? { loadPostedSales: () => ({ source: "phase12" as const, invoices }) }
      : undefined;
  }, []);

  return (
    <div data-testid="sales-route-page" className="flex flex-col">
      <div className="mb-1 flex items-center justify-end text-xs text-fg-secondary print:hidden">
        <span>
          {adapter ? "Posted bills" : "Sample data"} · This browser only
        </span>
      </div>
      <SalesApp
        adapter={adapter}
        role="owner"
        callbacks={{
          onViewCustomer: (id) =>
            navigate("/customers", {
              state: { customerAccountId: id === "walk-in" ? null : id },
            }),
          onSalesReturn: (invoice) =>
            navigate(
              "/sales-returns?invoice=" + encodeURIComponent(invoice.id),
            ),
        }}
      />
    </div>
  );
}
