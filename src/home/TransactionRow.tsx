import { AmountDisplay } from "./AmountDisplay";
import { formatINRPaise } from "./CurrencyFormatter";
import { PaymentStatusBadge } from "./PaymentStatusBadge";
import {
  getTransactionPaymentStatus,
  getTransactionPrimaryLabel,
  getTransactionTypeLabel,
  type TransactionRecord,
} from "./recentTransactions";
import { formatTransactionTime } from "./TransactionDateFormatter";
import { TransactionTypeIcon } from "./TransactionTypeIcon";

export interface TransactionRowProps {
  transaction: TransactionRecord;
  referenceDate: Date;
  amountsHidden?: boolean;
  onSelect: (transaction: TransactionRecord) => void;
}

const statusLabelMap = {
  paid: "Paid",
  partial: "Partial",
  unpaid: "Unpaid",
} as const;

/**
 * Compact tappable transaction row with 40×40 type icon, party/bill/time
 * metadata, right-aligned INR amount, and optional payment status badge.
 * Never leaks hidden amounts via aria-label when privacy mode is active.
 */
export function TransactionRow({
  transaction,
  referenceDate,
  amountsHidden = false,
  onSelect,
}: TransactionRowProps) {
  const primaryLabel = getTransactionPrimaryLabel(transaction);
  const typeLabel = getTransactionTypeLabel(transaction);
  const paymentStatus = getTransactionPaymentStatus(transaction);
  const timeText = formatTransactionTime(transaction.occurredAt, referenceDate);

  // Split secondary metadata so the timestamp stays fully readable on narrow screens.
  const metaParts: string[] = [];
  if (primaryLabel !== typeLabel) {
    metaParts.push(typeLabel);
  }
  if (transaction.reference) {
    metaParts.push(transaction.reference);
  }
  const metaLine = metaParts.join(" · ");
  const secondaryLine = metaLine ? `${metaLine} · ${timeText}` : timeText;

  // Privacy-safe accessible label: never includes actual rupees when hidden.
  const ariaParts = [
    primaryLabel,
    secondaryLine,
    amountsHidden ? "amount hidden" : formatINRPaise(transaction.totalPaise),
  ];
  if (paymentStatus) ariaParts.push(statusLabelMap[paymentStatus]);

  return (
    <button
      type="button"
      data-testid={`transaction-row-${transaction.id}`}
      onClick={() => onSelect(transaction)}
      aria-label={ariaParts.join(", ")}
      className="ds-focus-ring flex min-h-[68px] w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle motion-reduce:transition-none sm:px-4"
    >
      <TransactionTypeIcon type={transaction.type} />

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="line-clamp-2 break-words text-[14px] font-semibold leading-[19px] text-fg-primary">
          {primaryLabel}
        </span>
        <span className="flex flex-wrap items-center gap-x-1 text-[12px] leading-4 text-fg-muted">
          {metaLine && (
            <>
              <span className="min-w-0 break-words">{metaLine}</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="ds-numeric whitespace-nowrap">{timeText}</span>
        </span>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1">
        <AmountDisplay
          paise={transaction.totalPaise}
          hidden={amountsHidden}
          data-testid={`transaction-amount-${transaction.id}`}
          className="text-[14px] font-semibold leading-[18px] text-fg-primary sm:text-[15px]"
        />
        {paymentStatus && <PaymentStatusBadge status={paymentStatus} />}
      </div>
    </button>
  );
}
