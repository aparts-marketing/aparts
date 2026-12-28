import { useMemo, useState } from "react";
import { useProductCatalog } from "../data";
import { browserReport } from "../integration/report";
import { useNavigate } from "react-router-dom";
import { useFinancialPrivacy } from "../home/useFinancialPrivacy";
import { ReportsPage } from "../reports/ReportsPage";
import "../reports/reportsPrint.css";
import { hasInternalHistory } from "./routes";

export default function ReportsRoutePage() {
  const navigate = useNavigate();
  const { products } = useProductCatalog();
  const data = useMemo(() => browserReport(products), [products]);
  const [samples, setSamples] = useState(false);
  const browser =
    !samples &&
    data.sales.length +
      data.purchases.length +
      data.salesReturns.length +
      data.customerCollections.length +
      data.supplierPayments.length >
      0;
  const [hidden, setHidden] = useFinancialPrivacy();
  return (
    <>
      <div className="flex items-center justify-between gap-2 text-xs print:hidden">
        <span>
          {browser ? "Browser activity · Local demo" : "Sample reports"}
        </span>
        {browser || samples ? (
          <button
            className="min-h-touch text-fg-brand"
            onClick={() => setSamples(!samples)}
          >
            {browser ? "Show samples" : "Show browser activity"}
          </button>
        ) : null}
      </div>
      <ReportsPage
        key={String(browser)}
        dataset={browser ? data : undefined}
        role="owner"
        initialHideAmounts={hidden}
        onPrivacyChange={setHidden}
        onBack={() =>
          hasInternalHistory()
            ? navigate(-1)
            : navigate("/more", { replace: true })
        }
      />
    </>
  );
}
