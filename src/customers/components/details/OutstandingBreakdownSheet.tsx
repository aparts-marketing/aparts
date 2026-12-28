import { Banknote, ChevronRight } from "lucide-react";
import { Button } from "../../../design-system";
import { BottomSheet } from "../../../layout";
import type {
  CustomerDetailsFinancials,
  OutstandingDebtItem,
} from "../../types/customerLedgerTypes";
import {
  formatCustomerDate,
  formatCustomerRupees,
  MASKED_CUSTOMER_AMOUNT,
} from "../../utils/customerFormatters";

export interface OutstandingBreakdownSheetProps {
  open: boolean;
  financials: CustomerDetailsFinancials;
  hideAmounts?: boolean;
  onClose: () => void;
  onSelectDebtItem: (item: OutstandingDebtItem) => void;
  onReceivePayment?: () => void;
}

/**
 * Oldest-first unsettled debt breakdown (opening dues, unpaid & partially paid bills).
 * Intentionally avoids "overdue" labels because no payment due date exists.
 */
export function OutstandingBreakdownSheet({
  open,
  financials,
  hideAmounts = false,
  onClose,
  onSelectDebtItem,
  onReceivePayment,
}: OutstandingBreakdownSheetProps) {
  const money = (paise: number) =>
    hideAmounts ? MASKED_CUSTOMER_AMOUNT : formatCustomerRupees(paise);

  return (
    <BottomSheet
      open={open}
      title="Outstanding Balance Breakdown"
      onClose={onClose}
    >
      <div
        data-testid="outstanding-breakdown-sheet"
        className="flex max-h-[75dvh] flex-col gap-3.5 overflow-y-auto pr-0.5"
      >
        {/* Summary Strip */}
        <dl className="grid grid-cols-2 gap-2.5 rounded-lg border border-edge-subtle bg-surface-subtle p-3 text-[12px]">
          <div>
            <dt className="text-fg-muted">Total Outstanding</dt>
            <dd className="ds-numeric text-[16px] font-bold text-warning-text">
              {money(financials.outstandingPaise)}
            </dd>
          </div>
          <div>
            <dt className="text-fg-muted">Unsettled Bills</dt>
            <dd className="ds-numeric text-[16px] font-bold text-fg-primary">
              {financials.outstandingBillCount}
            </dd>
          </div>
          <div>
            <dt className="text-fg-muted">Remaining Opening Dues</dt>
            <dd className="ds-numeric font-semibold text-fg-primary">
              {money(financials.remainingOpeningDuePaise)}
            </dd>
          </div>
          <div>
            <dt className="text-fg-muted">Oldest Outstanding</dt>
            <dd className="ds-numeric font-semibold text-fg-primary">
              {formatCustomerDate(financials.oldestOutstandingDate)}
            </dd>
          </div>
        </dl>

        {financials.outstandingItems.length === 0 ? (
          <p className="rounded-lg border border-dashed border-edge-default bg-surface-subtle px-4 py-6 text-center text-[13px] text-fg-secondary">
            No unsettled dues remaining.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle bg-surface">
            {financials.outstandingItems.map((debt) => (
              <li key={`${debt.targetType}-${debt.targetId}`}>
                <button
                  type="button"
                  data-testid={`debt-item-${debt.reference}`}
                  onClick={() => onSelectDebtItem(debt)}
                  className="ds-focus-ring flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left hover:bg-surface-subtle"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="ds-numeric text-[14px] font-semibold text-fg-primary">
                        {debt.reference}
                      </span>
                      <span className="rounded-full border border-edge-subtle bg-surface-subtle px-2 py-0.5 text-[10px] font-semibold text-fg-secondary">
                        {debt.targetType === "opening_balance"
                          ? "Opening Balance"
                          : "Bill"}
                      </span>
                    </div>
                    <p className="ds-numeric mt-0.5 text-[12px] text-fg-muted">
                      {formatCustomerDate(debt.originalDate)} ·{" "}
                      {debt.daysOutstanding} days
                    </p>
                    <p className="ds-numeric text-[11px] text-fg-secondary">
                      Original {money(debt.originalAmountPaise)} · Received{" "}
                      {money(debt.amountReceivedPaise)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="ds-numeric text-[14px] font-bold text-warning-text">
                      {money(debt.remainingPaise)}
                    </span>
                    <ChevronRight
                      size={16}
                      className="text-fg-muted"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}

        {financials.outstandingPaise > 0 && onReceivePayment && (
          <Button
            variant="primary"
            fullWidth
            data-testid="breakdown-receive-payment"
            leadingIcon={<Banknote aria-hidden="true" />}
            onClick={() => {
              onClose();
              onReceivePayment();
            }}
          >
            Receive Payment
          </Button>
        )}
      </div>
    </BottomSheet>
  );
}
