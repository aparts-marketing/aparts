import { Banknote } from "lucide-react";
import { Button } from "../../../design-system";
import { BottomSheet } from "../../../layout";
import type { CustomerBillView } from "../../types/customerLedgerTypes";
import {
  formatCustomerDate,
  formatCustomerRupees,
  MASKED_CUSTOMER_AMOUNT,
} from "../../utils/customerFormatters";
import { CustomerPartThumb } from "./CustomerPartThumb";

export interface BillDetailsSheetProps {
  bill: CustomerBillView | null;
  open: boolean;
  hideAmounts?: boolean;
  onClose: () => void;
  onReceivePaymentForBill?: (bill: CustomerBillView) => void;
}

const STATUS_BADGE: Record<
  CustomerBillView["paymentStatus"],
  { label: string; className: string }
> = {
  paid: {
    label: "Paid",
    className: "border-success-border bg-success-soft text-success-text",
  },
  partially_paid: {
    label: "Partially Paid",
    className: "border-warning-border bg-warning-soft text-warning-text",
  },
  unpaid: {
    label: "Unpaid",
    className: "border-error-border bg-error-soft text-error-text",
  },
  cancelled: {
    label: "Cancelled",
    className: "border-neutral-border bg-neutral-soft text-neutral-text",
  },
};

/**
 * Read-only historical Bill Details snapshot.
 * Preserves original product names, selling prices, discounts, round-off,
 * payment receipts, and frozen customer info. Never treats unpaid debt as discount.
 */
