import { ArrowLeft, CheckCircle2, Info, Pencil } from "lucide-react";
import { Button, StatusBadge } from "../../design-system";
import { formatBillingPrice } from "../billingLogic";
import type {
  BillingCheckoutDraft,
  BillingCustomerRecord,
  CalculatedCheckoutSummary,
} from "../checkoutTypes";
import type { BillingDraft, UserRole } from "../types";

export interface ReviewBillViewProps {
  draft: BillingDraft;
  checkout: BillingCheckoutDraft;
  customer: BillingCustomerRecord;
  summary: CalculatedCheckoutSummary;
  role: UserRole;
  onBackToEdit: () => void;
  onConfirmEntry?: () => void;
  confirmErrors?: readonly string[];
  isConfirming?: boolean;
  stickyBottomOffsetClass?: string;
}

const METHOD_LABELS = {
  cash: "Cash",
  upi: "UPI",
  credit: "Credit",
  partial: "Partial Payment",
  mixed: "Mixed (Cash + UPI)",
} as const;

/**
 * Phase 12.2/12.3 Review Bill screen prior to atomic confirmation & invoice generation.
 */
export function ReviewBillView({
  draft,
  checkout,
  customer,
  summary,
  role,
  onBackToEdit,
  onConfirmEntry,
  confirmErrors = [],
  isConfirming = false,
  stickyBottomOffsetClass = "bottom-0",
}: ReviewBillViewProps) {
  return (
    <div
      data-testid="review-bill-view"
      className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-4 pb-28 md:px-6 md:py-5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            aria-label="Back to edit checkout"
            onClick={onBackToEdit}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md border border-edge-subtle bg-surface text-fg-primary hover:bg-surface-subtle"
          >
            <ArrowLeft size={20} strokeWidth={2} />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-[20px] font-bold leading-6 text-fg-primary">
              Review Bill
            </h1>
            <p className="text-[12px] text-fg-secondary">
              Verify customer, discounts, and payment before posting
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          leadingIcon={<Pencil />}
          onClick={onBackToEdit}
          className="min-h-touch shrink-0"
        >
          Edit
        </Button>
      </div>

      {/* Customer & Mode */}
      <section className="rounded-xl border border-edge-subtle bg-surface p-4 text-[13px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Customer
            </p>
            <p className="text-[15px] font-bold text-fg-primary">
              {customer.name}
            </p>
            <p className="text-[12px] text-fg-secondary">
              {customer.phone ? `${customer.phone} · ` : ""}
              {customer.location}
            </p>
          </div>
          <StatusBadge variant="info">
            {draft.priceMode === "retail" ? "Retail" : "Wholesale"}
          </StatusBadge>
        </div>
      </section>

      {/* Items */}
      <section className="overflow-hidden rounded-xl border border-edge-subtle bg-surface">
        <div className="flex items-center justify-between border-b border-edge-subtle px-4 py-2.5 text-[12px]">
          <span className="font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Items ({summary.itemCount})
          </span>
          <span className="text-fg-secondary">{summary.totalQuantity} pcs</span>
        </div>
        <ul className="divide-y divide-edge-subtle">
          {summary.lines.map((line) => (
            <li
              key={line.lineId}
              className="flex items-start justify-between gap-3 px-4 py-2.5 text-[13px]"
            >
              <div className="min-w-0">
                <p className="font-semibold text-fg-primary">{line.name}</p>
                <p className="ds-numeric text-[12px] text-fg-secondary">
                  {line.sku} · {line.quantity} ×{" "}
                  {formatBillingPrice(line.unitPricePaise)}
                </p>
                {line.itemDiscountPaise > 0 && (
                  <p className="ds-numeric text-[11px] text-success-text">
                    Item discount: −{formatBillingPrice(line.itemDiscountPaise)}
                  </p>
                )}
              </div>
              <span className="ds-numeric shrink-0 font-bold text-fg-primary">
                {formatBillingPrice(line.finalLinePaise)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Totals & Payment Breakdown */}
      <section className="flex flex-col gap-2 rounded-xl border border-edge-subtle bg-surface p-4 text-[13px]">
        <dl className="flex flex-col gap-1.5">
          <div className="flex justify-between">
            <dt className="text-fg-secondary">Subtotal</dt>
            <dd className="ds-numeric font-medium">
              {formatBillingPrice(summary.grossSubtotalPaise)}
            </dd>
          </div>
          {summary.itemDiscountsTotalPaise > 0 && (
            <div className="flex justify-between text-success-text">
              <dt>Item Discounts</dt>
              <dd className="ds-numeric font-medium">
                −{formatBillingPrice(summary.itemDiscountsTotalPaise)}
              </dd>
            </div>
          )}
          {summary.billDiscountPaise > 0 && (
            <div className="flex justify-between text-success-text">
              <dt>Bill Discount</dt>
              <dd className="ds-numeric font-medium">
                −{formatBillingPrice(summary.billDiscountPaise)}
              </dd>
            </div>
          )}
          <div className="flex justify-between border-t border-edge-default pt-2">
            <dt className="text-[15px] font-bold text-fg-primary">
              Grand Total
            </dt>
            <dd className="ds-numeric text-[18px] font-bold text-fg-brand">
              {formatBillingPrice(summary.grandTotalPaise)}
            </dd>
          </div>

          <div className="my-1 border-t border-edge-subtle" />

          <div className="flex justify-between">
            <dt className="text-fg-secondary">Payment Method</dt>
            <dd className="font-semibold text-fg-primary">
              {METHOD_LABELS[checkout.payment.method]}
            </dd>
          </div>
          {summary.cashReceivedPaise > 0 && (
            <div className="flex justify-between">
              <dt className="text-fg-secondary">Cash Received</dt>
              <dd className="ds-numeric font-medium">
                {formatBillingPrice(summary.cashReceivedPaise)}
              </dd>
            </div>
          )}
          {summary.upiReceivedPaise > 0 && (
            <div className="flex justify-between">
              <dt className="text-fg-secondary">
                UPI Received (Manually Confirmed)
              </dt>
              <dd className="ds-numeric font-medium">
                {formatBillingPrice(summary.upiReceivedPaise)}
              </dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="font-semibold text-fg-primary">Change to Return</dt>
            <dd className="ds-numeric font-bold text-info-text">
              {formatBillingPrice(summary.changeToReturnPaise)}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="font-semibold text-fg-primary">
              Balance Due (Credit)
            </dt>
            <dd
              className={[
                "ds-numeric font-bold",
                summary.balanceDuePaise > 0
                  ? "text-warning-text"
                  : "text-success-text",
              ].join(" ")}
            >
              {formatBillingPrice(summary.balanceDuePaise)}
            </dd>
          </div>
          {role === "owner" && !customer.isWalkIn && summary.balanceDuePaise > 0 && (
            <div className="flex justify-between border-t border-edge-subtle pt-1.5 text-[12px] text-fg-secondary">
              <dt>Projected Customer Outstanding</dt>
              <dd className="ds-numeric font-semibold text-fg-primary">
                {formatBillingPrice(summary.previousOutstandingPaise)} +{" "}
                {formatBillingPrice(summary.balanceDuePaise)} ={" "}
                <strong className="text-warning-text">
                  {formatBillingPrice(summary.projectedOutstandingPaise)}
                </strong>
              </dd>
            </div>
          )}
        </dl>
      </section>

      {confirmErrors.length > 0 && (
        <div
          role="alert"
          data-testid="review-confirm-errors"
          className="rounded-xl border border-error-border bg-error-soft px-3.5 py-2.5 text-[12px] leading-5 text-error-text"
        >
          <p className="font-bold">Could not confirm bill:</p>
          <ul className="mt-1 list-disc pl-4">
            {confirmErrors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-start gap-2 rounded-xl border border-info-border bg-info-soft px-3.5 py-2.5 text-[12px] leading-5 text-info-text">
        <Info size={16} strokeWidth={2} className="mt-0.5 shrink-0" />
        <span>
          Confirming posts an isolated DEMO invoice, records stock movements,
          updates sample customer credit balance, and clears this draft. The
          main application database is never modified.
        </span>
      </div>

      {/* Sticky Bottom Actions */}
      <div
        className={`no-print fixed inset-x-0 z-30 border-t border-edge-subtle bg-surface/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur lg:sticky lg:inset-x-auto lg:bottom-0 lg:mt-2 lg:rounded-xl lg:border ${stickyBottomOffsetClass}`}
      >
        <div className="mx-auto flex max-w-3xl gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={onBackToEdit}
            className="min-h-touch flex-1"
          >
            Back to Edit
          </Button>
          <Button
            type="button"
            variant="primary"
            leadingIcon={<CheckCircle2 />}
            disabled={!onConfirmEntry || !summary.canReview || isConfirming}
            data-testid="confirm-bill-entry-button"
            onClick={onConfirmEntry}
            className="min-h-touch flex-1"
          >
            {isConfirming ? "Confirming..." : "Confirm Bill"}
          </Button>
        </div>
      </div>
    </div>
  );
}
