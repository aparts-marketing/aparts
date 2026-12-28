import { PackageCheck, ReceiptText, Truck, Wallet, X } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Button, StatusBadge } from "../../design-system";
import { ProductThumbnail } from "../../home/ProductThumbnail";
import {
  formatSupplierAmount,
  formatSupplierDate,
} from "../../suppliers/utils/supplierFormatting";
import type { DerivedPhase11Purchase } from "../types/phase114";

export interface PostedPurchaseDetailsModalProps {
  open: boolean;
  derived: DerivedPhase11Purchase | null;
  amountsHidden: boolean;
  onReceiveGoods: (derived: DerivedPhase11Purchase) => void;
  onRecordSupplierPayment: (derived: DerivedPhase11Purchase) => void;
  onRecordCarrierPayment: (derived: DerivedPhase11Purchase) => void;
  onViewSupplier: (supplierId: string) => void;
  onViewLedger: (supplierId: string) => void;
  onClose: () => void;
}

export function ReceiptStatusBadge({
  status,
}: {
  status: DerivedPhase11Purchase["receiptStatus"];
}) {
  if (status === "received") {
    return <StatusBadge variant="success">Fully Received</StatusBadge>;
  }
  if (status === "partial") {
    return <StatusBadge variant="warning">Partially Received</StatusBadge>;
  }
  return <StatusBadge variant="neutral">Not Received</StatusBadge>;
}

export function PaymentStatusBadge({
  status,
}: {
  status: DerivedPhase11Purchase["paymentStatus"];
}) {
  if (status === "paid") {
    return <StatusBadge variant="success">Paid</StatusBadge>;
  }
  if (status === "partial") {
    return <StatusBadge variant="warning">Partially Paid</StatusBadge>;
  }
  return <StatusBadge variant="error">Unpaid</StatusBadge>;
}

/**
 * Complete Purchase Details modal/sheet (Sections A–F) with contextual actions:
 * Receive Goods, Record Supplier Payment, Record Carrier Payment, View Supplier, View Ledger.
 */
