import { AlertTriangle, Archive, ArchiveRestore } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "../../design-system";
import { formatProductStockStatus } from "../../inventory/StockStatusFormatter";
import { BottomSheet } from "../../layout/Overlay";
import type { ProductDetailsRecord } from "../types";

export interface ProductArchiveConfirmModalProps {
  open: boolean;
  record: ProductDetailsRecord;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

/**
 * Owner-only confirmation dialog for Archive / Restore product actions.
 * - Never permanently deletes products.
 * - Shows product name, SKU, current stock status/count, and warning note.
 * - Preserves historical transactions, product images, and SKU on archive.
 */
export function ProductArchiveConfirmModal({
  open,
  record,
  isSubmitting = false,
  errorMessage = null,
  onCancel,
  onConfirm,
}: ProductArchiveConfirmModalProps) {
  const { product } = record;
  const isArchived = Boolean(product.archived);
  const stockStatus = formatProductStockStatus(product);
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (open) setReason("");
  }, [open, product.sku, isArchived]);

  const hasRemainingCountedStock =
    product.stock.mode === "counted" &&
    typeof product.stock.qty === "number" &&
    product.stock.qty > 0;

  return (
    <BottomSheet
      open={open}
      title={isArchived ? "Restore Product?" : "Archive Product?"}
      onClose={isSubmitting ? () => undefined : onCancel}
    >
      <div
        data-testid="pd-archive-confirm-modal"
        className="flex flex-col gap-3 text-[13px]"
      >
        {/* Summary Card */}
        <div className="flex flex-col gap-1.5 rounded-lg border border-edge-subtle bg-surface-subtle/60 p-3">
          <div className="flex items-start gap-2.5">
            <span
              className={[
                "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                isArchived
                  ? "bg-brand-primary-soft text-fg-brand"
                  : "bg-warning-soft text-warning-text",
              ].join(" ")}
            >
              {isArchived ? (
                <ArchiveRestore size={18} aria-hidden="true" />
              ) : (
                <Archive size={18} aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-bold text-fg-primary">{product.name}</p>
              <p className="ds-numeric text-[12px] text-fg-muted">
                SKU: {product.sku}
              </p>
            </div>
          </div>

          <div className="mt-1 flex items-center justify-between border-t border-edge-subtle pt-2 text-[12px]">
            <span className="text-fg-muted">Available Stock</span>
            <span
              data-testid="pd-archive-stock-info"
              className={[
                "font-semibold",
                stockStatus.isNegative ? "text-error-text" : "text-fg-primary",
              ].join(" ")}
            >
              {stockStatus.quantityText ?? stockStatus.label}
            </span>
          </div>
        </div>

        {/* Warning Box */}
        <div
          role="note"
          className="flex items-start gap-2 rounded-lg border border-warning-border bg-warning-soft/70 p-3 text-[12px] leading-4.5 text-warning-text"
        >
          <AlertTriangle
            size={16}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <div className="flex flex-col gap-1">
            {isArchived ? (
              <p>
                Restoring returns this product to active inventory and billing
                selection while keeping its original SKU, images, and history.
              </p>
            ) : (
              <>
                <p>
                  Products are never permanently deleted. Archived products are
                  hidden from active selection, remain searchable under Archived
                  filters, and preserve all SKU, photo, and transaction history.
                </p>
                {hasRemainingCountedStock && (
                  <p className="font-semibold">
                    This product still has{" "}
                    {stockStatus.quantityText ?? stockStatus.label} in
                    inventory. Its stock balance will remain recorded for audit
                    history.
                  </p>
                )}
                {stockStatus.isNegative && (
                  <p className="font-semibold text-error-text">
                    Negative stock requires review. Archiving does not clear the
                    discrepancy.
                  </p>
                )}
              </>
            )}
          </div>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-semibold text-fg-secondary">
            Reason (optional)
          </span>
          <textarea
            data-testid="pd-archive-reason-input"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={
              isArchived
                ? "e.g. Supplier resumed stock"
                : "e.g. Discontinued model"
            }
            disabled={isSubmitting}
            className="ds-focus-ring w-full rounded-lg border border-edge-default bg-surface px-3 py-2 text-[14px] text-fg-primary placeholder:text-fg-muted"
          />
        </label>

        {errorMessage && (
          <p
            role="alert"
            data-testid="pd-archive-error"
            className="rounded-lg border border-error-border bg-error-soft px-3 py-2 text-[12px] font-medium text-error-text"
          >
            {errorMessage}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row">
          <Button
            variant="outline"
            fullWidth
            disabled={isSubmitting}
            data-testid="pd-archive-cancel-btn"
            onClick={onCancel}
          >
            Cancel
          </Button>
          {isArchived ? (
            <Button
              variant="primary"
              fullWidth
              disabled={isSubmitting}
              data-testid="pd-archive-confirm-btn"
              onClick={() => onConfirm(reason.trim())}
            >
              {isSubmitting ? "Saving..." : "Confirm Restore"}
            </Button>
          ) : (
            <button
              type="button"
              disabled={isSubmitting}
              data-testid="pd-archive-confirm-btn"
              onClick={() => onConfirm(reason.trim())}
              className="ds-focus-ring inline-flex min-h-touch w-full items-center justify-center rounded-lg border border-error-border bg-error-text px-4 py-2.5 text-[14px] font-semibold text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Saving..." : "Confirm Archive"}
            </button>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
