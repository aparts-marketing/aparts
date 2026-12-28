import { Banknote } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "../../../design-system";
import {
  filterLedgerByDateRange,
  resolveLedgerDateRange,
} from "../../services/customerLedgerEngine";
import type {
  CustomerLedgerEntry,
  LedgerDatePreset,
} from "../../types/customerLedgerTypes";
import {
  formatCustomerDate,
  formatCustomerRupees,
  MASKED_CUSTOMER_AMOUNT,
} from "../../utils/customerFormatters";

export interface CustomerLedgerTabProps {
  entries: readonly CustomerLedgerEntry[];
  hideAmounts?: boolean;
  onOpenReceiptById?: (receiptId: string) => void;
  onReceivePayment?: () => void;
}

const DATE_PRESETS: readonly { value: LedgerDatePreset; label: string }[] = [
  { value: "all", label: "All Transactions" },
  { value: "today", label: "Today" },
  { value: "last_7_days", label: "Last 7 Days" },
  { value: "this_month", label: "This Month" },
  { value: "last_month", label: "Last Month" },
  { value: "this_fy", label: "This Financial Year" },
  { value: "custom", label: "Custom Date Range" },
];

const ENTRY_TYPE_BADGE: Record<
  CustomerLedgerEntry["type"],
  { label: string; className: string }
> = {
  opening_balance: {
    label: "Opening Balance",
    className: "border-info-border bg-info-soft text-info-text",
  },
  credit_sale: {
    label: "Sale",
    className: "border-warning-border bg-warning-soft text-warning-text",
  },
  payment_received: {
    label: "Payment",
    className: "border-success-border bg-success-soft text-success-text",
  },
  return_credit: {
    label: "Return Credit",
    className: "border-info-border bg-info-soft text-info-text",
  },
  approved_adjustment: {
    label: "Adjustment",
    className: "border-neutral-border bg-neutral-soft text-neutral-text",
  },
};

/**
 * Digital Customer Ledger — plain-language accounting view.
 *
 * - Desktop: 6-column table (Date, Description, Reference, Due Added, Amount Received, Running Balance).
 * - Mobile: compact chronological timeline cards.
 * - Date filters (including Indian FY April–March) NEVER reset running balances;
 *   period opening balance always reflects ALL prior balance-affecting transactions.
 */
