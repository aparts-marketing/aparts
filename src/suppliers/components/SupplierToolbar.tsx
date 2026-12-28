import { ArrowUpDown, SlidersHorizontal, X } from "lucide-react";
import { SearchInput } from "../../design-system";
import type {
  SupplierArchiveFilter,
  SupplierFilterState,
  SupplierSortOption,
  SupplierViewerRole,
} from "../types/supplier";
import { SUPPLIER_SORT_OPTIONS } from "../utils/supplierQuery";

export interface SupplierToolbarProps {
  query: string;
  onQueryChange: (value: string) => void;
  filters: SupplierFilterState;
  onStatusChange: (status: SupplierArchiveFilter) => void;
  activeFilterCount: number;
  sortBy: SupplierSortOption;
  role: SupplierViewerRole;
  activeCount: number;
  archivedCount: number;
  onOpenFilters: () => void;
  onOpenSort: () => void;
  onClearAll: () => void;
}

/**
 * Sticky-friendly directory controls: search bar, Filter & Sort triggers,
 * Active / Archived segmented selector, and Clear filters chip.
 */
export function SupplierToolbar({
  query,
  onQueryChange,
  filters,
  onStatusChange,
  activeFilterCount,
  sortBy,
  role,
  activeCount,
  archivedCount,
  onOpenFilters,
  onOpenSort,
  onClearAll,
}: SupplierToolbarProps) {
  const hasActiveCriteria = query.trim().length > 0 || activeFilterCount > 0;
  const activeSortLabel =
    SUPPLIER_SORT_OPTIONS.find((s) => s.value === sortBy)?.label ?? "Sort";

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <SearchInput
            value={query}
            onChange={onQueryChange}
            placeholder="Search name, contact, phone, location"
            aria-label="Search suppliers"
            data-testid="supplier-search-input"
            inputClassName="text-[16px]"
          />
        </div>

        <button
          type="button"
          aria-label={`Filter suppliers${activeFilterCount > 0 ? ` (${activeFilterCount} active)` : ""}`}
          data-testid="supplier-filter-button"
          onClick={onOpenFilters}
          className={[
            "ds-focus-ring relative inline-flex h-touch min-w-touch shrink-0 items-center justify-center gap-1.5 rounded-md border px-2.5 text-[13px] font-semibold transition-colors",
            activeFilterCount > 0
              ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
              : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
          ].join(" ")}
        >
          <SlidersHorizontal size={17} strokeWidth={2} aria-hidden="true" />
          <span className="hidden sm:inline">Filter</span>
          {activeFilterCount > 0 && (
            <span className="ds-numeric inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-primary px-1 text-[11px] font-bold text-fg-inverse">
              {activeFilterCount}
            </span>
          )}
        </button>

        <button
          type="button"
          aria-label={`Sort suppliers: ${activeSortLabel}`}
          data-testid="supplier-sort-button"
          onClick={onOpenSort}
          className={[
            "ds-focus-ring inline-flex h-touch min-w-touch shrink-0 items-center justify-center gap-1.5 rounded-md border px-2.5 text-[13px] font-semibold transition-colors",
            sortBy !== "name_asc"
              ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
              : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
          ].join(" ")}
        >
          <ArrowUpDown size={17} strokeWidth={2} aria-hidden="true" />
          <span className="hidden sm:inline">Sort</span>
        </button>
      </div>

      {/* Active / Archived toggle + Clear filters chip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Supplier status"
          className="inline-flex rounded-lg border border-edge-subtle bg-bg-subtle p-0.5"
        >
          {[
            {
              value: "active" as const,
              label: `Active (${activeCount})`,
              testId: "supplier-tab-active",
            },
            {
              value: "archived" as const,
              label: `Archived (${archivedCount})`,
              testId: "supplier-tab-archived",
            },
          ].map((tab) => {
            const active = filters.status === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={tab.testId}
                onClick={() => onStatusChange(tab.value)}
                className={[
                  "ds-focus-ring inline-flex min-h-[38px] items-center rounded-md px-3 text-[13px] font-semibold transition-colors",
                  active
                    ? "bg-surface text-fg-primary shadow-xs"
                    : "text-fg-secondary hover:text-fg-primary",
                ].join(" ")}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {role === "owner" && filters.balanceStatus !== "all" && (
            <span className="inline-flex items-center rounded-full border border-brand-primary-border bg-brand-primary-soft px-2.5 py-1 text-[11px] font-semibold text-fg-brand">
              {filters.balanceStatus === "outstanding"
                ? "Outstanding Due"
                : filters.balanceStatus === "paid"
                  ? "Fully Paid"
                  : "No Purchase History"}
            </span>
          )}
          {filters.district && (
            <span className="inline-flex items-center rounded-full border border-edge-default bg-surface px-2.5 py-1 text-[11px] font-semibold text-fg-secondary">
              {filters.district}
            </span>
          )}
          {hasActiveCriteria && (
            <button
              type="button"
              data-testid="supplier-clear-filters"
              onClick={onClearAll}
              className="ds-focus-ring inline-flex min-h-[36px] items-center gap-1 rounded-full border border-edge-default bg-surface px-2.5 text-[12px] font-semibold text-fg-secondary hover:bg-surface-subtle hover:text-fg-primary"
            >
              <X size={13} strokeWidth={2.2} aria-hidden="true" />
              <span>Clear filters</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
