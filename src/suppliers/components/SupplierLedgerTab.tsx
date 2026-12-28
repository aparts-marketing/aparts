import { useMemo, useState } from "react";
import type {
  DerivedPurchaseBill,
  LedgerDatePreset,
  SupplierLedgerEntry,
  SupplierPaymentRecord,
  SupplierPurchaseBill,
} from "../types/supplier";
import {
  formatSupplierAmount,
  formatSupplierDate,
} from "../utils/supplierFormatting";
import {
  buildSupplierLedger,
  resolveLedgerDateRange,
} from "../utils/supplierLedger";

export interface SupplierLedgerTabProps {
  supplierId: string;
  bills: readonly SupplierPurchaseBill[];
  payments: readonly SupplierPaymentRecord[];
  derivedBillsById: ReadonlyMap<string, DerivedPurchaseBill>;
  amountsHidden: boolean;
  onSelectBill: (derived: DerivedPurchaseBill) => void;
  onSelectPayment: (payment: SupplierPaymentRecord) => void;
}

const PRESETS: readonly { value: LedgerDatePreset; label: string }[] = [
  { value: "all", label: "All Transactions" },
  { value: "today", label: "Today" },
  { value: "last_7_days", label: "Last 7 Days" },
  { value: "this_month", label: "This Month" },
  { value: "last_month", label: "Last Month" },
  { value: "custom", label: "Custom Range" },
];

function formatRunningBalance(
  balancePaise: number,
  amountsHidden: boolean,
): { text: string; toneClass: string } {
  if (balancePaise < 0) {
    return {
      text: `${formatSupplierAmount(-balancePaise, amountsHidden)} Cr`,
      toneClass: "text-info-text",
    };
  }
  if (balancePaise === 0) {
    return {
      text: formatSupplierAmount(0, amountsHidden),
      toneClass: "text-success-text",
    };
  }
  return {
    text: formatSupplierAmount(balancePaise, amountsHidden),
    toneClass: "text-fg-primary",
  };
}

/**
 * Plain-language running-balance supplier ledger.
 * Uses compact transaction timeline on mobile and aligned financial table on desktop.
 * Preserves accurate Opening Balance from all prior transactions when date-filtered.
 */
