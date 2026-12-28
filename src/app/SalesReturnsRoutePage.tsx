import { useNavigate } from "react-router-dom";
import { SalesReturnsPage } from "../sales-returns/SalesReturnsPage";
import "../sales-returns/returnReceiptPrint.css";
import { hasInternalHistory } from "./routes";

export default function SalesReturnsRoutePage() {
  const navigate = useNavigate();
  return (
    <div className="max-lg:[--returns-bottom:calc(69px+env(safe-area-inset-bottom))]">
      <p className="text-xs text-fg-secondary print:hidden">
        Sample invoices only · No real refunds or inventory changes
      </p>
      <SalesReturnsPage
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
