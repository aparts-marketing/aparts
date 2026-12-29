import { CloudStock } from "../stock-management/CloudStock";
import { useProductCatalog } from "../data";
import { useAuth } from "../auth/AuthContext";
import { ArrowLeft } from "lucide-react";
import { useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  parseStockLaunchParams,
  StockManagementApp,
  type StockManagementTab,
} from "../stock-management";
import { hasInternalHistory } from "./routes";

export interface StockManagementRoutePageProps {
  defaultTab: StockManagementTab;
}

/**
 * Integrated Phase 10 route wrapper for /stock-adjustments, /damaged-stock,
 * /stock-movements, and /stock-reconciliation.
 *
 * Uses isolated browser storage (`aparts.stockManagement.preview.v1`) for
 * sample data and keeps role switching / demo reset strictly inside
 * `stock-management-preview.html`.
 */
export default function StockManagementRoutePage({
  defaultTab,
}: StockManagementRoutePageProps) {
  const user = useAuth().session!.user;
  if (!user.isDemo)
    return (
      <CloudStock key={user.id + defaultTab} user={user} tab={defaultTab} />
    );
  return <DemoStock defaultTab={defaultTab} />;
}

function DemoStock({ defaultTab }: StockManagementRoutePageProps) {
  const location = useLocation();
  const role = useAuth().session!.user.role;
  const navigate = useNavigate();
  const { products, isLoading } = useProductCatalog();

  const launch = useMemo(
    () => parseStockLaunchParams(location.search),
    [location.search],
  );
  const resolvedTab = launch.tab ?? defaultTab;
  const routeKey = `${resolvedTab}:${launch.sku ?? ""}:${launch.action ?? "none"}`;

  function goBack() {
    if (hasInternalHistory()) {
      navigate(-1);
      return;
    }
    navigate(
      defaultTab === "movements" || defaultTab === "reconciliation"
        ? "/stock-adjustments"
        : "/more",
      { replace: true },
    );
  }

  if (isLoading) return <p role="status">Loading stock…</p>;
  return (
    <div data-testid="stock-management-route-page" className="flex flex-col">
      <div className="mb-2 flex min-h-touch flex-wrap items-center justify-between gap-2 text-sm">
        <button
          type="button"
          onClick={goBack}
          className="ds-focus-ring -ml-2 inline-flex min-h-touch items-center gap-1.5 rounded-md px-2 font-semibold text-fg-brand transition-colors duration-100 hover:bg-brand-primary-soft/60 active:bg-brand-primary-soft"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          <span>Back</span>
        </button>
        <span className="text-xs text-fg-secondary">
          Sample data · This browser only
        </span>
      </div>

      <StockManagementApp
        catalog={products}
        key={routeKey}
        role={role === "admin" ? "employee" : "owner"}
        initialTab={resolvedTab}
        initialSku={launch.sku}
        initialAction={launch.action}
        stickyBottomOffsetClass="bottom-[calc(69px+env(safe-area-inset-bottom))] lg:bottom-0"
        callbacks={{
          onOpenProduct: (sku) =>
            navigate(`/inventory/${encodeURIComponent(sku)}`),
          onBack: goBack,
        }}
      />
    </div>
  );
}