export function PostedPurchaseDetailsModal({
  open,
  derived,
  amountsHidden,
  onReceiveGoods,
  onRecordSupplierPayment,
  onRecordCarrierPayment,
  onViewSupplier,
  onViewLedger,
  onClose,
}: PostedPurchaseDetailsModalProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, open]);

  if (!open || !derived || typeof document === "undefined") return null;

  const { purchase } = derived;
  const canReceive =
    purchase.documentStatus === "posted" && derived.totalPendingQty > 0;
  const canPaySupplier =
    purchase.documentStatus === "posted" && derived.supplierBalancePaise > 0;
  const canPayCarrier =
    purchase.documentStatus === "posted" &&
    purchase.freightPayeeType === "external_carrier" &&
    derived.carrierBalancePaise > 0;

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        data-testid="posted-purchase-details-modal"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-xl sm:rounded-2xl"
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-2 border-b border-edge-subtle px-4 py-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-primary-soft text-fg-brand">
                <ReceiptText size={16} strokeWidth={2} />
              </span>
              <h2 className="text-[16px] font-bold text-fg-primary">
                Bill #{purchase.billRef}
              </h2>
              <StatusBadge variant="info">
                {purchase.documentStatus === "posted"
                  ? "Posted"
                  : purchase.documentStatus}
              </StatusBadge>
              <ReceiptStatusBadge status={derived.receiptStatus} />
              <PaymentStatusBadge status={derived.paymentStatus} />
            </div>
            <p className="mt-1 text-[12px] text-fg-secondary">
              {purchase.supplierNameSnapshot} ·{" "}
              {formatSupplierDate(purchase.billDate)} · {purchase.internalRef}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close purchase details"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle"
          >
            <X size={20} strokeWidth={1.9} />
          </button>
        </div>

        {/* Body */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
          {/* Contextual Quick Actions */}
          <div className="flex flex-wrap gap-2">
            {canReceive && (
              <Button
                type="button"
                variant="primary"
                leadingIcon={<PackageCheck />}
                data-testid="details-receive-goods"
                onClick={() => onReceiveGoods(derived)}
                className="min-h-[40px] px-3 text-[12px]"
              >
                Receive Goods
              </Button>
            )}
            {canPaySupplier && (
              <Button
                type="button"
                variant="outline"
                leadingIcon={<Wallet />}
                data-testid="details-pay-supplier"
                onClick={() => onRecordSupplierPayment(derived)}
                className="min-h-[40px] px-3 text-[12px]"
              >
                Record Supplier Payment
              </Button>
            )}
            {canPayCarrier && (
              <Button
                type="button"
                variant="outline"
                leadingIcon={<Truck />}
                data-testid="details-pay-carrier"
                onClick={() => onRecordCarrierPayment(derived)}
                className="min-h-[40px] px-3 text-[12px]"
              >
                Record Carrier Payment
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onClose();
                onViewSupplier(purchase.supplierId);
              }}
              className="min-h-[40px] px-3 text-[12px]"
            >
              View Supplier
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onClose();
                onViewLedger(purchase.supplierId);
              }}
              className="min-h-[40px] px-3 text-[12px]"
            >
              View Ledger
            </Button>
          </div>

          {/* B. Products */}
          <section className="flex flex-col gap-2">
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Products ({purchase.lines.length}) · Billed{" "}
              {derived.totalBilledQty} · Received {derived.totalReceivedQty} ·
              Pending {derived.totalPendingQty}
            </h3>
            <ul className="divide-y divide-edge-subtle rounded-xl border border-edge-subtle">
              {purchase.lines.map((line) => {
                const pending = Math.max(0, line.billedQty - line.receivedQty);
                return (
                  <li key={line.id} className="flex items-start gap-3 p-3">
                    <ProductThumbnail
                      photo={
                        typeof line.photoIndex === "number"
                          ? line.photoIndex
                          : null
                      }
                      size={48}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[13px] font-semibold text-fg-primary">
                        {line.productName}
                      </p>
                      <p className="text-[11px] text-fg-muted">
                        {line.productSku}
                      </p>
                      <p className="ds-numeric mt-0.5 text-[12px] text-fg-secondary">
                        Billed: {line.billedQty} · Rec: {line.receivedQty} ·
                        Pending:{" "}
                        <strong
                          className={
                            pending > 0
                              ? "text-warning-text"
                              : "text-success-text"
                          }
                        >
                          {pending}
                        </strong>
                      </p>
                      <p className="ds-numeric text-[11px] text-fg-muted">
                        Rate:{" "}
                        {formatSupplierAmount(
                          line.unitRatePaise,
                          amountsHidden,
                        )}{" "}
                        · Landed:{" "}
                        {formatSupplierAmount(
                          line.landedUnitCostPaise,
                          amountsHidden,
                        )}
                        /pc
                      </p>
                    </div>
                    <span className="ds-numeric shrink-0 text-[13px] font-bold text-fg-primary">
                      {formatSupplierAmount(
                        line.lineSubtotalPaise,
                        amountsHidden,
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* C & F. Cost Breakdown + Outstanding Summary */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <section className="rounded-xl border border-edge-subtle bg-surface-subtle p-3.5 text-[12px]">
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                Cost Breakdown
              </h3>
              <dl className="flex flex-col gap-1">
                <div className="flex justify-between">
                  <dt className="text-fg-secondary">Product Subtotal</dt>
                  <dd className="ds-numeric font-medium">
                    {formatSupplierAmount(
                      purchase.productSubtotalPaise,
                      amountsHidden,
                    )}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-fg-secondary">
                    Freight (
                    {purchase.freightPayeeType === "external_carrier"
                      ? "External Carrier"
                      : purchase.freightPayeeType === "supplier"
                        ? "Supplier"
                        : "None"}
                    )
                  </dt>
                  <dd className="ds-numeric font-medium">
                    {formatSupplierAmount(
                      purchase.transportationPaise,
                      amountsHidden,
                    )}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-edge-subtle pt-1 font-bold text-fg-brand">
                  <dt>Total Acquisition Cost</dt>
                  <dd className="ds-numeric">
                    {formatSupplierAmount(
                      purchase.totalAcquisitionCostPaise,
                      amountsHidden,
                    )}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="rounded-xl border border-edge-subtle bg-surface-subtle p-3.5 text-[12px]">
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                Outstanding Summary
              </h3>
              <dl className="flex flex-col gap-1">
                <div className="flex justify-between">
                  <dt className="text-fg-secondary">Supplier Balance</dt>
                  <dd
                    data-testid="details-supplier-balance"
                    className="ds-numeric font-bold text-warning-text"
                  >
                    {formatSupplierAmount(
                      derived.supplierBalancePaise,
                      amountsHidden,
                    )}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-fg-secondary">Carrier Balance</dt>
                  <dd
                    data-testid="details-carrier-balance"
                    className="ds-numeric font-bold text-info-text"
                  >
                    {formatSupplierAmount(
                      derived.carrierBalancePaise,
                      amountsHidden,
                    )}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-edge-subtle pt-1 font-bold text-fg-primary">
                  <dt>Total Outstanding</dt>
                  <dd className="ds-numeric">
                    {formatSupplierAmount(
                      derived.totalOutstandingPaise,
                      amountsHidden,
                    )}
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          {/* D. Goods Receipt History */}
          <section className="flex flex-col gap-1.5">
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Goods Receipt History ({derived.receipts.length})
            </h3>
            {derived.receipts.length === 0 ? (
              <p className="rounded-lg border border-edge-subtle px-3 py-2.5 text-[12px] text-fg-muted">
                No goods received yet.
              </p>
            ) : (
              <ul className="divide-y divide-edge-subtle rounded-xl border border-edge-subtle text-[12px]">
                {derived.receipts.map((rec) => (
                  <li key={rec.id} className="px-3 py-2.5">
                    <div className="flex justify-between font-semibold text-fg-primary">
                      <span>{rec.receiptRef}</span>
                      <span className="ds-numeric text-success-text">
                        +{rec.lines.reduce((s, l) => s + l.receivedQty, 0)} pcs
                      </span>
                    </div>
                    <p className="text-fg-secondary">
                      {formatSupplierDate(rec.receiptDate)} · {rec.actor}
                      {rec.notes ? ` · ${rec.notes}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* E. Payment History (Supplier & Carrier clearly labeled!) */}
          <section className="flex flex-col gap-1.5">
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Payment History (
              {derived.supplierPayments.length + derived.carrierPayments.length}
              )
            </h3>
            {derived.supplierPayments.length === 0 &&
            derived.carrierPayments.length === 0 ? (
              <p className="rounded-lg border border-edge-subtle px-3 py-2.5 text-[12px] text-fg-muted">
                No payments recorded against this purchase yet.
              </p>
            ) : (
              <ul className="divide-y divide-edge-subtle rounded-xl border border-edge-subtle text-[12px]">
                {derived.supplierPayments.map((p) => {
                  const alloc = p.allocations
                    .filter((a) => a.purchaseId === purchase.id)
                    .reduce((s, a) => s + a.amountPaise, 0);
                  return (
                    <li
                      key={p.id}
                      className="flex items-center justify-between gap-2 px-3 py-2.5"
                    >
                      <div>
                        <p className="font-semibold text-fg-primary">
                          Supplier · {p.method} · {p.reference}
                        </p>
                        <p className="text-fg-secondary">
                          {formatSupplierDate(p.paymentDate)}
                        </p>
                      </div>
                      <span className="ds-numeric font-bold text-success-text">
                        {formatSupplierAmount(alloc, amountsHidden)}
                      </span>
                    </li>
                  );
                })}
                {derived.carrierPayments.map((cp) => (
                  <li
                    key={cp.id}
                    className="flex items-center justify-between gap-2 bg-info-soft/40 px-3 py-2.5"
                  >
                    <div>
                      <p className="font-semibold text-info-text">
                        Carrier ({cp.carrierName}) · {cp.method} ·{" "}
                        {cp.reference}
                      </p>
                      <p className="text-fg-secondary">
                        {formatSupplierDate(cp.paymentDate)}
                      </p>
                    </div>
                    <span className="ds-numeric font-bold text-info-text">
                      {formatSupplierAmount(cp.amountPaise, amountsHidden)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="flex shrink-0 items-center justify-end border-t border-edge-subtle px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="min-h-touch w-full sm:w-auto sm:min-w-[120px]"
          >
            Close
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