export function BillDetailsSheet({
  bill,
  open,
  hideAmounts = false,
  onClose,
  onReceivePaymentForBill,
}: BillDetailsSheetProps) {
  if (!bill) return null;

  const money = (paise: number) =>
    hideAmounts ? MASKED_CUSTOMER_AMOUNT : formatCustomerRupees(paise);
  const badge = STATUS_BADGE[bill.paymentStatus];
  const dateObj = new Date(bill.soldAt);
  const timeStr = Number.isNaN(dateObj.getTime())
    ? ""
    : dateObj.toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
      });

  return (
    <BottomSheet
      open={open}
      title={`Bill ${bill.billNumber}`}
      onClose={onClose}
    >
      <div
        data-testid="bill-details-sheet"
        className="flex max-h-[75dvh] flex-col gap-3.5 overflow-y-auto pr-0.5 text-[13px]"
      >
        {/* Header Metadata */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-edge-subtle bg-surface-subtle p-3">
          <div>
            <p className="ds-numeric font-bold text-fg-primary">
              {bill.billNumber}
            </p>
            <p className="ds-numeric text-[12px] text-fg-secondary">
              {formatCustomerDate(bill.soldAt)}
              {timeStr ? ` · ${timeStr}` : ""} ·{" "}
              {bill.mode === "wholesale" ? "Wholesale" : "Retail"}
            </p>
          </div>
          <span
            className={[
              "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
              badge.className,
            ].join(" ")}
          >
            {badge.label}
          </span>
        </div>

        {/* Frozen Customer Snapshot */}
        <div className="rounded-lg border border-edge-subtle bg-surface p-3">
          <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Customer Snapshot
          </span>
          <p className="mt-0.5 font-semibold text-fg-primary">
            {bill.customerSnapshot.displayName}
          </p>
          <p className="ds-numeric text-[12px] text-fg-secondary">
            {[
              bill.customerSnapshot.reference,
              bill.customerSnapshot.location,
              bill.customerSnapshot.phone,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>

        {/* Line Items */}
        <div className="overflow-hidden rounded-lg border border-edge-subtle bg-surface">
          <div className="border-b border-edge-subtle bg-surface-subtle px-3 py-2 text-[12px] font-semibold text-fg-secondary">
            Items ({bill.itemCount} · Qty {bill.totalQuantity})
          </div>
          <ul className="divide-y divide-edge-subtle">
            {bill.lines.map((line, idx) => {
              const lineNet =
                line.quantity * line.unitPricePaise - line.itemDiscountPaise;
              return (
                <li
                  key={`${line.sku}-${idx}`}
                  className="flex items-start gap-2.5 p-3"
                >
                  <CustomerPartThumb
                    photoIndex={line.photoIndex}
                    alt={line.productName}
                    size={40}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-fg-primary">
                      {line.productName}
                    </p>
                    <p className="ds-numeric text-[11px] text-fg-muted">
                      {line.sku} · {line.quantity} ×{" "}
                      {money(line.unitPricePaise)}
                      {line.itemDiscountPaise > 0
                        ? ` · Disc ${money(line.itemDiscountPaise)}`
                        : ""}
                    </p>
                  </div>
                  <span className="ds-numeric shrink-0 font-semibold text-fg-primary">
                    {money(lineNet)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Reconciled Bill Breakdown */}
        <dl className="flex flex-col gap-1.5 rounded-lg border border-edge-subtle bg-surface p-3">
          <div className="flex justify-between">
            <dt className="text-fg-secondary">Items Subtotal</dt>
            <dd className="ds-numeric font-medium text-fg-primary">
              {money(bill.subtotalPaise)}
            </dd>
          </div>
          {bill.totalItemDiscountsPaise > 0 && (
            <div className="flex justify-between">
              <dt className="text-fg-secondary">Item Discounts</dt>
              <dd className="ds-numeric font-medium text-fg-primary">
                -{money(bill.totalItemDiscountsPaise)}
              </dd>
            </div>
          )}
          {bill.billDiscountPaise > 0 && (
            <div className="flex justify-between">
              <dt className="text-fg-secondary">Bill Discount</dt>
              <dd className="ds-numeric font-medium text-fg-primary">
                -{money(bill.billDiscountPaise)}
              </dd>
            </div>
          )}
          {bill.roundOffPaise !== 0 && (
            <div className="flex justify-between">
              <dt className="text-fg-secondary">Round-off</dt>
              <dd className="ds-numeric font-medium text-fg-primary">
                {bill.roundOffPaise > 0 ? "+" : ""}
                {money(bill.roundOffPaise)}
              </dd>
            </div>
          )}
          <div className="flex justify-between border-t border-edge-subtle pt-2 text-[14px]">
            <dt className="font-bold text-fg-primary">Net Bill Amount</dt>
            <dd className="ds-numeric font-bold text-fg-primary">
              {money(bill.netAmountPaise)}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-fg-secondary">Amount Received</dt>
            <dd className="ds-numeric font-semibold text-success-text">
              {money(bill.amountReceivedPaise)}
            </dd>
          </div>
          {bill.returnCreditPaise > 0 && (
            <div className="flex justify-between">
              <dt className="text-fg-secondary">Return Credit</dt>
              <dd className="ds-numeric font-semibold text-info-text">
                {money(bill.returnCreditPaise)}
              </dd>
            </div>
          )}
          <div className="flex justify-between border-t border-edge-subtle pt-2 text-[14px]">
            <dt className="font-semibold text-fg-primary">Remaining Balance</dt>
            <dd
              className={[
                "ds-numeric font-bold",
                bill.remainingBalancePaise > 0
                  ? "text-warning-text"
                  : "text-success-text",
              ].join(" ")}
            >
              {money(bill.remainingBalancePaise)}
            </dd>
          </div>
        </dl>

        {/* Payment History */}
        <div className="rounded-lg border border-edge-subtle bg-surface p-3">
          <span className="text-[12px] font-semibold text-fg-secondary">
            Payment History
          </span>
          {bill.payments.length === 0 ? (
            <p className="mt-1 text-[12px] text-fg-muted">
              No payments allocated to this bill yet.
            </p>
          ) : (
            <ul className="mt-2 flex flex-col divide-y divide-edge-subtle">
              {bill.payments.map((p) => (
                <li
                  key={`${p.receiptId}-${bill.id}`}
                  className="flex items-center justify-between gap-2 py-1.5 text-[12px]"
                >
                  <div>
                    <span className="ds-numeric font-semibold text-fg-primary">
                      {p.receiptReference}
                    </span>
                    <span className="ml-1.5 text-fg-muted">
                      {formatCustomerDate(p.receivedAt)} · {p.method}
                    </span>
                  </div>
                  <span className="ds-numeric font-semibold text-success-text">
                    {money(p.allocatedPaise)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {bill.notes && (
          <p className="rounded-md bg-surface-subtle px-3 py-2 text-[12px] text-fg-secondary">
            Note: {bill.notes}
          </p>
        )}

        {bill.status === "posted" &&
          bill.remainingBalancePaise > 0 &&
          onReceivePaymentForBill && (
            <Button
              variant="primary"
              fullWidth
              data-testid="bill-receive-payment"
              leadingIcon={<Banknote aria-hidden="true" />}
              onClick={() => {
                onClose();
                onReceivePaymentForBill(bill);
              }}
            >
              Receive Payment for {bill.billNumber}
            </Button>
          )}
      </div>
    </BottomSheet>
  );
}
