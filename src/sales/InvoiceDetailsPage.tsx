import {
  ArrowLeft,
  Ban,
  Copy,
  MoreVertical,
  Printer,
  Receipt,
  RotateCcw,
  Share2,
  User,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import { Button, StatusBadge } from "../design-system/components";
import { MASKED_AMOUNT, formatINRPaise } from "../home/CurrencyFormatter";
import { CancelInvoiceModal } from "./CancelInvoiceModal";
import { InvoiceActionMenu } from "./InvoiceActionMenu";
import { InvoicePrintView } from "./InvoicePrintView";
import { PaymentReceiptSheet } from "./PaymentReceiptSheet";
import { ReceivePaymentModal } from "./ReceivePaymentModal";
import {
  canAuthorizedCancelInvoice,
  canReceiveInvoicePayment,
  formatDateTimeIST,
  formatInvoiceShareText,
  getInvoicePaymentBreakdown,
} from "./salesRules";
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  RETURN_STATUS_LABELS,
  type InvoicePaymentEntry,
  type PostedInvoiceRecord,
  type ReceiveInvoicePaymentInput,
  type SalesActionCallbacks,
  type SalesPermissionRole,
} from "./types";

export interface InvoiceDetailsPageProps {
  invoice: PostedInvoiceRecord;
  role: SalesPermissionRole;
  actorName: string;
  hidden: boolean;
  callbacks?: SalesActionCallbacks;
  onReceivePayment: (
    input: ReceiveInvoicePaymentInput,
  ) =>
    | {
        ok: true;
        payment: InvoicePaymentEntry;
        updatedInvoice: PostedInvoiceRecord;
      }
    | { ok: false; error: string };
  onBack: () => void;
  onNotify: (msg: string) => void;
}

