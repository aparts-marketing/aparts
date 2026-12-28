import {
  AlertTriangle,
  ArrowDownUp,
  ChevronRight,
  Clock,
  History,
  Search,
  X,
} from "lucide-react";
import { useMemo } from "react";
import type { UserRole } from "../../more/menuConfig";
import type {
  ProductActivityType,
  ProductHistoryDatePreset,
  ProductHistoryEntry,
  ProductHistoryFilterState,
} from "../productHistoryTypes";
import {
  ACTIVITY_TYPE_META,
  DEFAULT_HISTORY_FILTERS,
  filterAndSortHistoryEntries,
  formatHistoryAmount,
  formatHistoryQuantityDelta,
  formatHistoryTimestamp,
  formatPriceDifference,
  HISTORY_DATE_PRESETS,
  HISTORY_TAB_OPTIONS,
  PRICE_TYPE_LABELS,
} from "../productHistoryUtils";
import { ActivityTypeIcon } from "./ProductActivityDetailModal";

export interface ProductHistorySectionProps {
  entries: readonly ProductHistoryEntry[];
  role: UserRole;
  hideFinancialAmounts?: boolean;
  filters: ProductHistoryFilterState;
  onFiltersChange: (next: ProductHistoryFilterState) => void;
  onSelectEntry: (entry: ProductHistoryEntry) => void;
  loading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
}

const TONE_BADGE_CLASSES = {
  brand: "bg-brand-primary-soft text-fg-brand",
  success: "bg-success-soft text-success-text",
  warning: "bg-warning-soft text-warning-text",
  danger: "bg-error-soft text-error-text",
  info: "bg-info-soft text-info-text",
  neutral: "bg-surface-subtle text-fg-secondary",
} as const;

/**
 * Product History section rendered inside Product Details.
 * - Mobile (< 768px): clean chronological timeline cards.
 * - Desktop (>= 768px): responsive aligned table with right-aligned amounts.
 * - Strictly applies role projection BEFORE filtering/searching so employee
 *   users can never infer owner-only purchase prices via search or tooltips.
 * - Read-only view; never invents missing quantities for manual stock items.
 */
