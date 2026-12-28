import { StatusBadge } from "../../design-system";
import type { SupplierFinancialSummary } from "../types/supplier";
import { formatSupplierAmount } from "../utils/supplierFormatting";

export interface SupplierBalanceBadgeProps {
  financials: SupplierFinancialSummary;
  amountsHidden: boolean;
  compact?: boolean;
}

/**
 * Displays distinct owner-only visual state for Outstanding Due, Fully Paid,
 * or No Purchase History while respecting visual financial privacy masking.
 */
export function SupplierBalanceBadge({
  financials,
  amountsHidden,
  compact = false,
}: SupplierBalanceBadgeProps) {
  if (financials.status === "outstanding") {
    const label = compact
      ? formatSupplierAmount(financials.outstandingPaise, amountsHidden)
      : `Due ${formatSupplierAmount(financials.outstandingPaise, amountsHidden)}`;
    return (
      <StatusBadge
        variant="warning"
        dot
        className="ds-numeric whitespace-nowrap"
      >
        {label}
      </StatusBadge>
    );
  }

  if (financials.status === "credit") {
    const label = compact
      ? `Credit ${formatSupplierAmount(financials.creditPaise, amountsHidden)}`
      : `Supplier Credit ${formatSupplierAmount(financials.creditPaise, amountsHidden)}`;
    return (
      <StatusBadge variant="info" dot className="ds-numeric whitespace-nowrap">
        {label}
      </StatusBadge>
    );
  }

  if (financials.status === "paid") {
    return (
      <StatusBadge variant="success" dot className="whitespace-nowrap">
        Fully Paid
      </StatusBadge>
    );
  }

  return (
    <StatusBadge variant="neutral" className="whitespace-nowrap">
      No Purchase History
    </StatusBadge>
  );
}
