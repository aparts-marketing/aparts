import { ChevronRight, PlusCircle } from "lucide-react";
import { Button } from "../../../design-system";
import type {
  CustomerBillView,
  CustomerDetailsFinancials,
  CustomerDetailsTab,
  CustomerReceiptRecord,
} from "../../types/customerLedgerTypes";
import {
  formatCustomerDate,
  formatCustomerRupees,
  MASKED_CUSTOMER_AMOUNT,
} from "../../utils/customerFormatters";
import { CustomerPartThumb } from "./CustomerPartThumb";

export interface CustomerOverviewTabProps {
  financials: CustomerDetailsFinancials;
  hideAmounts?: boolean;
  onSwitchTab: (tab: CustomerDetailsTab) => void;
  onOpenBill: (bill: CustomerBillView) => void;
  onOpenReceipt: (receipt: CustomerReceiptRecord) => void;
  onAddOpeningBalance: () => void;
}

/**
 * Owner-only Overview tab:
 * Shows max 5 recent bills, recent payments, outstanding bills, and frequently
 * purchased products with View All shortcuts and optional Add Opening Balance action.
 */
export function CustomerOverviewTab({
  financials,
  hideAmounts = false,
  onSwitchTab,
  onOpenBill,
  onOpenReceipt,
  onAddOpeningBalance,
}: CustomerOverviewTabProps) {
  const money = (paise: number) =>
    hideAmounts ? MASKED_CUSTOMER_AMOUNT : formatCustomerRupees(paise);

  const recentBills = financials.bills.slice(0, 5);
  const recentPayments = financials.receipts.slice(0, 5);
  const outstandingBills = financials.bills
    .filter((b) => b.status === "posted" && b.remainingBalancePaise > 0)
    .slice(0, 5);
  const topProducts = [...financials.productHistory]
    .sort((a, b) => b.netQuantity - a.netQuantity)
    .slice(0, 5);

  return (
    <div data-testid="customer-overview-tab" className="flex flex-col gap-3.5">
      {/* Add Opening Balance prompt when customer does not have one yet */}
      {!financials.hasOpeningBalance && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-dashed border-brand-primary-border bg-brand-primary-soft/45 px-3.5 py-3">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-fg-primary">
              Pre-existing opening dues?
            </p>
            <p className="text-[12px] text-fg-secondary">
              Record what this customer owed before starting here.
            </p>
          </div>
          <Button
            variant="primary"
            data-testid="overview-add-opening-balance"
            leadingIcon={<PlusCircle aria-hidden="true" />}
            onClick={onAddOpeningBalance}
            className="shrink-0"
          >
            Add Opening Balance
          </Button>
        </div>
      )}

      {/* Outstanding Bills (max 5) */}
      {outstandingBills.length > 0 && (
        <section className="overflow-hidden rounded-lg border border-edge-subtle bg-surface">
          <div className="flex items-center justify-between gap-2 border-b border-edge-subtle px-3.5 py-2.5">
            <h3 className="text-[13px] font-semibold text-fg-primary">
              Outstanding Bills
            </h3>
            <button
              type="button"
              onClick={() => onSwitchTab("bills")}
              className="ds-focus-ring inline-flex items-center gap-0.5 rounded px-1.5 py-1 text-[12px] font-semibold text-fg-brand hover:bg-brand-primary-soft/60"
            >
              <span>View All</span>
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
          <ul className="divide-y divide-edge-subtle">
            {outstandingBills.map((b) => (
              <li key={b.id}>
                <button
                  type="button"
                  onClick={() => onOpenBill(b)}
                  className="ds-focus-ring flex min-h-touch w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-surface-subtle"
                >
                  <div className="min-w-0">
                    <p className="ds-numeric text-[13px] font-semibold text-fg-primary">
                      {b.billNumber}
                    </p>
                    <p className="ds-numeric text-[11px] text-fg-muted">
                      {formatCustomerDate(b.soldAt)} · Total{" "}
                      {money(b.netAmountPaise)}
                    </p>
                  </div>
                  <span className="ds-numeric shrink-0 text-[13px] font-bold text-warning-text">
                    {money(b.remainingBalancePaise)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Recent Bills (max 5) */}
      <section className="overflow-hidden rounded-lg border border-edge-subtle bg-surface">
        <div className="flex items-center justify-between gap-2 border-b border-edge-subtle px-3.5 py-2.5">
          <h3 className="text-[13px] font-semibold text-fg-primary">
            Recent Bills
          </h3>
          <button
            type="button"
            onClick={() => onSwitchTab("bills")}
            className="ds-focus-ring inline-flex items-center gap-0.5 rounded px-1.5 py-1 text-[12px] font-semibold text-fg-brand hover:bg-brand-primary-soft/60"
          >
            <span>View All</span>
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>
        {recentBills.length === 0 ? (
          <p className="px-3.5 py-5 text-center text-[13px] text-fg-muted">
            No bills recorded yet.
          </p>
        ) : (
          <ul className="divide-y divide-edge-subtle">
            {recentBills.map((b) => (
              <li key={b.id}>
                <button
                  type="button"
                  onClick={() => onOpenBill(b)}
                  className="ds-focus-ring flex min-h-touch w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-surface-subtle"
                >
                  <div className="min-w-0">
                    <p className="ds-numeric text-[13px] font-semibold text-fg-primary">
                      {b.billNumber}
                    </p>
                    <p className="ds-numeric text-[11px] text-fg-muted">
                      {formatCustomerDate(b.soldAt)} · {b.itemCount} items
                    </p>
                  </div>
                  <span className="ds-numeric shrink-0 text-[13px] font-semibold text-fg-primary">
                    {money(b.netAmountPaise)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Recent Payments (max 5) */}
      <section className="overflow-hidden rounded-lg border border-edge-subtle bg-surface">
        <div className="flex items-center justify-between gap-2 border-b border-edge-subtle px-3.5 py-2.5">
          <h3 className="text-[13px] font-semibold text-fg-primary">
            Recent Payments
          </h3>
          <button
            type="button"
            onClick={() => onSwitchTab("payments")}
            className="ds-focus-ring inline-flex items-center gap-0.5 rounded px-1.5 py-1 text-[12px] font-semibold text-fg-brand hover:bg-brand-primary-soft/60"
          >
            <span>View All</span>
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>
        {recentPayments.length === 0 ? (
          <p className="px-3.5 py-5 text-center text-[13px] text-fg-muted">
            No payments recorded yet.
          </p>
        ) : (
          <ul className="divide-y divide-edge-subtle">
            {recentPayments.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => onOpenReceipt(r)}
                  className="ds-focus-ring flex min-h-touch w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-surface-subtle"
                >
                  <div className="min-w-0">
                    <p className="ds-numeric text-[13px] font-semibold text-fg-primary">
                      {r.reference}
                    </p>
                    <p className="ds-numeric text-[11px] text-fg-muted">
                      {formatCustomerDate(r.receivedAt)} · {r.method}
                    </p>
                  </div>
                  <span className="ds-numeric shrink-0 text-[13px] font-semibold text-success-text">
                    {money(r.amountPaise)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Frequently Purchased Products (max 5) */}
      <section className="overflow-hidden rounded-lg border border-edge-subtle bg-surface">
        <div className="flex items-center justify-between gap-2 border-b border-edge-subtle px-3.5 py-2.5">
          <h3 className="text-[13px] font-semibold text-fg-primary">
            Frequently Purchased Products
          </h3>
          <button
            type="button"
            onClick={() => onSwitchTab("products")}
            className="ds-focus-ring inline-flex items-center gap-0.5 rounded px-1.5 py-1 text-[12px] font-semibold text-fg-brand hover:bg-brand-primary-soft/60"
          >
            <span>View All</span>
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>
        {topProducts.length === 0 ? (
          <p className="px-3.5 py-5 text-center text-[13px] text-fg-muted">
            No purchased products yet.
          </p>
        ) : (
          <ul className="divide-y divide-edge-subtle">
            {topProducts.map((p) => (
              <li key={p.sku}>
                <button
                  type="button"
                  onClick={() => onSwitchTab("products")}
                  className="ds-focus-ring flex min-h-touch w-full items-center gap-2.5 px-3.5 py-2.5 text-left hover:bg-surface-subtle"
                >
                  <CustomerPartThumb
                    photoIndex={p.photoIndex}
                    alt={p.productName}
                    size={36}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-fg-primary">
                      {p.productName}
                    </p>
                    <p className="ds-numeric text-[11px] text-fg-muted">
                      {p.sku} · {p.netQuantity} pcs · Last{" "}
                      {money(p.lastUnitPricePaise)}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
