import { FileText, Plus, Trash2, X } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Button, StatusBadge } from "../../design-system";
import {
  formatSupplierAmount,
  formatSupplierDate,
} from "../../suppliers/utils/supplierFormatting";
import type { PurchaseDraftRecord } from "../types/purchase";
import { calculatePurchaseSummary } from "../utils/purchaseCalculations";

export interface PurchaseDraftsSheetProps {
  open: boolean;
  drafts: readonly PurchaseDraftRecord[];
  amountsHidden: boolean;
  onResumeDraft: (draft: PurchaseDraftRecord) => void;
  onDeleteDraft: (id: string) => void;
  onStartNew: () => void;
  onClose: () => void;
}

export function PurchaseDraftsSheet({
  open,
  drafts,
  amountsHidden,
  onResumeDraft,
  onDeleteDraft,
  onStartNew,
  onClose,
}: PurchaseDraftsSheetProps) {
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

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="purchase-drafts-title"
        data-testid="purchase-drafts-sheet"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg sm:rounded-2xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-edge-subtle px-4 py-3">
          <div>
            <h2
              id="purchase-drafts-title"
              className="text-[16px] font-bold text-fg-primary"
            >
              Purchase Drafts ({drafts.length})
            </h2>
            <p className="text-[11px] text-fg-muted">
              Drafts do not affect stock, supplier dues, or ledgers.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close purchase drafts"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
          >
            <X size={20} strokeWidth={1.9} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-3">
          {drafts.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <FileText
                size={28}
                strokeWidth={1.6}
                className="text-fg-muted"
                aria-hidden="true"
              />
              <p className="text-[14px] font-semibold text-fg-primary">
                No saved purchase drafts
              </p>
              <p className="text-[12px] text-fg-secondary">
                Save incomplete bills while entering items to resume later.
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {drafts.map((draft) => {
                const summary = calculatePurchaseSummary(
                  draft.items,
                  draft.transportation,
                );
                return (
                  <li
                    key={draft.id}
                    data-testid={`draft-row-${draft.id}`}
                    className="flex items-start justify-between gap-2 rounded-xl border border-edge-subtle bg-surface p-3"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onResumeDraft(draft);
                        onClose();
                      }}
                      className="ds-focus-ring min-w-0 flex-1 rounded-md text-left"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-[14px] font-semibold text-fg-primary">
                          {draft.supplierName || "Supplier not selected"}
                        </p>
                        <StatusBadge
                          variant={
                            draft.status === "ready_for_receipt"
                              ? "success"
                              : "neutral"
                          }
                        >
                          {draft.status === "ready_for_receipt"
                            ? "Ready for Receipt"
                            : "Draft"}
                        </StatusBadge>
                      </div>
                      <p className="mt-0.5 text-[12px] text-fg-secondary">
                        Bill: {draft.billNumber.trim() || "—"} ·{" "}
                        {draft.items.length}{" "}
                        {draft.items.length === 1 ? "product" : "products"} ·{" "}
                        {formatSupplierAmount(
                          summary.totalAcquisitionCostPaise,
                          amountsHidden,
                        )}
                      </p>
                      <p className="mt-0.5 text-[11px] text-fg-muted">
                        Updated {formatSupplierDate(draft.updatedAt)} ·{" "}
                        {draft.internalRef}
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label={`Discard draft ${draft.billNumber || draft.internalRef}`}
                      onClick={() => onDeleteDraft(draft.id)}
                      className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-error-soft hover:text-error-text"
                    >
                      <Trash2 size={17} strokeWidth={1.9} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2.5 border-t border-edge-subtle px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="min-h-touch flex-1"
          >
            Close
          </Button>
          <Button
            type="button"
            variant="primary"
            leadingIcon={<Plus />}
            onClick={() => {
              onClose();
              onStartNew();
            }}
            className="min-h-touch flex-1"
          >
            New Purchase
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
