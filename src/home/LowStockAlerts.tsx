import { ArrowRight, CheckCircle2, Package } from "lucide-react";
import { memo, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { saveCurrentScrollPosition } from "../app/useScrollRestoration";
import { useProductCatalog } from "../data";
import { HomeSection } from "./HomeSection";
import { LowStockAlertsSkeleton } from "./HomeSkeletons";
import { SectionErrorState } from "./SectionErrorState";
import { StockAlertRow } from "./StockAlertRow";
import {
  getStockAlertSummary,
  type StockAlertEntry,
  type StockAlertProduct,
} from "./stockAlerts";

const MAX_HOME_ROWS = 4;

export interface LowStockAlertsProps {
  /** Optional product dataset override; defaults to unified live catalog. */
  products?: readonly StockAlertProduct[];
  /** Override max visible rows (defaults to 4 on Home Screen). */
  maxVisible?: number;
  /** Optional custom click handler when selecting a product row. */
  onSelectProduct?: (entry: StockAlertEntry) => void;
  /** True only while real data is actively being loaded (no artificial delays). */
  loading?: boolean;
  /** Short English error message when stock alert data cannot be loaded. */
  error?: string | null;
  /** Called when the user taps Retry on an error state. */
  onRetry?: () => void;
  className?: string;
}

/**
 * Self-contained Home Screen "Low Stock Alerts" section showing total alert
 * count in the header, up to 4 prioritized rows inside a single white card,
 * layout-matched loading skeleton, safe error/retry state, and cardless empty states.
 */
export const LowStockAlerts = memo(function LowStockAlerts({
  products,
  maxVisible = MAX_HOME_ROWS,
  onSelectProduct,
  loading = false,
  error = null,
  onRetry,
  className,
}: LowStockAlertsProps) {
  const navigate = useNavigate();
  const { products: catalogProducts } = useProductCatalog();

  const hasExplicitProducts = products !== undefined;
  const sourceProducts = products ?? catalogProducts;

  const summary = useMemo(
    () =>
      loading || (error && !hasExplicitProducts)
        ? null
        : getStockAlertSummary(sourceProducts),
    [loading, error, hasExplicitProducts, sourceProducts],
  );
  const visibleAlerts = summary ? summary.alerts.slice(0, maxVisible) : [];

  function handleSelectRow(entry: StockAlertEntry) {
    if (onSelectProduct) {
      onSelectProduct(entry);
      return;
    }
    saveCurrentScrollPosition("/");
    navigate(`/inventory/${encodeURIComponent(entry.product.sku)}`);
  }

  return (
    <HomeSection
      id="low-stock-alerts"
      title="Low Stock Alerts"
      plain
      className={className}
      badge={
        summary && summary.totalAlertCount > 0 ? (
          <span
            data-testid="low-stock-count-badge"
            className="ds-numeric inline-flex items-center rounded-full bg-error-soft px-2 py-0.5 text-[12px] font-semibold leading-4 text-error-text"
          >
            ({summary.totalAlertCount})
          </span>
        ) : undefined
      }
      action={
        <Link
          to="/inventory?filter=stock-alerts"
          data-testid="low-stock-view-all"
          onClick={() => saveCurrentScrollPosition("/")}
          className="ds-focus-ring -my-2 -mr-1.5 inline-flex min-h-touch items-center gap-1 rounded-md px-1.5 text-[13px] font-semibold text-fg-brand transition-colors duration-100 hover:bg-brand-primary-soft/60 active:bg-brand-primary-soft motion-reduce:transition-none"
        >
          <span>View all</span>
          <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
        </Link>
      }
    >
      {loading ? (
        <LowStockAlertsSkeleton rows={maxVisible} />
      ) : error && !summary ? (
        <SectionErrorState
          testId="low-stock-error-state"
          message={error}
          onRetry={onRetry}
        />
      ) : (
        <div className="flex flex-col gap-2.5">
          {error && (
            <SectionErrorState
              compact
              testId="low-stock-error-banner"
              message={error}
              onRetry={onRetry}
            />
          )}

          {summary &&
            (summary.trackedCount === 0 ? (
              <div
                data-testid="low-stock-empty-unconfigured"
                className="flex items-center gap-2.5 rounded-lg border border-dashed border-edge-default bg-surface-subtle px-3.5 py-3 text-[13px] font-medium leading-5 text-fg-secondary"
              >
                <Package
                  size={18}
                  strokeWidth={1.85}
                  className="shrink-0 text-fg-muted"
                  aria-hidden="true"
                />
                <span>No stock levels configured yet.</span>
              </div>
            ) : summary.totalAlertCount === 0 ? (
              <div
                data-testid="low-stock-empty-healthy"
                className="flex items-center gap-2.5 rounded-lg border border-success-border/70 bg-success-soft/60 px-3.5 py-3 text-[13px] font-medium leading-5 text-success-text"
              >
                <CheckCircle2
                  size={18}
                  strokeWidth={2}
                  className="shrink-0 text-success-solid"
                  aria-hidden="true"
                />
                <span>All tracked products are sufficiently stocked.</span>
              </div>
            ) : (
              <div
                data-testid="low-stock-card"
                className="divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle bg-surface shadow-xs"
              >
                {visibleAlerts.map((entry) => (
                  <StockAlertRow
                    key={entry.product.sku}
                    entry={entry}
                    onSelect={handleSelectRow}
                  />
                ))}
              </div>
            ))}
        </div>
      )}
    </HomeSection>
  );
});
