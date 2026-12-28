import { Check } from "lucide-react";
import { Button } from "../../design-system";
import { BottomSheet } from "../../layout";
import {
  CUSTOMER_BALANCE_FILTERS,
  getAvailableSortOptions,
} from "../services/customerFilterSortService";
import type {
  CustomerBalanceFilter,
  CustomerFilterState,
  CustomerSortOption,
  CustomerStatusFilter,
  CustomerTypeFilter,
  CustomerUserRole,
} from "../types/customerTypes";

export interface CustomerFilterSortSheetProps {
  open: boolean;
  mode: "filter" | "sort";
  role: CustomerUserRole;
  filters: CustomerFilterState;
  onClose: () => void;
  onChangeType: (type: CustomerTypeFilter) => void;
  onChangeStatus: (status: CustomerStatusFilter) => void;
  onChangeBalance: (balance: CustomerBalanceFilter) => void;
  onChangeSort: (sort: CustomerSortOption) => void;
  onClearAll: () => void;
}

/**
 * Mobile bottom sheet / desktop dialog for customer filters & sorting.
 * Financial balance filters and outstanding-due sorts are strictly hidden
 * for employee ("admin") users.
 */
export function CustomerFilterSortSheet({
  open,
  mode,
  role,
  filters,
  onClose,
  onChangeType,
  onChangeStatus,
  onChangeBalance,
  onChangeSort,
  onClearAll,
}: CustomerFilterSortSheetProps) {
  const isOwner = role === "owner";
  const sortOptions = getAvailableSortOptions(role);

  return (
    <BottomSheet
      open={open}
      title={mode === "sort" ? "Sort Customers" : "Filter Customers"}
      onClose={onClose}
    >
      <div
        data-testid={`customer-${mode}-sheet`}
        className="flex max-h-[70dvh] flex-col gap-4 overflow-y-auto"
      >
        {mode === "sort" ? (
          <div className="flex flex-col divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle bg-surface">
            {sortOptions.map((opt) => {
              const selected = filters.sort === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  data-testid={`sort-option-${opt.value}`}
                  onClick={() => {
                    onChangeSort(opt.value);
                    onClose();
                  }}
                  className={[
                    "ds-focus-ring flex min-h-touch w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-[15px]",
                    selected
                      ? "bg-brand-primary-soft/70 font-semibold text-fg-brand"
                      : "text-fg-primary hover:bg-surface-subtle",
                  ].join(" ")}
                >
                  <span>{opt.label}</span>
                  {selected && (
                    <Check size={18} strokeWidth={2.2} aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <>
            {/* Status */}
            <div className="flex flex-col gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                Status
              </span>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["active", "Active"],
                    ["archived", "Archived"],
                    ["all", "All"],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={filters.status === val}
                    data-testid={`filter-status-${val}`}
                    onClick={() => onChangeStatus(val)}
                    className={[
                      "ds-focus-ring inline-flex min-h-touch items-center rounded-full border px-4 text-[13px] font-semibold",
                      filters.status === val
                        ? "border-brand-primary bg-brand-primary text-fg-inverse"
                        : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle",
                    ].join(" ")}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Customer Type */}
            <div className="flex flex-col gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                Customer Type
              </span>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["all", "All Customers"],
                    ["wholesale", "Wholesale"],
                    ["retail", "Retail"],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={filters.type === val}
                    data-testid={`filter-type-${val}`}
                    onClick={() => onChangeType(val)}
                    className={[
                      "ds-focus-ring inline-flex min-h-touch items-center rounded-full border px-4 text-[13px] font-semibold",
                      filters.type === val
                        ? "border-brand-primary bg-brand-primary text-fg-inverse"
                        : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle",
                    ].join(" ")}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Owner-only Balance Filter */}
            {isOwner && (
              <div
                data-testid="filter-balance-section"
                className="flex flex-col gap-2"
              >
                <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                  Balance Status
                </span>
                <div className="flex flex-wrap gap-2">
                  {CUSTOMER_BALANCE_FILTERS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={filters.balance === opt.value}
                      data-testid={`filter-balance-${opt.value}`}
                      onClick={() => onChangeBalance(opt.value)}
                      className={[
                        "ds-focus-ring inline-flex min-h-touch items-center rounded-full border px-4 text-[13px] font-semibold",
                        filters.balance === opt.value
                          ? "border-brand-primary bg-brand-primary text-fg-inverse"
                          : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle",
                      ].join(" ")}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 border-t border-edge-subtle pt-3">
              <Button
                variant="outline"
                data-testid="filter-sheet-clear"
                onClick={onClearAll}
              >
                Clear Filters
              </Button>
              <Button
                variant="primary"
                data-testid="filter-sheet-done"
                onClick={onClose}
              >
                Done
              </Button>
            </div>
          </>
        )}
      </div>
    </BottomSheet>
  );
}
