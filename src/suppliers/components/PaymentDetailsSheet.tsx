import { ArrowUpRight, Wallet, X } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Button, StatusBadge } from "../../design-system";
import type {
  DerivedPurchaseBill,
  SupplierPaymentRecord,
  SupplierRecord,
} from "../types/supplier";
import {
  formatSupplierAmount,
  formatSupplierDate,
} from "../utils/supplierFormatting";

export interface PaymentDetailsSheetProps {
  open: boolean;
  supplier: SupplierRecord | null;
  payment: SupplierPaymentRecord | null;
  derivedBillsById: ReadonlyMap<string, DerivedPurchaseBill>;
  amountsHidden: boolean;
  onSelectBill?: (derived: DerivedPurchaseBill) => void;
  onClose: () => void;
}

/**
 * Read-only Supplier Payment Details sheet/modal.
 * Displays full/partial/multi-bill allocations and any advance credit remaining.
 */
export function PaymentDetailsSheet({
  open,
  supplier,
  payment,
  derivedBillsById,
  amountsHidden,
  onSelectBill,
  onClose,
}: PaymentDetailsSheetProps) {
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

  if (!open || !payment || !supplier || typeof document === "undefined") {
    return null;
  }

  const allocatedTotal = payment.allocations.reduce(
    (sum, a) => sum + a.amountPaise,
    0,
  );
  const advanceCreditPaise = Math.max(0, payment.amountPaise - allocatedTotal);

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-details-title"
        data-testid="payment-details-sheet"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg sm:rounded-2xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-edge-subtle px-4 py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-success-soft text-success-text">
                <Wallet size={16} strokeWidth={2} aria-hidden="true" />
              </span>
              <h2
                id="payment-details-title"
                className="text-[16px] font-bold leading-5 text-fg-primary"
              >
                Payment Details
              </h2>
            </div>
            <p className="mt-1 truncate text-[12px] text-fg-secondary">
              {supplier.businessName}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close payment details"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
          >
            <X size={20} strokeWidth={1.9} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
          <div className="flex flex-col items-start gap-1 rounded-xl border border-success-border bg-success-soft/60 p-3.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-success-text">
              Amount Paid
            </span>
            <p className="ds-numeric text-[24px] font-bold leading-8 text-fg-primary">
              {formatSupplierAmount(payment.amountPaise, amountsHidden)}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <StatusBadge variant="info">{payment.method}</StatusBadge>
              <span className="text-[12px] text-fg-secondary">
                {formatSupplierDate(payment.paymentDate)}
                {payment.paymentTime ? ` at ${payment.paymentTime}` : ""}
              </span>
            </div>
          </div>

          <dl className="flex flex-col gap-2 rounded-xl border border-edge-subtle bg-surface-subtle p-3.5 text-[13px]">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-fg-secondary">Transaction Reference</dt>
              <dd className="ds-numeric font-semibold text-fg-primary">
                {payment.reference}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-fg-secondary">Allocated to Bills</dt>
              <dd className="ds-numeric font-medium text-fg-primary">
                {formatSupplierAmount(allocatedTotal, amountsHidden)}
              </dd>
            </div>
            {advanceCreditPaise > 0 && (
              <div className="flex items-center justify-between gap-2 border-t border-edge-subtle pt-2 text-info-text">
                <dt className="font-semibold">Advance Supplier Credit</dt>
                <dd className="ds-numeric font-bold">
                  {formatSupplierAmount(advanceCreditPaise, amountsHidden)}
                </dd>
              </div>
            )}
          </dl>

          <section className="flex flex-col gap-2">
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Allocated Purchase Bills ({payment.allocations.length})
            </h3>
            {payment.allocations.length === 0 ? (
              <p className="rounded-xl border border-edge-subtle bg-surface px-3 py-3 text-[13px] text-fg-muted">
                Unallocated advance payment held as supplier credit.
              </p>
            ) : (
              <ul className="divide-y divide-edge-subtle rounded-xl border border-edge-subtle bg-surface">
                {payment.allocations.map((alloc) => {
                  const target = derivedBillsById.get(alloc.purchaseId);
                  return (
                    <li key={`${payment.id}-${alloc.purchaseId}`}>
                      <button
                        type="button"
                        disabled={!target || !onSelectBill}
                        onClick={() => target && onSelectBill?.(target)}
                        className="ds-focus-ring flex min-h-touch w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-surface-subtle disabled:cursor-default disabled:hover:bg-transparent"
                      >
                        <div className="min-w-0">
                          <p className="inline-flex items-center gap-1 text-[13px] font-semibold text-fg-primary">
                            <span>
                              Bill #{target?.bill.billRef ?? alloc.purchaseId}
                            </span>
                            {target && onSelectBill && (
                              <ArrowUpRight
                                size={13}
                                strokeWidth={2}
                                className="text-fg-muted"
                                aria-hidden="true"
                              />
                            )}
                          </p>
                          {target && (
                            <p className="text-[12px] text-fg-secondary">
                              {formatSupplierDate(target.bill.billDate)}
                            </p>
                          )}
                        </div>
                        <span className="ds-numeric shrink-0 text-[13px] font-semibold text-fg-primary">
                          {formatSupplierAmount(
                            alloc.amountPaise,
                            amountsHidden,
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {payment.notes && (
            <section className="rounded-xl border border-edge-subtle bg-surface-subtle px-3 py-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                Notes
              </p>
              <p className="mt-1 whitespace-pre-line text-[13px] text-fg-secondary">
                {payment.notes}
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