export function InvoiceDetailsPage({
  invoice,
  role,
  actorName,
  hidden,
  callbacks,
  onReceivePayment,
  onBack,
  onNotify,
}: InvoiceDetailsPageProps) {
  const [printOpen, setPrintOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [receiptPayment, setReceiptPayment] =
    useState<InvoicePaymentEntry | null>(null);

  const money = (paise: number) =>
    hidden ? MASKED_AMOUNT : formatINRPaise(paise);

  const breakdown = getInvoicePaymentBreakdown(invoice);
  const paymentVariant =
    invoice.paymentStatus === "paid"
      ? "success"
      : invoice.paymentStatus === "partial"
        ? "warning"
        : invoice.paymentStatus === "unpaid"
          ? "error"
          : "neutral";

  const canPay =
    canReceiveInvoicePayment(role) &&
    invoice.paymentStatus !== "cancelled" &&
    invoice.remainingBalancePaise > 0;

  const canCancel =
    canAuthorizedCancelInvoice(role) && invoice.paymentStatus !== "cancelled";

  const handleCopyRef = async () => {
    try {
      await navigator.clipboard.writeText(invoice.invoiceNumber);
      onNotify(`Copied ${invoice.invoiceNumber}.`);
    } catch {
      onNotify("Copy unavailable on this device.");
    }
  };

  const handleShare = async () => {
    const text = formatInvoiceShareText(invoice);
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({
          title: `Invoice ${invoice.invoiceNumber} — ${invoice.shopName || "APARTS Marketing"}`,
          text,
        });
      } else {
        await navigator.clipboard.writeText(text);
        onNotify("Invoice summary copied for sharing.");
      }
    } catch {
      // cancelled
    }
  };

  return (
    <div
      className={`mx-auto flex w-full max-w-4xl flex-col gap-3 ${canPay ? "pb-24" : "pb-10"}`}
    >
      {/* Sticky Invoice Header */}
      <div className="sticky top-0 z-20 -mx-3 flex min-h-[54px] items-center justify-between gap-2 border-b border-edge-subtle bg-surface px-2.5 py-2 md:mx-0 md:rounded-lg md:border md:px-3">
        <div className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            aria-label="Back to Sales"
            onClick={onBack}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-primary hover:bg-bg-subtle"
          >
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="ds-numeric truncate text-[16px] font-bold text-fg-primary">
                {invoice.invoiceNumber} {invoice.shopName}
              </h2>
              <StatusBadge variant={paymentVariant} dot>
                {PAYMENT_STATUS_LABELS[invoice.paymentStatus]}
              </StatusBadge>
              {invoice.returnStatus !== "none" && (
                <StatusBadge variant="info">
                  {RETURN_STATUS_LABELS[invoice.returnStatus]}
                </StatusBadge>
              )}
            </div>
            <p className="ds-numeric text-[11px] text-fg-muted">
              {formatDateTimeIST(invoice.timestamp)}
            </p>
          </div>
        </div>

        <button
          type="button"
          aria-label="Invoice actions"
          onClick={() => setMenuOpen(true)}
          className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-primary hover:bg-bg-subtle"
        >
          <MoreVertical size={20} aria-hidden="true" />
        </button>
      </div>

      {/* Compact Quick Actions Row */}
      <div className="grid grid-cols-3 gap-2">
        <Button
          variant="outline"
          leadingIcon={<Printer />}
          onClick={() => setPrintOpen(true)}
          className="!px-2 text-[13px]"
        >
          Print / PDF
        </Button>
        <Button
          variant="outline"
          leadingIcon={<Share2 />}
          onClick={handleShare}
          className="!px-2 text-[13px]"
        >
          Share
        </Button>
        <Button
          variant="outline"
          leadingIcon={<Copy />}
          onClick={handleCopyRef}
          className="!px-2 text-[13px]"
        >
          Copy Ref
        </Button>
      </div>

      {/* Cancellation Audit Banner (if cancelled) */}
      {invoice.cancellation && (
        <div
          role="note"
          className="rounded-lg border border-error-border bg-error-soft px-3.5 py-2.5 text-[12px] text-error-text"
        >
          <p className="font-bold">Cancelled · {invoice.cancellation.reason}</p>
          <p className="mt-0.5">
            Authorized by {invoice.cancellation.authorizedBy} ·{" "}
            {formatDateTimeIST(invoice.cancellation.timestamp)}. Original
            invoice preserved; payments not assumed refunded.
          </p>
        </div>
      )}

      {/* Customer & Meta Card */}
      <section className="rounded-lg border border-edge-subtle bg-surface p-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Customer
            </p>
            <p className="mt-0.5 text-[15px] font-bold text-fg-primary">
              {invoice.customerName}
            </p>
            {invoice.customerPhone && (
              <p className="ds-numeric text-[13px] text-fg-secondary">
                {invoice.customerPhone}
              </p>
            )}
            {invoice.customerLocation && (
              <p className="text-[12px] text-fg-muted">
                {invoice.customerLocation}
              </p>
            )}
          </div>
          {invoice.customerId && (
            <button
              type="button"
              onClick={() => {
                if (callbacks?.onViewCustomer) {
                  callbacks.onViewCustomer(
                    invoice.customerId ?? null,
                    invoice.customerName,
                  );
                } else {
                  onNotify("View Customer link ready for Phase 14.");
                }
              }}
              className="ds-focus-ring inline-flex min-h-touch shrink-0 items-center gap-1 rounded-md border border-edge-default px-2.5 text-[12px] font-semibold text-fg-brand hover:bg-surface-subtle"
            >
              <User size={14} aria-hidden="true" />
              <span>Customer</span>
            </button>
          )}
        </div>

        <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-edge-subtle pt-3 text-[12px]">
          <div>
            <dt className="text-fg-muted">Price Mode</dt>
            <dd className="font-semibold capitalize text-fg-primary">
              {invoice.priceMode}
            </dd>
          </div>
          <div>
            <dt className="text-fg-muted">Method</dt>
            <dd className="font-semibold text-fg-primary">
              {PAYMENT_METHOD_LABELS[invoice.paymentMethod]}
            </dd>
          </div>
          <div>
            <dt className="text-fg-muted">Recorded By</dt>
            <dd className="truncate font-semibold text-fg-primary">
              {invoice.recordedBy}
            </dd>
          </div>
        </dl>
      </section>

      {/* Purchased Products Snapshot */}
      <section className="overflow-hidden rounded-lg border border-edge-subtle bg-surface">
        <div className="border-b border-edge-subtle px-3.5 py-2.5">
          <h3 className="text-[13px] font-bold text-fg-primary">
            Purchased Items ({invoice.items.length})
          </h3>
        </div>
        <ul className="divide-y divide-edge-subtle">
          {invoice.items.map((item) => (
            <li key={item.lineId}>
              <button
                type="button"
                onClick={() => {
                  if (callbacks?.onViewProduct) {
                    callbacks.onViewProduct(item.sku);
                  } else {
                    onNotify(`Product ${item.sku} link ready.`);
                  }
                }}
                className="ds-focus-ring flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-surface-subtle/60"
              >
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-fg-primary">
                    {item.name}
                  </p>
                  <p className="ds-numeric text-[12px] text-fg-muted">
                    {item.sku} · {item.qty} {item.unit} ×{" "}
                    {money(item.unitPricePaise)}
                    {item.discountPaise > 0
                      ? ` · Disc ${money(item.discountPaise)}`
                      : ""}
                  </p>
                </div>
                <p className="ds-numeric shrink-0 text-[14px] font-bold text-fg-primary">
                  {money(item.lineTotalPaise)}
                </p>
              </button>
            </li>
          ))}
        </ul>

        {/* Complete Payment Breakdown */}
        <dl className="flex flex-col gap-1.5 border-t border-edge-subtle bg-surface-subtle px-3.5 py-3 text-[13px]">
          <div className="flex justify-between">
            <dt className="text-fg-secondary">Subtotal</dt>
            <dd className="ds-numeric font-medium text-fg-primary">
              {money(invoice.subtotalPaise)}
            </dd>
          </div>
          {invoice.billDiscountPaise > 0 && (
            <div className="flex justify-between">
              <dt className="text-fg-secondary">Bill Discount</dt>
              <dd className="ds-numeric font-medium text-fg-primary">
                -{money(invoice.billDiscountPaise)}
              </dd>
            </div>
          )}
          {invoice.roundingPaise !== 0 && (
            <div className="flex justify-between">
              <dt className="text-fg-secondary">Round-off</dt>
              <dd className="ds-numeric font-medium text-fg-primary">
                {money(invoice.roundingPaise)}
              </dd>
            </div>
          )}
          <div className="flex justify-between border-t border-edge-subtle pt-2 text-[15px] font-bold text-fg-primary">
            <dt>Original Invoice Total</dt>
            <dd className="ds-numeric">{money(invoice.grandTotalPaise)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-fg-secondary">Received at Billing</dt>
            <dd className="ds-numeric font-medium text-success-text">
              {money(breakdown.checkoutReceivedPaise)}
            </dd>
          </div>
          {breakdown.subsequentReceivedPaise > 0 && (
            <div className="flex justify-between">
              <dt className="text-fg-secondary">Subsequent Payments</dt>
              <dd className="ds-numeric font-medium text-success-text">
                {money(breakdown.subsequentReceivedPaise)}
              </dd>
            </div>
          )}
          {breakdown.returnAdjustmentsPaise > 0 && (
            <div className="flex justify-between">
              <dt className="text-fg-secondary">Return Adjustments</dt>
              <dd className="ds-numeric font-medium text-warning-text">
                -{money(breakdown.returnAdjustmentsPaise)}
              </dd>
            </div>
          )}
          <div className="flex justify-between border-t border-edge-subtle pt-2">
            <dt className="font-semibold text-fg-primary">Remaining Balance</dt>
            <dd
              className={`ds-numeric text-[15px] font-bold ${breakdown.remainingBalancePaise > 0 ? "text-error-text" : "text-fg-muted"}`}
            >
              {money(breakdown.remainingBalancePaise)}
            </dd>
          </div>
          {invoice.changeReturnedPaise > 0 && (
            <div className="flex justify-between text-[12px]">
              <dt className="text-fg-muted">Change Returned</dt>
              <dd className="ds-numeric text-fg-secondary">
                {money(invoice.changeReturnedPaise)}
              </dd>
            </div>
          )}
        </dl>
      </section>

      {/* Payment History with Receipt Preview */}
      <section className="overflow-hidden rounded-lg border border-edge-subtle bg-surface">
        <div className="border-b border-edge-subtle px-3.5 py-2.5">
          <h3 className="text-[13px] font-bold text-fg-primary">
            Payment History ({invoice.payments.length})
          </h3>
        </div>
        {invoice.payments.length === 0 ? (
          <p className="px-3.5 py-3 text-[13px] text-fg-muted">
            No payments recorded yet.
          </p>
        ) : (
          <ul className="divide-y divide-edge-subtle text-[13px]">
            {invoice.payments.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-1.5 font-semibold uppercase text-fg-primary">
                    <span>{p.method}</span>
                    <span className="rounded bg-bg-subtle px-1.5 py-0.5 text-[10px] font-semibold normal-case text-fg-muted">
                      {p.isCheckout
                        ? "Checkout"
                        : (p.receiptRef ?? "Collection")}
                    </span>
                  </p>
                  <p className="ds-numeric text-[11px] text-fg-muted">
                    {formatDateTimeIST(p.timestamp)} · {p.recordedBy}
                    {p.reference ? ` · ${p.reference}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="ds-numeric font-bold text-success-text">
                    {money(p.amountPaise)}
                  </span>
                  <button
                    type="button"
                    aria-label={`View receipt for ${p.receiptRef ?? p.id}`}
                    onClick={() => setReceiptPayment(p)}
                    className="ds-focus-ring inline-flex h-[36px] w-[36px] items-center justify-center rounded-md border border-edge-subtle text-fg-secondary hover:bg-surface-subtle"
                  >
                    <Receipt size={15} aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Return History */}
      {invoice.returns.length > 0 && (
        <section className="overflow-hidden rounded-lg border border-edge-subtle bg-surface">
          <div className="border-b border-edge-subtle px-3.5 py-2.5">
            <h3 className="text-[13px] font-bold text-fg-primary">
              Return History ({invoice.returns.length})
            </h3>
          </div>
          <ul className="divide-y divide-edge-subtle text-[13px]">
            {invoice.returns.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-fg-primary">
                    {r.returnRef} · {r.itemsSummary}
                  </p>
                  <p className="text-[11px] text-fg-muted">
                    {r.reason} · {formatDateTimeIST(r.timestamp)} ·{" "}
                    {r.recordedBy}
                  </p>
                </div>
                <p className="ds-numeric shrink-0 font-bold text-warning-text">
                  -{money(r.amountPaise)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {invoice.notes && (
        <p className="rounded-lg border border-edge-subtle bg-surface px-3.5 py-2.5 text-[13px] text-fg-secondary">
          <strong className="text-fg-primary">Notes:</strong> {invoice.notes}
        </p>
      )}

      {/* Secondary Action Buttons */}
      <div className="flex flex-wrap gap-2">
        {invoice.paymentStatus !== "cancelled" &&
          invoice.returnStatus !== "returned" && (
            <Button
              variant="outline"
              leadingIcon={<RotateCcw />}
              onClick={() => {
                if (callbacks?.onSalesReturn) {
                  callbacks.onSalesReturn(invoice);
                } else {
                  onNotify("Sales Return handoff ready for Phase 15.");
                }
              }}
            >
              Start Sales Return
            </Button>
          )}
        {canCancel && (
          <Button
            variant="outline"
            leadingIcon={<Ban />}
            onClick={() => setCancelOpen(true)}
          >
            Cancel Invoice
          </Button>
        )}
      </div>

      {/* Sticky Receive Payment CTA above bottom nav */}
      {canPay && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-edge-subtle bg-surface/95 px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] backdrop-blur md:px-4">
          <div className="mx-auto flex w-full max-w-4xl">
            <Button
              variant="primary"
              fullWidth
              leadingIcon={<Wallet />}
              onClick={() => setPayOpen(true)}
              className="!min-h-[48px]"
            >
              Receive Payment ({formatINRPaise(invoice.remainingBalancePaise)})
            </Button>
          </div>
        </div>
      )}

      {/* Modals & Sheets */}
      <InvoiceActionMenu
        invoice={menuOpen ? invoice : null}
        role={role}
        hasCustomerCallback={Boolean(callbacks?.onViewCustomer)}
        hasReturnCallback={Boolean(callbacks?.onSalesReturn)}
        hasAtomicCancel={Boolean(callbacks?.onExecuteAtomicCancel)}
        onClose={() => setMenuOpen(false)}
        onView={() => setMenuOpen(false)}
        onPrint={() => setPrintOpen(true)}
        onDownloadPdf={() => {
          onNotify("Choose 'Save as PDF' in print dialog.");
          setPrintOpen(true);
        }}
        onShare={handleShare}
        onReceivePayment={() => setPayOpen(true)}
        onViewCustomer={() => {
          if (callbacks?.onViewCustomer) {
            callbacks.onViewCustomer(
              invoice.customerId ?? null,
              invoice.customerName,
            );
          } else {
            onNotify("View Customer link ready for Phase 14.");
          }
        }}
        onStartReturn={() => {
          if (callbacks?.onSalesReturn) {
            callbacks.onSalesReturn(invoice);
          } else {
            onNotify("Sales Return handoff ready for Phase 15.");
          }
        }}
        onCancelReview={() => setCancelOpen(true)}
      />

      <ReceivePaymentModal
        invoice={payOpen ? invoice : null}
        role={role}
        actorName={actorName}
        onClose={() => setPayOpen(false)}
        onSubmit={(input) => {
          const res = onReceivePayment(input);
          if (res.ok) {
            setReceiptPayment(res.payment);
          }
          return res;
        }}
      />

      <PaymentReceiptSheet
        invoice={receiptPayment ? invoice : null}
        payment={receiptPayment}
        onClose={() => setReceiptPayment(null)}
        onNotify={onNotify}
      />

      <CancelInvoiceModal
        invoice={cancelOpen ? invoice : null}
        role={role}
        actorName={actorName}
        onExecuteAtomicCancel={callbacks?.onExecuteAtomicCancel}
        onClose={() => setCancelOpen(false)}
        onNotify={onNotify}
      />

      <InvoicePrintView
        invoice={printOpen ? invoice : null}
        onClose={() => setPrintOpen(false)}
        onNotify={onNotify}
      />
    </div>
  );
}
