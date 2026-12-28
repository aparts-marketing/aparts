import { AlertTriangle } from "lucide-react";
import { Button } from "../../design-system";
import { BottomSheet } from "../../layout";
import type {
  CustomerUserRole,
  CustomerViewItem,
} from "../types/customerTypes";
import {
  formatCustomerRupees,
  MASKED_CUSTOMER_AMOUNT,
} from "../utils/customerFormatters";

export interface CustomerArchiveDialogProps {
  item: CustomerViewItem | null;
  role: CustomerUserRole;
  open: boolean;
  hideAmounts?: boolean;
  onCancel: () => void;
  onConfirm: (accountId: string) => void;
}

/**
 * Safe Archive confirmation dialog (customers are NEVER permanently deleted).
 * Displays owner-only outstanding dues, transaction warning, and restore guarantee.
 */
export function CustomerArchiveDialog({
  item,
  role,
  open,
  hideAmounts = false,
  onCancel,
  onConfirm,
}: CustomerArchiveDialogProps) {
  if (!item) return null;

  const { customer, displayName, financial } = item;
  const isOwner = role === "owner";
  const hasDues = isOwner && financial && financial.outstandingPaise > 0;
  const hasTx = isOwner && financial && financial.hasTransactions;

  return (
    <BottomSheet open={open} title="Archive Customer?" onClose={onCancel}>
      <div
        data-testid="customer-archive-dialog"
        className="flex flex-col gap-3.5"
      >
        <div className="flex items-start gap-2.5 rounded-lg border border-warning-border bg-warning-soft/75 p-3">
          <AlertTriangle
            size={18}
            strokeWidth={2.1}
            className="mt-0.5 shrink-0 text-warning-text"
            aria-hidden="true"
          />
          <div className="flex min-w-0 flex-col gap-1 text-[13px] leading-5 text-warning-text">
            <p className="font-semibold text-fg-primary">{displayName}</p>
            {isOwner && hasDues && (
              <p
                data-testid="archive-dialog-dues"
                className="ds-numeric font-semibold"
              >
                Outstanding balance:{" "}
                {hideAmounts
                  ? MASKED_CUSTOMER_AMOUNT
                  : formatCustomerRupees(financial.outstandingPaise)}
              </p>
            )}
            {isOwner && hasTx && (
              <p>
                This customer has existing transaction history. Balances and
                records will remain intact.
              </p>
            )}
          </div>
        </div>

        <p className="text-[13px] leading-5 text-fg-secondary">
          Archived customers are hidden from regular selection but never
          deleted. Their details, history, and balances are preserved, and you
          can restore them anytime from the Archived filter.
        </p>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <Button
            variant="outline"
            data-testid="archive-cancel-button"
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button
            variant="outline"
            data-testid="archive-confirm-button"
            onClick={() => onConfirm(customer.accountId)}
            className="border-error-border bg-error-soft text-error-text hover:border-error-solid hover:bg-error-soft/80"
          >
            Archive Customer
          </Button>
        </div>
      </div>
    </BottomSheet>
  );
}