export function CustomerLedgerTab({
  entries,
  hideAmounts = false,
  onOpenReceiptById,
  onReceivePayment,
}: CustomerLedgerTabProps) {
  const [preset, setPreset] = useState<LedgerDatePreset>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const money = (paise: number) =>
    hideAmounts ? MASKED_CUSTOMER_AMOUNT : formatCustomerRupees(paise);

  const range = useMemo(
    () => resolveLedgerDateRange(preset, customFrom, customTo),
    [preset, customFrom, customTo],
  );

  const period = useMemo(
    () => filterLedgerByDateRange(entries, range.fromDate, range.toDate),
    [entries, range.fromDate, range.toDate],
  );

  return (
    <div data-testid="customer-ledger-tab" className="flex flex-col gap-3">
      {/* Date Filter Controls + Optional Receive Payment CTA */}
      <div className="flex flex-col gap-2 rounded-lg border border-edge-subtle bg-surface p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] font-semibold text-fg-secondary">
              Ledger Period
            </span>
            <select
              aria-label="Select ledger period"
              data-testid="ledger-date-preset"
              value={preset}
              onChange={(e) => setPreset(e.target.value as LedgerDatePreset)}
              className="min-h-touch rounded-md border border-edge-default bg-surface px-3 text-[13px] font-medium text-fg-primary"
            >
              {DATE_PRESETS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          {onReceivePayment && (
            <Button
              variant="primary"
              data-testid="ledger-receive-payment"
              leadingIcon={<Banknote aria-hidden="true" />}
              onClick={onReceivePayment}
              className="shrink-0"
            >
              Receive Payment
            </Button>
          )}
        </div>

        {preset === "custom" && (
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-0.5 text-[11px] font-medium text-fg-muted">
              From Date
              <input
                type="date"
                data-testid="ledger-custom-from"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[11px] font-medium text-fg-muted">
              To Date
              <input
                type="date"
                data-testid="ledger-custom-to"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
              />
            </label>
          </div>
        )}
      </div>

      {/* Period Summary Strip */}
      <dl
        data-testid="ledger-period-summary"
        className="grid grid-cols-2 gap-2.5 rounded-lg border border-edge-subtle bg-surface p-3 text-[12px] sm:grid-cols-4 lg:grid-cols-5"
      >
        <div>
          <dt className="text-fg-muted">Period Opening</dt>
          <dd
            data-testid="ledger-period-opening"
            className="ds-numeric font-semibold text-fg-primary"
          >
            {money(period.openingBalancePaise)}
          </dd>
        </div>
        <div>
          <dt className="text-fg-muted">Due Added</dt>
          <dd
            data-testid="ledger-period-due"
            className="ds-numeric font-semibold text-warning-text"
          >
            {money(period.totalDueAddedPaise)}
          </dd>
        </div>
        <div>
          <dt className="text-fg-muted">Received</dt>
          <dd
            data-testid="ledger-period-received"
            className="ds-numeric font-semibold text-success-text"
          >
            {money(period.totalReceivedPaise)}
          </dd>
        </div>
        {period.totalOtherCreditsPaise > 0 && (
          <div>
            <dt className="text-fg-muted">Other Credits</dt>
            <dd
              data-testid="ledger-period-credits"
              className="ds-numeric font-semibold text-info-text"
            >
              {money(period.totalOtherCreditsPaise)}
            </dd>
          </div>
        )}
        <div>
          <dt className="text-fg-muted">Closing Balance</dt>
          <dd
            data-testid="ledger-period-closing"
            className="ds-numeric font-bold text-fg-primary"
          >
            {money(period.closingBalancePaise)}
          </dd>
        </div>
      </dl>

      {period.entries.length === 0 ? (
        <p className="rounded-lg border border-dashed border-edge-default bg-surface-subtle px-4 py-8 text-center text-[13px] text-fg-secondary">
          No ledger entries in this period.
        </p>
      ) : (
        <>
          {/* Mobile Timeline Cards */}
          <ul
            data-testid="ledger-mobile-timeline"
            className="flex flex-col gap-2 lg:hidden"
          >
            {period.entries.map((entry) => {
              const badge = ENTRY_TYPE_BADGE[entry.type];
              const isDebit = entry.dueAddedPaise > 0;
              const isReceipt = entry.amountReceivedPaise > 0;
              const canOpenReceipt =
                entry.sourceKind === "receipt" && Boolean(onOpenReceiptById);

              const cardContent = (
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={[
                          "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                          badge.className,
                        ].join(" ")}
                      >
                        {badge.label}
                      </span>
                      <span className="ds-numeric text-[11px] text-fg-muted">
                        {formatCustomerDate(entry.occurredAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-[13px] font-semibold text-fg-primary">
                      {entry.description}
                    </p>
                    <span
                      className={[
                        "ds-numeric text-[11px]",
                        canOpenReceipt
                          ? "font-semibold text-fg-brand underline underline-offset-2"
                          : "text-fg-muted",
                      ].join(" ")}
                    >
                      Ref: {entry.reference}
                    </span>
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className={[
                        "ds-numeric text-[13px] font-bold",
                        isDebit
                          ? "text-warning-text"
                          : isReceipt
                            ? "text-success-text"
                            : "text-info-text",
                      ].join(" ")}
                    >
                      {isDebit
                        ? `+${money(entry.dueAddedPaise)}`
                        : isReceipt
                          ? `-${money(entry.amountReceivedPaise)}`
                          : `-${money(entry.otherCreditPaise)}`}
                    </p>
                    <p className="ds-numeric text-[11px] font-medium text-fg-secondary">
                      Bal: {money(entry.runningBalancePaise)}
                    </p>
                  </div>
                </div>
              );

              return (
                <li
                  key={entry.id}
                  data-testid={`ledger-entry-${entry.reference}`}
                >
                  {canOpenReceipt ? (
                    <button
                      type="button"
                      onClick={() => onOpenReceiptById?.(entry.sourceId)}
                      className="ds-focus-ring flex w-full flex-col gap-1.5 rounded-lg border border-edge-subtle bg-surface p-3 text-left transition-colors hover:border-brand-primary-border hover:bg-brand-primary-soft/20"
                    >
                      {cardContent}
                    </button>
                  ) : (
                    <div className="flex flex-col gap-1.5 rounded-lg border border-edge-subtle bg-surface p-3">
                      {cardContent}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {/* Desktop 6-Column Ledger Table */}
          <div
            data-testid="ledger-desktop-table"
            className="hidden overflow-x-auto rounded-xl border border-edge-subtle bg-surface shadow-xs lg:block"
          >
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-edge-subtle bg-surface-subtle text-[12px] font-semibold text-fg-secondary">
                  <th className="px-4 py-3 whitespace-nowrap">Date</th>
                  <th className="px-3 py-3">Description</th>
                  <th className="px-3 py-3 whitespace-nowrap">Reference</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">
                    Due Added
                  </th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">
                    Amount Received
                  </th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    Running Balance
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge-subtle">
                {period.entries.map((entry) => {
                  const canOpenReceipt =
                    entry.sourceKind === "receipt" &&
                    Boolean(onOpenReceiptById);
                  return (
                    <tr
                      key={entry.id}
                      onClick={
                        canOpenReceipt
                          ? () => onOpenReceiptById?.(entry.sourceId)
                          : undefined
                      }
                      className={[
                        "hover:bg-surface-subtle/60",
                        canOpenReceipt ? "cursor-pointer" : "",
                      ].join(" ")}
                    >
                      <td className="ds-numeric px-4 py-3 whitespace-nowrap text-fg-secondary">
                        {formatCustomerDate(entry.occurredAt)}
                      </td>
                      <td className="px-3 py-3 font-medium text-fg-primary">
                        {entry.description}
                      </td>
                      <td className="ds-numeric px-3 py-3 whitespace-nowrap">
                        {canOpenReceipt ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenReceiptById?.(entry.sourceId);
                            }}
                            className="ds-focus-ring rounded font-semibold text-fg-brand hover:underline"
                          >
                            {entry.reference}
                          </button>
                        ) : (
                          <span className="text-fg-muted">
                            {entry.reference}
                          </span>
                        )}
                      </td>
                      <td className="ds-numeric px-3 py-3 text-right whitespace-nowrap font-semibold text-warning-text">
                        {entry.dueAddedPaise > 0
                          ? money(entry.dueAddedPaise)
                          : "—"}
                      </td>
                      <td className="ds-numeric px-3 py-3 text-right whitespace-nowrap font-semibold text-success-text">
                        {entry.amountReceivedPaise > 0
                          ? money(entry.amountReceivedPaise)
                          : entry.otherCreditPaise > 0
                            ? `${money(entry.otherCreditPaise)} (Cr)`
                            : "—"}
                      </td>
                      <td className="ds-numeric px-4 py-3 text-right whitespace-nowrap font-bold text-fg-primary">
                        {money(entry.runningBalancePaise)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
