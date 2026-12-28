import { AlertTriangle, RotateCcw } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Button } from "../../design-system";
import type { SupplierViewItem, SupplierViewerRole } from "../types/supplier";
import { formatSupplierAmount } from "../utils/supplierFormatting";

export interface SupplierArchiveDialogProps {
  open: boolean;
  mode: "archive" | "restore";
  item: SupplierViewItem | null;
  role: SupplierViewerRole;
  amountsHidden: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function SupplierArchiveDialog({
  open,
  mode,
  item,
  role,
  amountsHidden,
  onConfirm,
  onCancel,
}: SupplierArchiveDialogProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onCancel, open]);

  if (!open || !item || typeof document === "undefined") return null;

  const isArchive = mode === "archive";
  const outstandingPaise =
    role === "owner" ? (item.financials?.outstandingPaise ?? 0) : 0;

  return createPortal(
    <div
      role="presentation"
      onClick={onCancel}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="supplier-archive-title"
        data-testid="supplier-archive-dialog"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-t-2xl border border-edge-subtle bg-surface px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-md sm:rounded-2xl sm:pb-5"
      >
        <div className="flex items-start gap-2.5">
          {isArchive ? (
            <AlertTriangle
              size={20}
              strokeWidth={2}
              className="mt-0.5 shrink-0 text-warning-solid"
            />
          ) : (
            <RotateCcw
              size={20}
              strokeWidth={2}
              className="mt-0.5 shrink-0 text-fg-brand"
            />
          )}
          <h2
            id="supplier-archive-title"
            className="text-[17px] font-semibold leading-6 text-fg-primary"
          >
            {isArchive ? "Archive supplier?" : "Restore supplier?"}
          </h2>
        </div>

        <p className="mt-2 text-[14px] leading-5 text-fg-secondary">
          {isArchive ? (
            <>
              <strong>{item.supplier.businessName}</strong> will be moved to
              Archived. Purchase history, payments, and supplier identity will
              be preserved.
            </>
          ) : (
            <>
              <strong>{item.supplier.businessName}</strong> will be moved back
              to your active suppliers list with all history intact.
            </>
          )}
        </p>

        {isArchive && outstandingPaise > 0 && (
          <div
            role="alert"
            data-testid="archive-outstanding-warning"
            className="mt-3 rounded-lg border border-warning-border bg-warning-soft px-3 py-2 text-[12px] font-medium leading-[17px] text-warning-text"
          >
            This supplier has an outstanding balance of{" "}
            <strong className="ds-numeric">
              {formatSupplierAmount(outstandingPaise, amountsHidden)}
            </strong>
            . It will stay available under Archived for future settlement.
          </div>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            data-testid="supplier-archive-cancel"
            onClick={onCancel}
            className="min-h-touch w-full sm:w-auto"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            data-testid="supplier-archive-confirm"
            onClick={onConfirm}
            className={[
              "min-h-touch w-full sm:w-auto",
              isArchive
                ? "border-error-solid bg-error-solid text-fg-inverse hover:border-error-text hover:bg-error-text"
                : "",
            ].join(" ")}
          >
            {isArchive ? "Archive Supplier" : "Restore Supplier"}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
