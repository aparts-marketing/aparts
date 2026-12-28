import { Eye, EyeOff } from "lucide-react";
import type {
  SupplierDirectorySummary,
  SupplierViewerRole,
} from "../types/supplier";
import { formatSupplierAmount } from "../utils/supplierFormatting";

export interface SupplierSummaryBarProps {
  summary: SupplierDirectorySummary;
  role: SupplierViewerRole;
  amountsHidden: boolean;
  onToggleAmountsHidden?: () => void;
}

/**
 * Compact 3-stat directory strip (no oversized dashboard cards).
 * Strictly hides outstanding dues counts & amounts from Employee view.
 */
export function SupplierSummaryBar({
  summary,
  role,
  amountsHidden,
  onToggleAmountsHidden,
}: SupplierSummaryBarProps) {
  const isOwner = role === "owner";

  return (
    <div
      data-testid="supplier-summary-bar"
      className={["grid gap-2", isOwner ? "grid-cols-3" : "grid-cols-2"].join(
        " ",
      )}
    >
      <div className="rounded-lg border border-edge-subtle bg-surface px-3 py-2.5">
        <p className="truncate text-[11px] font-medium leading-4 text-fg-muted">
          Total Suppliers
        </p>
        <p
          data-testid="summary-total-suppliers"
          className="ds-numeric mt-0.5 text-[18px] font-bold leading-6 text-fg-primary"
        >
          {summary.totalSuppliers}
        </p>
      </div>

      <div className="rounded-lg border border-edge-subtle bg-surface px-3 py-2.5">
        <p className="truncate text-[11px] font-medium leading-4 text-fg-muted">
          Active Suppliers
        </p>
        <p
          data-testid="summary-active-suppliers"
          className="ds-numeric mt-0.5 text-[18px] font-bold leading-6 text-fg-brand"
        >
          {summary.activeSuppliers}
        </p>
      </div>

      {isOwner && (
        <div className="flex flex-col justify-between rounded-lg border border-warning-border/70 bg-warning-soft/45 px-3 py-2">
          <div className="flex items-start justify-between gap-1">
            <p className="truncate text-[11px] font-medium leading-4 text-warning-text">
              With Dues
            </p>
            {onToggleAmountsHidden && (
              <button
                type="button"
                aria-label={
                  amountsHidden
                    ? "Show supplier amounts"
                    : "Hide supplier amounts"
                }
                data-testid="supplier-privacy-toggle"
                onClick={onToggleAmountsHidden}
                className="ds-focus-ring -mr-1 -mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-warning-text hover:bg-warning-border/30"
              >
                {amountsHidden ? (
                  <EyeOff size={14} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Eye size={14} strokeWidth={2} aria-hidden="true" />
                )}
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-baseline gap-x-1.5">
            <p
              data-testid="summary-dues-count"
              className="ds-numeric text-[18px] font-bold leading-6 text-warning-text"
            >
              {summary.suppliersWithDuesCount ?? 0}
            </p>
            <span
              data-testid="summary-dues-total"
              className="ds-numeric truncate text-[11px] font-semibold text-warning-text/90"
            >
              {formatSupplierAmount(
                summary.totalOutstandingPaise ?? 0,
                amountsHidden,
              )}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
