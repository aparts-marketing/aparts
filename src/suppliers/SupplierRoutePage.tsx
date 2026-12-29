import { useAuth } from "../auth/AuthContext";
import { CloudPurchasing } from "./CloudPurchasing";
import { useProductCatalog } from "../data";
import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { hasInternalHistory } from "../app/routes";
import { useFinancialPrivacy } from "../home/useFinancialPrivacy";
import { SuppliersPage } from "./SuppliersPage";
import { SupplierDetailsPage } from "./components/SupplierDetailsPage";
import { NewPurchasePage } from "../purchases/NewPurchasePage";
import { PurchasesPage } from "../purchases/components/PurchasesPage";
import type { SupplierDetailsTab } from "./types/supplier";

export default function SupplierRoutePage() {
  const user = useAuth().session!.user;
  const { pathname, search } = useLocation();
  if (user.isDemo) return <DemoSuppliers />;
  if (user.role !== "owner") return <p>Owner access required.</p>;
  return <CloudPurchasing key={user.id + pathname + search} userId={user.id} />;
}

function DemoSuppliers() {
  const navigate = useNavigate();
  const { products } = useProductCatalog();
  const { pathname, search } = useLocation();
  const query = new URLSearchParams(search);
  const id = query.get("supplier");
  const draft = query.get("draft");
  const tab: SupplierDetailsTab =
    (["purchases", "payments", "ledger"] as const).find(
      (v) => v === query.get("tab"),
    ) ?? "overview";
  const [amountsHidden, setHidden] = useFinancialPrivacy();
  const [refreshToken, setRefresh] = useState(0);
  const refresh = () => setRefresh((n) => n + 1);
  const common = {
    role: "owner" as const,
    amountsHidden,
    onToggleAmountsHidden: () => setHidden((v) => !v),
  };
  const details = (
    supplier: string,
    tab: SupplierDetailsTab = "overview",
    replace = false,
  ) =>
    navigate("/suppliers?" + new URLSearchParams({ supplier, tab }), {
      replace,
    });
  const newPurchase = () => navigate("/purchases/new");
  const adding = pathname === "/purchases/new";
  const purchases = pathname === "/purchases";
  const back = () =>
    hasInternalHistory()
      ? navigate(-1)
      : navigate(adding ? "/purchases" : id ? "/suppliers" : "/more", {
          replace: true,
        });
  return (
    <>
      <div className="flex items-center justify-between gap-2 text-xs text-fg-secondary">
        {!adding && !id && (
          <button
            className="min-h-touch font-semibold text-fg-brand"
            onClick={back}
          >
            ← Back
          </button>
        )}
        <span>Sample data · This browser only</span>
        {(adding || purchases) && (
          <button
            className="min-h-touch text-fg-brand font-semibold"
            onClick={common.onToggleAmountsHidden}
          >
            {amountsHidden ? "Show amounts" : "Hide amounts"}
          </button>
        )}
      </div>
      <div hidden={!!id || adding || purchases}>
        <SuppliersPage
          {...common}
          refreshToken={refreshToken}
          onSelectSupplier={(item) => details(item.supplier.id)}
          onNewPurchase={newPurchase}
        />
      </div>
      {adding ? (
        <NewPurchasePage
          products={products}
          key={search}
          {...common}
          initialSupplierId={id}
          initialDraftId={draft}
          initialSku={query.get("sku")}
          onBack={back}
          onSupplierCreated={refresh}
          onPurchaseConfirmed={() => {
            refresh();
            navigate("/purchases", { replace: true });
          }}
        />
      ) : purchases ? (
        <PurchasesPage
          {...common}
          onNewPurchase={newPurchase}
          onResumeDraft={(draft) =>
            navigate("/purchases/new?" + new URLSearchParams({ draft }))
          }
          onViewSupplier={(supplier) => details(supplier)}
          onViewLedger={(supplier) => details(supplier, "ledger")}
          onDataChanged={refresh}
        />
      ) : id ? (
        <SupplierDetailsPage
          key={id + ":" + refreshToken}
          {...common}
          supplierId={id}
          activeTab={tab}
          onTabChange={(v) => details(id, v, true)}
          onBack={back}
          onSupplierMutated={refresh}
          onNewPurchase={() =>
            navigate("/purchases/new?" + new URLSearchParams({ supplier: id }))
          }
        />
      ) : null}
    </>
  );
}
