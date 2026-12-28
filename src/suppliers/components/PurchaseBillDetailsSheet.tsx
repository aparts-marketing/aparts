import { ReceiptText, Truck, X } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Button, StatusBadge } from "../../design-system";
import { ProductThumbnail } from "../../home/ProductThumbnail";
import type {
  DerivedPurchaseBill,
  SupplierPaymentRecord,
  SupplierRecord,
} from "../types/supplier";
import {
  formatSupplierAmount,
  formatSupplierDate,
} from "../utils/supplierFormatting";

export interface PurchaseBillDetailsSheetProps {
  open: boolean;
  supplier: SupplierRecord | null;
  derived: DerivedPurchaseBill | null;
  amountsHidden: boolean;
  onSelectPayment?: (payment: SupplierPaymentRecord) => void;
  onClose: () => void;
}

export function PurchasePaymentBadge({
  status,
  isOverdue,
}: {
  status: DerivedPurchaseBill["paymentStatus"];
  isOverdue?: boolean;
}) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {status === "paid" ? (
        <StatusBadge variant="success" dot>
          Paid
        </StatusBadge>
      ) : status === "partial" ? (
        <StatusBadge variant="warning" dot>
          Partially Paid
        </StatusBadge>
      ) : (
        <StatusBadge variant="error" dot>
          Unpaid
        </StatusBadge>
      )}
      {isOverdue && <StatusBadge variant="error">Overdue</StatusBadge>}
    </span>
  );
}

/**
 * Read-only Purchase Bill Details sheet/modal.
 * Strictly separates Supplier Payable (products + supplier freight) from
 * External Carrier Transport (included only in Total Acquisition / Landed Cost).
 */
