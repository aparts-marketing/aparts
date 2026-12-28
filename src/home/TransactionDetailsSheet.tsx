import { BottomSheet } from "../layout/Overlay";
import { AmountDisplay } from "./AmountDisplay";
import { PaymentStatusBadge } from "./PaymentStatusBadge";
import {
  getTransactionOutstandingPaise,
  getTransactionPaymentStatus,
  getTransactionTypeLabel,
  type TransactionRecord,
} from "./recentTransactions";
import { formatTransactionFullDateTime } from "./TransactionDateFormatter";
import { TransactionTypeIcon } from "./TransactionTypeIcon";

export interface TransactionDetailsSheetProps {
  transaction: TransactionRecord | null;
  amountsHidden?: boolean;
  onClose: () => void;
}

interface DetailRowProps {
  label: string;
  children: React.ReactNode;
}

function DetailRow({ label, children }: DetailRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <span className="text-[13px] font-medium text-fg-secondary">{label}</span>
      <span className="text-right text-[14px] font-semibold text-fg-primary">
        {children}
      </span>
    </div>
  );
}

/**
 * Compact read-only bottom sheet displaying fields relevant to the selected
 * transaction type while respecting the shared financial privacy toggle.
 * Closing via close button, backdrop, Escape, or Android/browser Back is
 * handled through the parent history-backed state.
 */
export function TransactionDetailsSheet({
  transaction,
  amountsHidden = false,
  onClose,
}: TransactionDetailsSheetProps) {
  if (!transaction) return null;

  const typeLabel = getTransactionTypeLabel(transaction);
  const paymentStatus = getTransactionPaymentStatus(transaction);
  const outstandingPaise = getTransactionOutstandingPaise(transaction);
  const isSaleOrPurchase =
    transaction.type === "sale" || transaction.type === "purchase";
  const partyLabel =
    transaction.type === "purchase" || transaction.type === "payment_made"
      ? "Supplier"
      : "Customer";
  const paidLabel = transaction.type === "purchase" ? "Paid" : "Received";
  const totalLabel =
    transaction.type === "sales_return"
      ? "Return Value"
      : transaction.type === "payment_received"
        ? "Amount Received"
        : transaction.type === "payment_made"
          ? "Amount Paid"
          : "Total Amount";

  return (
    <BottomSheet
      open={Boolean(transaction)}
      title="Transaction Details"
      onClose={onClose}
    >
      <div
        data-testid="transaction-details-sheet"
        className="flex flex-col gap-4"
      >
        {/* Header summary */}
        <div className="flex items-center justify-between gap-3 rounded-lg border border-edge-subtle bg-surface-subtle p-3">
          <div className="flex min-w-0 items-center gap-3">
            <TransactionTypeIcon type={transaction.type} />
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-[14px] font-semibold text-fg-primary">
                {typeLabel}
              </span>
              {transaction.reference && (
                <span className="ds-numeric text-[12px] font-medium text-fg-muted">
                  Ref: {transaction.reference}
                </span>
              )}
            </div>
          </div>

          {paymentStatus && <PaymentStatusBadge status={paymentStatus} />}
        </div>

        {/* Relevant read-only fields */}
        <div className="divide-y divide-edge-subtle">
          <DetailRow label="Date & Time">
            <span className="ds-numeric">
              {formatTransactionFullDateTime(transaction.occurredAt)}
            </span>
          </DetailRow>

          {transaction.partyName && (
            <DetailRow label={partyLabel}>{transaction.partyName}</DetailRow>
          )}

          <DetailRow label={totalLabel}>
            <AmountDisplay
              paise={transaction.totalPaise}
              hidden={amountsHidden}
              data-testid="detail-total-amount"
            />
          </DetailRow>

          {isSaleOrPurchase && (
            <DetailRow label={paidLabel}>
              <AmountDisplay
                paise={transaction.paidPaise ?? 0}
                hidden={amountsHidden}
                data-testid="detail-paid-amount"
              />
            </DetailRow>
          )}

          {transaction.type === "sale" && !!transaction.returnCreditPaise && (
            <DetailRow label="Return Credit">
              <AmountDisplay
                paise={transaction.returnCreditPaise}
                hidden={amountsHidden}
                data-testid="detail-return-credit"
              />
            </DetailRow>
          )}

          {isSaleOrPurchase && outstandingPaise !== null && (
            <DetailRow label="Outstanding">
              <AmountDisplay
                paise={outstandingPaise}
                hidden={amountsHidden}
                data-testid="detail-outstanding-amount"
                className={
                  outstandingPaise > 0 && !amountsHidden
                    ? "text-error-text"
                    : "text-fg-primary"
                }
              />
            </DetailRow>
          )}

          {transaction.paymentMethod && (
            <DetailRow label="Payment Method">
              {transaction.paymentMethod}
            </DetailRow>
          )}

          {paymentStatus && (
            <DetailRow label="Payment Status">
              <PaymentStatusBadge status={paymentStatus} />
            </DetailRow>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
