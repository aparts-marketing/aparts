import { useAuth } from "../auth/AuthContext";
import { CloudSales } from "../cloud-sales/CloudSales";
import { useSearchParams } from "react-router-dom";
import { returnInvoices } from "../integration/records";
import { useProductCatalog } from "../data";
import { useNavigate } from "react-router-dom";
import { SalesReturnsPage } from "../sales-returns/SalesReturnsPage";
import "../sales-returns/returnReceiptPrint.css";
import { hasInternalHistory } from "./routes";

export default function SalesReturnsRoutePage() {
  const user = useAuth().session!.user;
  if (user.isDemo) return <DemoPage />;
  if (user.role !== "owner") return <p>Owner access required.</p>;
  return <CloudSales key={user.id} userId={user.id} />;
}
function DemoPage() {
  const navigate = useNavigate();
  const { products } = useProductCatalog();
  const [params] = useSearchParams();
  const invoices = returnInvoices(products);
  return (
    <div className="max-lg:[--returns-bottom:calc(69px+env(safe-area-inset-bottom))]">
      <p className="text-xs text-fg-secondary print:hidden">
        Browser demo · No real money is transferred
      </p>
      <SalesReturnsPage
        catalogProducts={products}
        invoices={invoices.length ? invoices : undefined}
        existingReturns={invoices.length ? [] : undefined}
        preselectedInvoiceId={params.get("invoice") ?? undefined}
        role="owner"
        onBack={() =>
          hasInternalHistory()
            ? navigate(-1)
            : navigate("/more", { replace: true })
        }
      />
    </div>
  );
}