export function PurchaseBillDetailsSheet({
  open,
  supplier,
  derived,
  amountsHidden,
  onSelectPayment,
  onClose,
}: PurchaseBillDetailsSheetProps) {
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

  if (!open || !derived || !supplier || typeof document === "undefined") {
    return null;
  }

  const { bill } = derived;
  const externalFreightRows = (bill.freight ?? []).filter(
    (f) => f.payeeKind === "external_carrier",
  );
  const supplierFreightRows = (bill.freight ?? []).filter(
    (f) => f.payeeKind === "supplier",
  );

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="purchase-bill-details-title"
        data-testid="purchase-bill-details-sheet"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg sm:rounded-2xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-edge-subtle px-4 py-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-primary-soft text-fg-brand">
                <ReceiptText size={16} strokeWidth={2} aria-hidden="true" />
              </span>
              <h2
                id="purchase-bill-details-title"
                className="text-[16px] font-bold leading-5 text-fg-primary"
              >
                Bill #{bill.billRef}
              </h2>
              <PurchasePaymentBadge
                status={derived.paymentStatus}
                isOverdue={derived.isOverdue}
              />
            </div>
            <p className="mt-1 truncate text-[12px] text-fg-secondary">
              {supplier.businessName} · {formatSupplierDate(bill.billDate)}
              {bill.dueDate ? ` · Due ${formatSupplierDate(bill.dueDate)}` : ""}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close purchase bill details"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
          >
            <X size={20} strokeWidth={1.9} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
          {/* Line Items */}
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                Purchased Products ({derived.itemCount})
              </h3>
              <span className="text-[12px] text-fg-secondary">
                {derived.totalReceivedQty} pcs received
              </span>
            </div>
            <ul className="divide-y divide-edge-subtle rounded-xl border border-edge-subtle bg-surface">
              {bill.lines.map((line) => {
                const lineTotal = line.receivedQty * line.unitCostPaise;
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
                      <p className="break-words text-[13px] font-semibold leading-5 text-fg-primary">
                        {line.name}
                      </p>
                      <p className="text-[11px] text-fg-muted">{line.sku}</p>
                      <p className="ds-numeric mt-1 text-[12px] text-fg-secondary">
                        Billed: {line.billedQty} · Received: {line.receivedQty}{" "}
                        ×{" "}
                        {formatSupplierAmount(
                          line.unitCostPaise,
                          amountsHidden,
                        )}
                      </p>
                    </div>
                    <p className="ds-numeric shrink-0 text-[13px] font-semibold text-fg-primary">
                      {formatSupplierAmount(lineTotal, amountsHidden)}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Cost & Freight Separation Breakdown */}
          <section
            data-testid="bill-cost-breakdown"
            className="flex flex-col gap-2 rounded-xl border border-edge-subtle bg-surface-subtle p-3.5"
          >
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Cost &amp; Payable Breakdown
            </h3>
            <dl className="flex flex-col gap-1.5 text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-fg-secondary">Product Amount</dt>
                <dd
                  data-testid="bill-product-amount"
                  className="ds-numeric font-medium text-fg-primary"
                >
                  {formatSupplierAmount(
                    derived.productSubtotalPaise,
                    amountsHidden,
                  )}
                </dd>
              </div>
              {derived.supplierFreightPaise > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-fg-secondary">
                    Supplier Freight (on bill)
                  </dt>
                  <dd className="ds-numeric font-medium text-fg-primary">
                    {formatSupplierAmount(
                      derived.supplierFreightPaise,
                      amountsHidden,
                    )}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 border-t border-edge-subtle pt-1.5">
                <dt className="font-semibold text-fg-primary">
                  Supplier Payable
                </dt>
                <dd
                  data-testid="bill-supplier-payable"
                  className="ds-numeric font-bold text-fg-primary"
                >
                  {formatSupplierAmount(
                    derived.supplierPayablePaise,
                    amountsHidden,
                  )}
                </dd>
              </div>
              {derived.externalFreightPaise > 0 && (
                <div className="flex items-center justify-between gap-2 pt-1 text-info-text">
                  <dt className="inline-flex items-center gap-1.5">
                    <Truck size={14} strokeWidth={2} aria-hidden="true" />
                    <span>External Transport</span>
                  </dt>
                  <dd
                    data-testid="bill-external-transport"
                    className="ds-numeric font-semibold"
                  >
                    {formatSupplierAmount(
                      derived.externalFreightPaise,
                      amountsHidden,
                    )}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 border-t border-edge-subtle pt-1.5">
                <dt className="font-semibold text-fg-primary">
                  Total Acquisition Cost
                </dt>
                <dd
                  data-testid="bill-acquisition-cost"
                  className="ds-numeric font-bold text-fg-brand"
                >
                  {formatSupplierAmount(
                    derived.totalAcquisitionCostPaise,
                    amountsHidden,
                  )}
                </dd>
              </div>
              {derived.landedUnitCostPaise !== null && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-fg-secondary">
                    Landed Unit Cost ({derived.totalReceivedQty} pcs)
                  </dt>
                  <dd
                    data-testid="bill-landed-unit-cost"
                    className="ds-numeric font-semibold text-fg-primary"
                  >
                    {formatSupplierAmount(
                      derived.landedUnitCostPaise,
                      amountsHidden,
                    )}{" "}
                    / pc
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 border-t border-edge-subtle pt-1.5">
                <dt className="text-fg-secondary">Paid to Supplier</dt>
                <dd className="ds-numeric font-medium text-success-text">
                  {formatSupplierAmount(derived.paidPaise, amountsHidden)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="font-semibold text-fg-primary">Balance Due</dt>
                <dd
                  data-testid="bill-balance-due"
                  className={[
                    "ds-numeric font-bold",
                    derived.balanceDuePaise > 0
                      ? "text-warning-text"
                      : "text-success-text",
                  ].join(" ")}
                >
                  {formatSupplierAmount(derived.balanceDuePaise, amountsHidden)}
                </dd>
              </div>
            </dl>

            {externalFreightRows.length > 0 && (
              <p className="mt-1 rounded-lg border border-info-border bg-info-soft px-2.5 py-1.5 text-[11px] leading-4 text-info-text">
                External transport is paid separately to the carrier (
                {externalFreightRows.map((f) => f.payeeName).join(", ")}) and
                does not increase supplier payable.
              </p>
            )}
            {supplierFreightRows.length > 0 && (
              <p className="text-[11px] text-fg-muted">
                Supplier freight:{" "}
                {supplierFreightRows
                  .map((f) =>
                    f.notes ? `${f.payeeName} (${f.notes})` : f.payeeName,
                  )
                  .join(", ")}
              </p>
            )}
          </section>

          {/* Payment History for this Bill */}
          <section className="flex flex-col gap-2">
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Supplier Payments ({derived.payments.length})
            </h3>
            {derived.payments.length === 0 ? (
              <p className="rounded-xl border border-edge-subtle bg-surface px-3 py-3 text-[13px] text-fg-muted">
                No supplier payments recorded against this bill yet.
              </p>
            ) : (
              <ul className="divide-y divide-edge-subtle rounded-xl border border-edge-subtle bg-surface">
                {derived.payments.map((payment) => {
                  const allocated = payment.allocations
                    .filter((a) => a.purchaseId === bill.id)
                    .reduce((sum, a) => sum + a.amountPaise, 0);
                  return (
                    <li key={payment.id}>
                      <button
                        type="button"
                        disabled={!onSelectPayment}
                        onClick={() => onSelectPayment?.(payment)}
                        className="ds-focus-ring flex min-h-touch w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-surface-subtle disabled:cursor-default disabled:hover:bg-transparent"
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-fg-primary">
                            {payment.method} · {payment.reference}
                          </p>
                          <p className="text-[12px] text-fg-secondary">
                            {formatSupplierDate(payment.paymentDate)}
                            {payment.paymentTime
                              ? ` · ${payment.paymentTime}`
                              : ""}
                          </p>
                        </div>
                        <span className="ds-numeric shrink-0 text-[13px] font-semibold text-success-text">
                          {formatSupplierAmount(allocated, amountsHidden)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {bill.notes && (
            <section className="rounded-xl border border-edge-subtle bg-surface-subtle px-3 py-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                Notes
              </p>
              <p className="mt-1 whitespace-pre-line text-[13px] text-fg-secondary">
                {bill.notes}
              </p>
            </section>
          )}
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
