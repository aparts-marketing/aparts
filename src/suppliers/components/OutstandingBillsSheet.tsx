import { AlertCircle, ChevronRight, X } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Button, StatusBadge } from "../../design-system";
import type {
  DerivedPurchaseBill,
  OutstandingBillRow,
  SupplierRecord,
} from "../types/supplier";
import {
  formatSupplierAmount,
  formatSupplierDate,
} from "../utils/supplierFormatting";

export interface OutstandingBillsSheetProps {
  open: boolean;
  supplier: SupplierRecord | null;
  rows: readonly OutstandingBillRow[];
  amountsHidden: boolean;
  onSelectBill: (derived: DerivedPurchaseBill) => void;
  onClose: () => void;
}

/**
 * Oldest-first breakdown of unpaid and partially paid supplier bills.
 * Strictly avoids labelling a bill as Overdue unless an explicit dueDate has passed.
 */
export function OutstandingBillsSheet({
  open,
  supplier,
  rows,
  amountsHidden,
  onSelectBill,
  onClose,
}: OutstandingBillsSheetProps) {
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

  if (!open || !supplier || typeof document === "undefined") return null;

  const totalOutstandingPaise = rows.reduce(
    (sum, r) => sum + r.derived.balanceDuePaise,
    0,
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
        aria-labelledby="outstanding-bills-title"
        data-testid="outstanding-bills-sheet"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg sm:rounded-2xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-edge-subtle px-4 py-3.5">
          <div className="min-w-0">
            <h2
              id="outstanding-bills-title"
              className="text-[16px] font-bold leading-5 text-fg-primary"
            >
              Outstanding Bill Breakdown
            </h2>
            <p className="mt-0.5 truncate text-[12px] text-fg-secondary">
              {supplier.businessName} · Oldest bills first
            </p>
          </div>
          <button
            type="button"
            aria-label="Close outstanding breakdown"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
          >
            <X size={20} strokeWidth={1.9} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-warning-border bg-warning-soft/60 px-3.5 py-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-warning-text">
                Total Outstanding ({rows.length}{" "}
                {rows.length === 1 ? "bill" : "bills"})
              </p>
              <p className="ds-numeric text-[20px] font-bold leading-7 text-fg-primary">
                {formatSupplierAmount(totalOutstandingPaise, amountsHidden)}
              </p>
            </div>
            <AlertCircle
              size={20}
              strokeWidth={1.9}
              className="shrink-0 text-warning-text"
              aria-hidden="true"
            />
          </div>

          {rows.length === 0 ? (
            <p className="rounded-xl border border-edge-subtle bg-surface-subtle px-3 py-6 text-center text-[13px] text-fg-secondary">
              All purchase bills are fully settled.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {rows.map(({ derived, daysOutstanding, isOverdue }) => (
                <li key={derived.bill.id}>
                  <button
                    type="button"
                    data-testid={`outstanding-bill-${derived.bill.id}`}
                    onClick={() => onSelectBill(derived)}
                    className="ds-focus-ring flex w-full flex-col gap-2 rounded-xl border border-edge-subtle bg-surface p-3 text-left transition-colors hover:border-edge-default hover:bg-surface-subtle/60"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[14px] font-semibold text-fg-primary">
                            Bill #{derived.bill.billRef}
                          </span>
                          {isOverdue && (
                            <StatusBadge variant="error">Overdue</StatusBadge>
                          )}
                        </div>
                        <p className="mt-0.5 text-[12px] text-fg-secondary">
                          {formatSupplierDate(derived.bill.billDate)} ·{" "}
                          {daysOutstanding}{" "}
                          {daysOutstanding === 1 ? "day" : "days"} outstanding
                          {derived.bill.dueDate
                            ? ` · Due ${formatSupplierDate(derived.bill.dueDate)}`
                            : ""}
                        </p>
                      </div>
                      <ChevronRight
                        size={17}
                        strokeWidth={2}
                        className="mt-0.5 shrink-0 text-fg-muted"
                        aria-hidden="true"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2 border-t border-edge-subtle pt-2 text-[12px]">
                      <div>
                        <p className="text-fg-muted">Payable</p>
                        <p className="ds-numeric font-medium text-fg-primary">
                          {formatSupplierAmount(
                            derived.supplierPayablePaise,
                            amountsHidden,
                          )}
                        </p>
                      </div>
                      <div>
                        <p className="text-fg-muted">Paid</p>
                        <p className="ds-numeric font-medium text-success-text">
                          {formatSupplierAmount(
                            derived.paidPaise,
                            amountsHidden,
                          )}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-fg-muted">Remaining</p>
                        <p className="ds-numeric font-bold text-warning-text">
                          {formatSupplierAmount(
                            derived.balanceDuePaise,
                            amountsHidden,
                          )}
                        </p>
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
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
