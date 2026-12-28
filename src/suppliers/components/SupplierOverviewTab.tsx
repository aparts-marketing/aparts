import { ChevronRight } from "lucide-react";
import { ProductThumbnail } from "../../home/ProductThumbnail";
import type {
  DerivedPurchaseBill,
  FrequentSupplierProduct,
  OutstandingBillRow,
  SupplierDetailsTab,
  SupplierPaymentRecord,
} from "../types/supplier";
import {
  formatSupplierAmount,
  formatSupplierDate,
} from "../utils/supplierFormatting";
import { PurchasePaymentBadge } from "./PurchaseBillDetailsSheet";

export interface SupplierOverviewTabProps {
  recentPurchases: readonly DerivedPurchaseBill[];
  recentPayments: readonly SupplierPaymentRecord[];
  pendingBills: readonly OutstandingBillRow[];
  frequentProducts: readonly FrequentSupplierProduct[];
  amountsHidden: boolean;
  onNavigateTab: (tab: SupplierDetailsTab) => void;
  onSelectBill: (derived: DerivedPurchaseBill) => void;
  onSelectPayment: (payment: SupplierPaymentRecord) => void;
  onOpenOutstandingBreakdown: () => void;
}

export function SupplierOverviewTab({
  recentPurchases,
  recentPayments,
  pendingBills,
  frequentProducts,
  amountsHidden,
  onNavigateTab,
  onSelectBill,
  onSelectPayment,
  onOpenOutstandingBreakdown,
}: SupplierOverviewTabProps) {
  const hasAnyTransactions =
    recentPurchases.length > 0 || recentPayments.length > 0;

  if (!hasAnyTransactions) {
    return (
      <div
        data-testid="supplier-overview-empty"
        className="rounded-xl border border-edge-subtle bg-surface px-4 py-10 text-center"
      >
        <p className="text-[15px] font-semibold text-fg-primary">
          No transactions yet
        </p>
        <p className="mt-1 text-[13px] text-fg-secondary">
          Purchase bills and supplier payments will appear here once recorded.
        </p>
      </div>
    );
  }

  const latestPurchase = recentPurchases[0];
  const latestPayment = recentPayments[0];
  const lastTx =
    latestPurchase && latestPayment
      ? latestPurchase.bill.billDate >= latestPayment.paymentDate
        ? {
            label: `Purchase · Bill #${latestPurchase.bill.billRef}`,
            date: latestPurchase.bill.billDate,
            amountPaise: latestPurchase.supplierPayablePaise,
          }
        : {
            label: `Payment · ${latestPayment.method}`,
            date: latestPayment.paymentDate,
            amountPaise: latestPayment.amountPaise,
          }
      : latestPurchase
        ? {
            label: `Purchase · Bill #${latestPurchase.bill.billRef}`,
            date: latestPurchase.bill.billDate,
            amountPaise: latestPurchase.supplierPayablePaise,
          }
        : latestPayment
          ? {
              label: `Payment · ${latestPayment.method}`,
              date: latestPayment.paymentDate,
              amountPaise: latestPayment.amountPaise,
            }
          : null;

  return (
    <div data-testid="supplier-overview-tab" className="flex flex-col gap-4">
      {lastTx && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-edge-subtle bg-surface px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Last Transaction
            </p>
            <p className="truncate text-[13px] font-medium text-fg-primary">
              {lastTx.label}
            </p>
          </div>
          <div className="text-right">
            <p className="ds-numeric text-[14px] font-bold text-fg-primary">
              {formatSupplierAmount(lastTx.amountPaise, amountsHidden)}
            </p>
            <p className="text-[11px] text-fg-muted">
              {formatSupplierDate(lastTx.date)}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Pending Bills */}
        <section className="overflow-hidden rounded-xl border border-edge-subtle bg-surface">
          <div className="flex items-center justify-between gap-2 border-b border-edge-subtle px-3.5 py-2.5">
            <h3 className="text-[13px] font-semibold text-fg-primary">
              Pending Purchase Bills
            </h3>
            {pendingBills.length > 0 && (
              <button
                type="button"
                onClick={onOpenOutstandingBreakdown}
                className="ds-focus-ring inline-flex min-h-[34px] items-center gap-0.5 rounded px-1.5 text-[12px] font-semibold text-fg-brand hover:underline"
              >
                <span>View All</span>
                <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>
          {pendingBills.length === 0 ? (
            <p className="px-3.5 py-5 text-[13px] text-fg-muted">
              No pending purchase bills.
            </p>
          ) : (
            <ul className="divide-y divide-edge-subtle">
              {pendingBills.slice(0, 5).map(({ derived, isOverdue }) => (
                <li key={derived.bill.id}>
                  <button
                    type="button"
                    onClick={() => onSelectBill(derived)}
                    className="ds-focus-ring flex min-h-touch w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-surface-subtle"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-fg-primary">
                        Bill #{derived.bill.billRef}
                      </p>
                      <p className="mt-0.5 text-[12px] text-fg-secondary">
                        {formatSupplierDate(derived.bill.billDate)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-0.5">
                      <span className="ds-numeric text-[13px] font-bold text-warning-text">
                        {formatSupplierAmount(
                          derived.balanceDuePaise,
                          amountsHidden,
                        )}
                      </span>
                      <PurchasePaymentBadge
                        status={derived.paymentStatus}
                        isOverdue={isOverdue}
                      />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Purchases */}
        <section className="overflow-hidden rounded-xl border border-edge-subtle bg-surface">
          <div className="flex items-center justify-between gap-2 border-b border-edge-subtle px-3.5 py-2.5">
            <h3 className="text-[13px] font-semibold text-fg-primary">
              Recent Purchases
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab("purchases")}
              className="ds-focus-ring inline-flex min-h-[34px] items-center gap-0.5 rounded px-1.5 text-[12px] font-semibold text-fg-brand hover:underline"
            >
              <span>View All</span>
              <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          {recentPurchases.length === 0 ? (
            <p className="px-3.5 py-5 text-[13px] text-fg-muted">
              No purchases recorded.
            </p>
          ) : (
            <ul className="divide-y divide-edge-subtle">
              {recentPurchases.slice(0, 5).map((derived) => (
                <li key={derived.bill.id}>
                  <button
                    type="button"
                    onClick={() => onSelectBill(derived)}
                    className="ds-focus-ring flex min-h-touch w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-surface-subtle"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-fg-primary">
                        Bill #{derived.bill.billRef}
                      </p>
                      <p className="text-[12px] text-fg-secondary">
                        {formatSupplierDate(derived.bill.billDate)} ·{" "}
                        {derived.itemCount}{" "}
                        {derived.itemCount === 1 ? "item" : "items"}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="ds-numeric text-[13px] font-semibold text-fg-primary">
                        {formatSupplierAmount(
                          derived.supplierPayablePaise,
                          amountsHidden,
                        )}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Payments */}
        <section className="overflow-hidden rounded-xl border border-edge-subtle bg-surface">
          <div className="flex items-center justify-between gap-2 border-b border-edge-subtle px-3.5 py-2.5">
            <h3 className="text-[13px] font-semibold text-fg-primary">
              Recent Payments
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab("payments")}
              className="ds-focus-ring inline-flex min-h-[34px] items-center gap-0.5 rounded px-1.5 text-[12px] font-semibold text-fg-brand hover:underline"
            >
              <span>View All</span>
              <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          {recentPayments.length === 0 ? (
            <p className="px-3.5 py-5 text-[13px] text-fg-muted">
              No payments recorded yet.
            </p>
          ) : (
            <ul className="divide-y divide-edge-subtle">
              {recentPayments.slice(0, 5).map((payment) => (
                <li key={payment.id}>
                  <button
                    type="button"
                    onClick={() => onSelectPayment(payment)}
                    className="ds-focus-ring flex min-h-touch w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-surface-subtle"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-fg-primary">
                        {payment.method} · {payment.reference}
                      </p>
                      <p className="text-[12px] text-fg-secondary">
                        {formatSupplierDate(payment.paymentDate)}
                      </p>
                    </div>
                    <span className="ds-numeric shrink-0 text-[13px] font-semibold text-success-text">
                      {formatSupplierAmount(payment.amountPaise, amountsHidden)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Frequently Purchased Products */}
        <section className="overflow-hidden rounded-xl border border-edge-subtle bg-surface">
          <div className="flex items-center justify-between gap-2 border-b border-edge-subtle px-3.5 py-2.5">
            <h3 className="text-[13px] font-semibold text-fg-primary">
              Frequently Purchased Products
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab("purchases")}
              className="ds-focus-ring inline-flex min-h-[34px] items-center gap-0.5 rounded px-1.5 text-[12px] font-semibold text-fg-brand hover:underline"
            >
              <span>View All</span>
              <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          {frequentProducts.length === 0 ? (
            <p className="px-3.5 py-5 text-[13px] text-fg-muted">
              No product history yet.
            </p>
          ) : (
            <ul className="divide-y divide-edge-subtle">
              {frequentProducts.slice(0, 5).map((prod) => (
                <li
                  key={prod.sku}
                  className="flex items-center gap-3 px-3.5 py-2.5"
                >
                  <ProductThumbnail
                    photo={
                      typeof prod.photoIndex === "number"
                        ? prod.photoIndex
                        : null
                    }
                    size={48}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-fg-primary">
                      {prod.name}
                    </p>
                    <p className="text-[12px] text-fg-secondary">
                      {prod.sku} · {prod.totalQty} pcs across {prod.billCount}{" "}
                      {prod.billCount === 1 ? "bill" : "bills"}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="ds-numeric text-[12px] font-semibold text-fg-primary">
                      {formatSupplierAmount(
                        prod.lastUnitCostPaise,
                        amountsHidden,
                      )}
                    </p>
                    <p className="text-[11px] text-fg-muted">Last / pc</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