export function ProductHistorySection({
  entries,
  role,
  hideFinancialAmounts = false,
  filters,
  onFiltersChange,
  onSelectEntry,
  loading = false,
  errorMessage = null,
  onRetry,
}: ProductHistorySectionProps) {
  const result = useMemo(
    () => filterAndSortHistoryEntries(entries, filters, role),
    [entries, filters, role],
  );

  const availableActivityTypes = useMemo(() => {
    const options: Array<[ProductActivityType, string]> = [];
    for (const [type, meta] of Object.entries(ACTIVITY_TYPE_META) as Array<
      [ProductActivityType, (typeof ACTIVITY_TYPE_META)[ProductActivityType]]
    >) {
      options.push([type, meta.label]);
    }
    return options;
  }, []);

  const update = (patch: Partial<ProductHistoryFilterState>) => {
    onFiltersChange({ ...filters, ...patch });
  };

  const renderAmountSummary = (entry: ProductHistoryEntry): string | null => {
    if (entry.activityType === "price_updated") {
      const diff = formatPriceDifference(
        entry.previousPricePaise,
        entry.newPricePaise,
        hideFinancialAmounts,
      );
      const nextVal = formatHistoryAmount(
        entry.newPricePaise,
        hideFinancialAmounts,
      );
      return diff ? `${nextVal} (${diff})` : nextVal;
    }
    if (role !== "owner" && entry.isOwnerOnlyFinancial) return null;
    if (typeof entry.totalAmountPaise === "number") {
      return formatHistoryAmount(entry.totalAmountPaise, hideFinancialAmounts);
    }
    return null;
  };

  const renderStockSummary = (entry: ProductHistoryEntry): string | null => {
    const delta = formatHistoryQuantityDelta(entry);
    if (!delta) return null;
    if (entry.movementDirection === "level_change") return delta;
    if (typeof entry.updatedQty === "number") {
      const unit = entry.unit ? ` ${entry.unit}` : " pcs";
      return `${delta} (Bal: ${entry.updatedQty}${unit})`;
    }
    return delta;
  };

  const renderSubtitle = (entry: ProductHistoryEntry): string | null => {
    if (entry.activityType === "price_updated" && entry.priceType) {
      return PRICE_TYPE_LABELS[entry.priceType];
    }
    if (entry.partyName) return entry.partyName;
    if (entry.notesOrReason) return entry.notesOrReason;
    return null;
  };

  return (
    <section
      id="pd-history-section"
      data-testid="pd-history-section"
      className="flex min-w-0 scroll-mt-20 flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History
            size={18}
            className="shrink-0 text-fg-brand"
            aria-hidden="true"
          />
          <h2 className="text-[15px] font-bold leading-5 text-fg-primary">
            Product History
          </h2>
          <span
            data-testid="pd-history-count"
            className="ds-numeric rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-fg-secondary"
          >
            {result.entries.length}
          </span>
        </div>

        <button
          type="button"
          data-testid="pd-history-sort-toggle"
          onClick={() =>
            update({
              sortOrder: filters.sortOrder === "newest" ? "oldest" : "newest",
            })
          }
          className="ds-focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-edge-default bg-surface px-3 text-[12px] font-semibold text-fg-secondary hover:bg-surface-subtle hover:text-fg-primary"
        >
          <ArrowDownUp size={14} aria-hidden="true" />
          <span>
            {filters.sortOrder === "newest" ? "Newest first" : "Oldest first"}
          </span>
        </button>
      </div>

      {/* Scrollable Filter Tabs (no page-wide horizontal overflow) */}
      <div
        role="tablist"
        aria-label="Product history categories"
        className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1"
      >
        {HISTORY_TAB_OPTIONS.map((tab) => {
          const active = filters.tab === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`pd-history-tab-${tab.value}`}
              onClick={() => update({ tab: tab.value })}
              className={[
                "ds-focus-ring inline-flex min-h-[44px] shrink-0 items-center rounded-lg border px-3 text-[12px] font-semibold transition-colors whitespace-nowrap",
                active
                  ? "border-brand-primary bg-brand-primary text-fg-inverse"
                  : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle hover:text-fg-primary",
              ].join(" ")}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Search & Secondary Filters */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
        <div className="relative sm:col-span-5">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            data-testid="pd-history-search"
            aria-label="Search history by reference number"
            placeholder="Search reference (e.g. INV, PUR)..."
            value={filters.searchQuery}
            onChange={(e) => update({ searchQuery: e.target.value })}
            className="ds-focus-ring min-h-[44px] w-full rounded-lg border border-edge-default bg-surface pl-9 pr-9 text-[13px] text-fg-primary placeholder:text-fg-muted"
          />
          {filters.searchQuery && (
            <button
              type="button"
              aria-label="Clear history search"
              onClick={() => update({ searchQuery: "" })}
              className="ds-focus-ring absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded text-fg-muted hover:bg-surface-subtle hover:text-fg-primary"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>

        <select
          data-testid="pd-history-type-filter"
          aria-label="Filter by activity type"
          value={filters.activityType}
          onChange={(e) =>
            update({
              activityType: e.target.value as ProductActivityType | "all",
            })
          }
          className="ds-focus-ring min-h-[44px] rounded-lg border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary sm:col-span-4"
        >
          <option value="all">All Activity Types</option>
          {availableActivityTypes.map(([val, label]) => (
            <option key={val} value={val}>
              {label}
            </option>
          ))}
        </select>

        <select
          data-testid="pd-history-date-preset"
          aria-label="Filter by date range"
          value={filters.datePreset}
          onChange={(e) =>
            update({
              datePreset: e.target.value as ProductHistoryDatePreset,
            })
          }
          className="ds-focus-ring min-h-[44px] rounded-lg border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary sm:col-span-3"
        >
          {HISTORY_DATE_PRESETS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
      </div>

      {filters.datePreset === "custom" && (
        <div className="grid grid-cols-1 gap-2 rounded-lg border border-edge-subtle bg-surface-subtle/50 p-2.5 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-[12px] font-semibold text-fg-secondary">
            <span>From Date</span>
            <input
              type="date"
              data-testid="pd-history-date-start"
              value={filters.customStartDate}
              onChange={(e) => update({ customStartDate: e.target.value })}
              className="ds-focus-ring min-h-[44px] rounded-lg border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px] font-semibold text-fg-secondary">
            <span>To Date</span>
            <input
              type="date"
              data-testid="pd-history-date-end"
              value={filters.customEndDate}
              onChange={(e) => update({ customEndDate: e.target.value })}
              className="ds-focus-ring min-h-[44px] rounded-lg border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
            />
          </label>
        </div>
      )}

      {result.hasActiveFilters && (
        <div className="flex items-center justify-between gap-2 text-[12px]">
          <span className="text-fg-muted">
            Showing {result.entries.length} of {result.totalVisibleForRole}{" "}
            events
          </span>
          <button
            type="button"
            data-testid="pd-history-clear-filters"
            onClick={() => onFiltersChange({ ...DEFAULT_HISTORY_FILTERS })}
            className="ds-focus-ring inline-flex min-h-[36px] items-center rounded px-2 font-semibold text-fg-brand hover:bg-brand-primary-soft/50"
          >
            Clear filters
          </button>
        </div>
      )}

      {/* Loading / Error / Empty States */}
      {loading ? (
        <div
          data-testid="pd-history-loading"
          className="flex flex-col gap-2 py-2"
        >
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-16 animate-pulse rounded-lg bg-surface-subtle"
            />
          ))}
        </div>
      ) : errorMessage ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-2 rounded-lg border border-error-border bg-error-soft/60 p-3 text-[13px] text-error-text"
        >
          <p>{errorMessage}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="ds-focus-ring min-h-[44px] rounded-lg border border-error-border bg-surface px-3 text-[12px] font-semibold text-error-text"
            >
              Retry
            </button>
          )}
        </div>
      ) : result.entries.length === 0 ? (
        <div
          data-testid="pd-history-empty"
          className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-edge-default bg-surface-subtle/40 px-4 py-8 text-center"
        >
          <Clock size={22} className="text-fg-muted" aria-hidden="true" />
          <p className="text-[13px] font-semibold text-fg-primary">
            {result.hasActiveFilters
              ? "No matching activity found"
              : "No history recorded yet"}
          </p>
          <p className="max-w-xs text-[12px] text-fg-muted">
            {result.hasActiveFilters
              ? "Try adjusting the search term, category tab, or date range."
              : "Purchases, sales, stock movements, price updates, and edits will appear here."}
          </p>
          {result.hasActiveFilters && (
            <button
              type="button"
              onClick={() => onFiltersChange({ ...DEFAULT_HISTORY_FILTERS })}
              className="ds-focus-ring mt-1 inline-flex min-h-[44px] items-center rounded-lg border border-edge-default bg-surface px-3 text-[12px] font-semibold text-fg-primary hover:bg-surface-subtle"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Mobile & Tablet Portrait Timeline (< 1024px) */}
          <ul
            data-testid="pd-history-mobile-list"
            className="flex flex-col gap-2 lg:hidden"
          >
            {result.entries.map((entry) => {
              const meta = ACTIVITY_TYPE_META[entry.activityType];
              const stockSummary = renderStockSummary(entry);
              const amountSummary = renderAmountSummary(entry);
              const subtitle = renderSubtitle(entry);

              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    data-testid={`pd-history-item-${entry.id}`}
                    onClick={() => onSelectEntry(entry)}
                    className="ds-focus-ring flex min-h-[56px] w-full items-start gap-2.5 rounded-lg border border-edge-subtle bg-surface-subtle/40 p-3 text-left transition-colors hover:bg-surface-subtle"
                  >
                    <span
                      className={[
                        "mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                        TONE_BADGE_CLASSES[meta.tone],
                      ].join(" ")}
                    >
                      <ActivityTypeIcon type={entry.activityType} size={15} />
                    </span>

                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[13px] font-semibold text-fg-primary">
                          {meta.label}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1">
                          {entry.source === "sample" && (
                            <span className="rounded bg-surface-subtle px-1.5 py-0.5 text-[10px] font-medium text-fg-muted">
                              Sample
                            </span>
                          )}
                          <ChevronRight
                            size={14}
                            className="text-fg-muted"
                            aria-hidden="true"
                          />
                        </span>
                      </div>

                      {subtitle && (
                        <p className="truncate text-[12px] text-fg-secondary">
                          {subtitle}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-fg-muted">
                        <span>{formatHistoryTimestamp(entry.timestamp)}</span>
                        {entry.referenceNumber && (
                          <span className="ds-numeric font-medium text-fg-secondary">
                            {entry.referenceNumber}
                          </span>
                        )}
                      </div>

                      {(stockSummary || amountSummary || entry.needsReview) && (
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px]">
                          {stockSummary && (
                            <span
                              className={[
                                "ds-numeric font-semibold",
                                entry.movementDirection === "in"
                                  ? "text-success-text"
                                  : entry.movementDirection === "out"
                                    ? "text-error-text"
                                    : "text-fg-primary",
                              ].join(" ")}
                            >
                              {stockSummary}
                            </span>
                          )}
                          {amountSummary && (
                            <span className="ds-numeric font-semibold text-fg-primary">
                              {amountSummary}
                            </span>
                          )}
                          {entry.needsReview && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-error-soft px-2 py-0.5 text-[10px] font-semibold text-error-text">
                              <AlertTriangle size={11} aria-hidden="true" />
                              Review Required
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Desktop Responsive Table (>= 1024px) */}
          <div className="hidden max-w-full overflow-x-auto rounded-lg border border-edge-subtle lg:block">
            <table
              data-testid="pd-history-desktop-table"
              className="w-full border-collapse text-left text-[12px]"
            >
              <thead className="border-b border-edge-subtle bg-surface-subtle/80 text-[11px] font-semibold uppercase tracking-wide text-fg-muted">
                <tr>
                  <th className="px-2.5 py-2.5">Activity</th>
                  <th className="px-2.5 py-2.5">Date &amp; Time</th>
                  <th className="px-2.5 py-2.5">Reference</th>
                  <th className="px-2.5 py-2.5">Qty / Level</th>
                  <th className="px-2.5 py-2.5 text-right">Amount</th>
                  <th className="px-2.5 py-2.5">Staff</th>
                  <th className="w-10 px-2 py-2.5 text-right">
                    <span className="sr-only">Details</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge-subtle bg-surface">
                {result.entries.map((entry) => {
                  const meta = ACTIVITY_TYPE_META[entry.activityType];
                  const stockSummary = renderStockSummary(entry);
                  const amountSummary = renderAmountSummary(entry);
                  const subtitle = renderSubtitle(entry);

                  return (
                    <tr
                      key={entry.id}
                      data-testid={`pd-history-row-${entry.id}`}
                      onClick={() => onSelectEntry(entry)}
                      className="cursor-pointer transition-colors hover:bg-surface-subtle/60"
                    >
                      <td className="px-2.5 py-2.5">
                        <div className="flex items-start gap-2">
                          <span
                            className={[
                              "mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md",
                              TONE_BADGE_CLASSES[meta.tone],
                            ].join(" ")}
                          >
                            <ActivityTypeIcon
                              type={entry.activityType}
                              size={14}
                            />
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-fg-primary">
                                {meta.label}
                              </span>
                              {entry.source === "sample" && (
                                <span className="rounded bg-surface-subtle px-1.5 py-0.5 text-[10px] font-medium text-fg-muted">
                                  Sample
                                </span>
                              )}
                              {entry.needsReview && (
                                <span className="inline-flex items-center gap-0.5 rounded bg-error-soft px-1.5 py-0.5 text-[10px] font-semibold text-error-text">
                                  <AlertTriangle size={10} aria-hidden="true" />
                                  Review Required
                                </span>
                              )}
                            </div>
                            {subtitle && (
                              <p className="max-w-[210px] truncate text-[11px] text-fg-muted">
                                {subtitle}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 text-fg-secondary">
                        {formatHistoryTimestamp(entry.timestamp)}
                      </td>
                      <td className="ds-numeric whitespace-nowrap px-2.5 py-2.5 font-medium text-fg-primary">
                        {entry.referenceNumber ?? "—"}
                      </td>
                      <td className="ds-numeric whitespace-nowrap px-2.5 py-2.5">
                        {stockSummary ? (
                          <span
                            className={[
                              "font-semibold",
                              entry.movementDirection === "in"
                                ? "text-success-text"
                                : entry.movementDirection === "out"
                                  ? "text-error-text"
                                  : "text-fg-primary",
                            ].join(" ")}
                          >
                            {stockSummary}
                          </span>
                        ) : (
                          <span className="text-fg-muted">—</span>
                        )}
                      </td>
                      <td className="ds-numeric whitespace-nowrap px-2.5 py-2.5 text-right font-semibold text-fg-primary">
                        {amountSummary ?? (
                          <span className="font-normal text-fg-muted">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 text-fg-secondary">
                        {entry.staffMember ?? "—"}
                      </td>
                      <td className="px-2 py-2.5 text-right">
                        <button
                          type="button"
                          aria-label={`View details for ${meta.label}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectEntry(entry);
                          }}
                          className="ds-focus-ring inline-flex h-8 w-8 items-center justify-center rounded text-fg-brand hover:bg-brand-primary-soft/50"
                        >
                          <ChevronRight size={15} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