export function SupplierLedgerTab({
  supplierId,
  bills,
  payments,
  derivedBillsById,
  amountsHidden,
  onSelectBill,
  onSelectPayment,
}: SupplierLedgerTabProps) {
  const [preset, setPreset] = useState<LedgerDatePreset>("all");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  const ledger = useMemo(() => {
    const range = resolveLedgerDateRange(preset, customStart, customEnd);
    return buildSupplierLedger(supplierId, bills, payments, range);
  }, [bills, customEnd, customStart, payments, preset, supplierId]);

  const isFiltered =
    ledger.dateRange.start !== null || ledger.dateRange.end !== null;

  const openEntry = (entry: SupplierLedgerEntry) => {
    if (entry.kind === "purchase") {
      const target = derivedBillsById.get(entry.sourceId);
      if (target) onSelectBill(target);
    } else {
      const target = payments.find((p) => p.id === entry.sourceId);
      if (target) onSelectPayment(target);
    }
  };

  if (bills.length === 0 && payments.length === 0) {
    return (
      <div
        data-testid="supplier-ledger-empty"
        className="rounded-xl border border-edge-subtle bg-surface px-4 py-10 text-center"
      >
        <p className="text-[15px] font-semibold text-fg-primary">
          No ledger transactions yet
        </p>
        <p className="mt-1 text-[13px] text-fg-secondary">
          Running balance entries will appear here once purchases or payments
          are recorded.
        </p>
      </div>
    );
  }

  const opening = formatRunningBalance(
    ledger.openingBalancePaise,
    amountsHidden,
  );
  const closing = formatRunningBalance(
    ledger.closingBalancePaise,
    amountsHidden,
  );

  return (
    <div data-testid="supplier-ledger-tab" className="flex flex-col gap-3">
      {/* Date Filter Bar */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-3">
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Ledger date range"
        >
          {PRESETS.map((opt) => {
            const active = preset === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                data-testid={`ledger-preset-${opt.value}`}
                onClick={() => setPreset(opt.value)}
                className={[
                  "ds-focus-ring inline-flex min-h-[36px] items-center rounded-full border px-3 text-[12px] font-semibold transition-colors",
                  active
                    ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                    : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle",
                ].join(" ")}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {preset === "custom" && (
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-[11px] font-medium text-fg-muted">
              <span>From Date</span>
              <input
                type="date"
                data-testid="ledger-custom-start"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="ds-focus-ring min-h-[40px] w-full rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-medium text-fg-muted">
              <span>To Date</span>
              <input
                type="date"
                data-testid="ledger-custom-end"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="ds-focus-ring min-h-[40px] w-full rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
              />
            </label>
          </div>
        )}

        {/* Opening / Period / Closing Compact Strip */}
        <div className="grid grid-cols-2 gap-2 border-t border-edge-subtle pt-2.5 text-[12px] sm:grid-cols-4">
          <div>
            <p className="text-fg-muted">Opening Balance</p>
            <p
              data-testid="ledger-opening-balance"
              className={`ds-numeric font-semibold ${opening.toneClass}`}
            >
              {opening.text}
            </p>
          </div>
          <div>
            <p className="text-fg-muted">Due Added</p>
            <p className="ds-numeric font-semibold text-warning-text">
              {formatSupplierAmount(ledger.periodDueAddedPaise, amountsHidden)}
            </p>
          </div>
          <div>
            <p className="text-fg-muted">Paid</p>
            <p className="ds-numeric font-semibold text-success-text">
              {formatSupplierAmount(ledger.periodPaidPaise, amountsHidden)}
            </p>
          </div>
          <div>
            <p className="text-fg-muted">Closing Balance</p>
            <p
              data-testid="ledger-closing-balance"
              className={`ds-numeric font-bold ${closing.toneClass}`}
            >
              {closing.text}
            </p>
          </div>
        </div>
      </div>

      {/* Mobile Compact Timeline (< md) */}
      <div
        data-testid="ledger-mobile-timeline"
        className="flex flex-col gap-2 md:hidden"
      >
        {isFiltered && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-edge-default bg-surface-subtle px-3.5 py-2.5 text-[13px]">
            <span className="font-semibold text-fg-secondary">
              Opening Balance
            </span>
            <span className={`ds-numeric font-bold ${opening.toneClass}`}>
              {opening.text}
            </span>
          </div>
        )}

        {ledger.entries.length === 0 ? (
          <p className="rounded-xl border border-edge-subtle bg-surface px-4 py-6 text-center text-[13px] text-fg-secondary">
            No transactions in the selected date range.
          </p>
        ) : (
          ledger.entries.map((entry) => {
            const bal = formatRunningBalance(
              entry.runningBalancePaise,
              amountsHidden,
            );
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => openEntry(entry)}
                className="ds-focus-ring flex w-full flex-col gap-1.5 rounded-xl border border-edge-subtle bg-surface p-3 text-left transition-colors hover:border-edge-default"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-fg-muted">
                      {formatSupplierDate(entry.date)}
                    </p>
                    <p className="break-words text-[13px] font-semibold text-fg-primary">
                      {entry.description}
                    </p>
                    <p className="ds-numeric text-[11px] text-fg-secondary">
                      Ref: {entry.reference}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    {entry.dueAddedPaise > 0 ? (
                      <p className="ds-numeric text-[13px] font-semibold text-warning-text">
                        +
                        {formatSupplierAmount(
                          entry.dueAddedPaise,
                          amountsHidden,
                        )}
                      </p>
                    ) : (
                      <p className="ds-numeric text-[13px] font-semibold text-success-text">
                        −
                        {formatSupplierAmount(
                          entry.dueReducedPaise,
                          amountsHidden,
                        )}
                      </p>
                    )}
                    <p
                      className={`ds-numeric mt-0.5 text-[12px] font-bold ${bal.toneClass}`}
                    >
                      Bal: {bal.text}
                    </p>
                  </div>
                </div>
              </button>
            );
          })
        )}

        <div className="flex items-center justify-between gap-2 rounded-xl border border-brand-primary-border bg-brand-primary-soft/50 px-3.5 py-2.5 text-[13px]">
          <span className="font-semibold text-fg-primary">Closing Balance</span>
          <span className={`ds-numeric font-bold ${closing.toneClass}`}>
            {closing.text}
          </span>
        </div>
      </div>

      {/* Desktop Aligned Financial Table (md+) */}
      <div
        data-testid="ledger-desktop-table"
        className="hidden overflow-hidden rounded-xl border border-edge-subtle bg-surface md:block"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-edge-subtle bg-surface-subtle text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                <th className="py-3 pl-4 pr-3">Date</th>
                <th className="px-3 py-3">Description</th>
                <th className="px-3 py-3">Reference</th>
                <th className="px-3 py-3 text-right">Purchase / Due Added</th>
                <th className="px-3 py-3 text-right">Payment / Due Reduced</th>
                <th className="py-3 pl-3 pr-4 text-right">Running Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge-subtle">
              {isFiltered && (
                <tr className="bg-surface-subtle/60 font-semibold">
                  <td className="py-2.5 pl-4 pr-3 text-fg-secondary">
                    {ledger.dateRange.start
                      ? formatSupplierDate(ledger.dateRange.start)
                      : "Start"}
                  </td>
                  <td colSpan={4} className="px-3 py-2.5 text-fg-secondary">
                    Opening Balance (before selected range)
                  </td>
                  <td
                    className={`ds-numeric py-2.5 pl-3 pr-4 text-right ${opening.toneClass}`}
                  >
                    {opening.text}
                  </td>
                </tr>
              )}

              {ledger.entries.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-fg-secondary"
                  >
                    No transactions in the selected date range.
                  </td>
                </tr>
              ) : (
                ledger.entries.map((entry) => {
                  const bal = formatRunningBalance(
                    entry.runningBalancePaise,
                    amountsHidden,
                  );
                  return (
                    <tr
                      key={entry.id}
                      onClick={() => openEntry(entry)}
                      className="cursor-pointer transition-colors hover:bg-surface-subtle/70"
                    >
                      <td className="whitespace-nowrap py-3 pl-4 pr-3 text-fg-secondary">
                        {formatSupplierDate(entry.date)}
                      </td>
                      <td className="px-3 py-3 font-medium text-fg-primary">
                        {entry.description}
                      </td>
                      <td className="ds-numeric whitespace-nowrap px-3 py-3 text-fg-secondary">
                        {entry.reference}
                      </td>
                      <td className="ds-numeric whitespace-nowrap px-3 py-3 text-right font-semibold text-warning-text">
                        {entry.dueAddedPaise > 0
                          ? formatSupplierAmount(
                              entry.dueAddedPaise,
                              amountsHidden,
                            )
                          : "—"}
                      </td>
                      <td className="ds-numeric whitespace-nowrap px-3 py-3 text-right font-semibold text-success-text">
                        {entry.dueReducedPaise > 0
                          ? formatSupplierAmount(
                              entry.dueReducedPaise,
                              amountsHidden,
                            )
                          : "—"}
                      </td>
                      <td
                        className={`ds-numeric whitespace-nowrap py-3 pl-3 pr-4 text-right font-bold ${bal.toneClass}`}
                      >
                        {bal.text}
                      </td>
                    </tr>
                  );
                })
              )}

              <tr className="border-t-2 border-edge-default bg-brand-primary-soft/40 font-bold">
                <td colSpan={5} className="py-3 pl-4 pr-3 text-fg-primary">
                  Closing Balance
                </td>
                <td
                  className={`ds-numeric py-3 pl-3 pr-4 text-right ${closing.toneClass}`}
                >
                  {closing.text}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-[11px] text-fg-muted">
        Amounts marked &ldquo;Cr&rdquo; indicate an advance credit owed to your
        shop by this supplier. External carrier freight payments are tracked
        separately and never appear in this ledger.
      </p>
    </div>
  );
}
