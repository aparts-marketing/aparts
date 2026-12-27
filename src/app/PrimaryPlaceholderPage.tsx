import { useNavigate, useSearchParams } from "react-router-dom";
import { Card, StatusBadge } from "../design-system/components";
import {
  getStockAlertSummary,
  sampleStockProducts,
  StockAlertRow,
} from "../home";
import { syncStateConfig, type SyncState } from "../layout/HeaderActions";
import type { NavItemId } from "../layout/MobileBottomNav";

const syncOrder: readonly SyncState[] = [
  "synced",
  "pending",
  "offline",
  "failed",
];

const scrollBlocks = Array.from({ length: 6 }, (_, i) => ({
  id: `${i + 1}`,
  label: `Section ${String(i + 1).padStart(2, "0")}`,
}));

export interface PrimaryPlaceholderPageProps {
  tabId: Exclude<NavItemId, "more">;
  title: string;
  purpose: string;
  syncState?: SyncState;
  onChangeSyncState?: (state: SyncState) => void;
}

/**
 * Clean placeholder page for primary routes (/, /inventory, /billing, /sales).
 * Preserves URL filters such as /sales?date=today and /inventory?filter=stock-alerts.
 */
export function PrimaryPlaceholderPage({
  tabId,
  title,
  purpose,
  syncState = "synced",
  onChangeSyncState,
}: PrimaryPlaceholderPageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const dateFilter = tabId === "sales" ? searchParams.get("date") : null;
  const stockFilter = tabId === "inventory" ? searchParams.get("filter") : null;
  const isStockAlertsFilter = stockFilter === "stock-alerts";
  const stockSummary = isStockAlertsFilter
    ? getStockAlertSummary(sampleStockProducts)
    : null;

  return (
    <div className="flex flex-col gap-4 md:gap-5">
      <Card
        variant="subtle"
        padding="md"
        className="flex flex-col gap-3 border-brand-primary-border"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-brand">
            Phase 03.6
          </span>
          <StatusBadge variant="neutral">Placeholder</StatusBadge>
          <StatusBadge variant="info" dot>
            {tabId === "home" ? "/" : `/${tabId}`}
          </StatusBadge>
          {dateFilter === "today" && (
            <StatusBadge variant="success" dot>
              Date: Today
            </StatusBadge>
          )}
          {isStockAlertsFilter && (
            <StatusBadge variant="warning" dot>
              Filter: Stock Alerts ({stockSummary?.totalAlertCount ?? 0})
            </StatusBadge>
          )}
        </div>

        <h1
          data-testid="page-heading"
          className="text-[22px] font-bold leading-7 tracking-[-0.025em] text-fg-primary"
        >
          {isStockAlertsFilter ? "Stock Alerts" : title}
        </h1>

        <p className="text-[14px] leading-5 text-fg-secondary">
          {isStockAlertsFilter
            ? "Filtered placeholder showing all counted and manual products requiring stock attention. Full inventory screen will be built in a future phase."
            : `${purpose} — URL-based routing is active. Feature screen will be built in a future phase.`}
        </p>

        {onChangeSyncState && tabId === "home" && (
          <div className="flex flex-col gap-2 border-t border-edge-subtle pt-3">
            <span className="text-[12px] font-medium text-fg-muted">
              Simulated sync state (header preview only):
            </span>
            <div className="flex flex-wrap gap-2">
              {syncOrder.map((state) => {
                const cfg = syncStateConfig[state];
                const selected = syncState === state;
                return (
                  <button
                    key={state}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChangeSyncState(state)}
                    className={[
                      "ds-focus-ring inline-flex min-h-touch items-center rounded-md border px-3 text-[13px] font-medium transition-colors duration-100",
                      selected
                        ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                        : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle",
                    ].join(" ")}
                  >
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {isStockAlertsFilter && stockSummary ? (
        <div
          data-testid="filtered-stock-alerts-list"
          className="divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle bg-surface shadow-xs"
        >
          {stockSummary.alerts.map((entry) => (
            <StockAlertRow
              key={entry.product.sku}
              entry={entry}
              onSelect={(selected) =>
                navigate(
                  `/inventory/${encodeURIComponent(selected.product.sku)}`,
                )
              }
            />
          ))}
        </div>
      ) : (
        /* Neutral scroll blocks to verify scroll position restoration across routes */
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {scrollBlocks.map((block, i) => (
            <Card
              key={block.id}
              padding="md"
              className={
                i === 0 || i === scrollBlocks.length - 1 ? "md:col-span-2" : ""
              }
            >
              <div
                data-testid={`${tabId}-block-${block.id}`}
                className="flex flex-col gap-2"
              >
                <span className="ds-numeric text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">
                  {title} · {block.label}
                </span>
                <p className="text-[14px] leading-5 text-fg-secondary">
                  Placeholder content area for testing navigation, deep linking,
                  and scroll restoration.
                </p>
                <div
                  aria-hidden="true"
                  className="h-14 rounded-md border border-dashed border-edge-subtle bg-surface-subtle"
                />
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
