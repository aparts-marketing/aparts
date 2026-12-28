import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Copy,
  History,
  Pencil,
} from "lucide-react";
import { BottomSheet } from "../../layout/Overlay";
import type { UserRole } from "../../more/menuConfig";
import type {
  ProductDetailsActionHandlers,
  ProductDetailsRecord,
} from "../types";

export interface ProductMoreActionsSheetProps {
  open: boolean;
  record: ProductDetailsRecord;
  role: UserRole;
  actions?: ProductDetailsActionHandlers;
  onClose: () => void;
  onCopySku: () => void;
  onViewHistoryClick?: () => void;
  onArchiveRestoreClick?: () => void;
  onPlaceholderAction: (title: string, message: string) => void;
}

/**
 * Accessible More Actions bottom sheet (mobile) / centered dialog (desktop).
 * Products are never permanently deleted — only Archive / Restore (owner-only).
 */
export function ProductMoreActionsSheet({
  open,
  record,
  role,
  actions,
  onClose,
  onCopySku,
  onViewHistoryClick,
  onArchiveRestoreClick,
  onPlaceholderAction,
}: ProductMoreActionsSheetProps) {
  const { product } = record;
  const isOwner = role === "owner";
  const hasHistoryAction = Boolean(
    onViewHistoryClick || actions?.onViewHistory || actions?.onViewStockHistory,
  );
  const hasArchiveAction = Boolean(
    onArchiveRestoreClick ||
    actions?.onArchiveOrRestore ||
    (product.archived ? actions?.onConfirmRestore : actions?.onConfirmArchive),
  );

  return (
    <BottomSheet open={open} title={product.name} onClose={onClose}>
      <div
        data-testid="pd-more-actions-sheet"
        className="flex flex-col gap-2 text-[14px]"
      >
        <p className="ds-numeric text-[12px] font-medium text-fg-muted">
          SKU: {product.sku}
        </p>

        <div className="flex flex-col divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle bg-surface">
          <button
            type="button"
            data-testid="pd-more-copy-sku"
            onClick={() => {
              onCopySku();
              onClose();
            }}
            className="ds-focus-ring flex min-h-touch w-full items-center gap-3 px-4 py-2.5 text-left font-medium text-fg-primary hover:bg-surface-subtle"
          >
            <Copy size={18} strokeWidth={1.9} aria-hidden="true" />
            <span>Copy SKU</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              if (actions?.onEditProduct) {
                actions.onEditProduct(product);
              } else {
                onPlaceholderAction(
                  "Edit Product",
                  "Product editing is not available in this read-only preview yet.",
                );
              }
            }}
            className="ds-focus-ring flex min-h-touch w-full items-center justify-between gap-3 px-4 py-2.5 text-left font-medium text-fg-primary hover:bg-surface-subtle"
          >
            <span className="flex items-center gap-3">
              <Pencil size={18} strokeWidth={1.9} aria-hidden="true" />
              <span>Edit Product</span>
            </span>
            {!actions?.onEditProduct && (
              <span className="text-[11px] font-semibold text-fg-muted">
                Soon
              </span>
            )}
          </button>

          {!product.archived && (
            <button
              type="button"
              onClick={() => {
                onClose();
                if (actions?.onMarkDamaged) {
                  actions.onMarkDamaged(product);
                } else {
                  onPlaceholderAction(
                    "Mark as Damaged",
                    "Recording damaged stock entries will be connected via the Stock Adjustment workflow. Coming soon.",
                  );
                }
              }}
              className="ds-focus-ring flex min-h-touch w-full items-center justify-between gap-3 px-4 py-2.5 text-left font-medium text-fg-primary hover:bg-surface-subtle"
            >
              <span className="flex items-center gap-3">
                <AlertTriangle size={18} strokeWidth={1.9} aria-hidden="true" />
                <span>Mark as Damaged</span>
              </span>
              {!actions?.onMarkDamaged && (
                <span className="text-[11px] font-semibold text-fg-muted">
                  Soon
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              if (onViewHistoryClick) {
                onViewHistoryClick();
              } else if (actions?.onViewHistory) {
                actions.onViewHistory(product);
              } else if (actions?.onViewStockHistory) {
                actions.onViewStockHistory(product);
              } else {
                onPlaceholderAction(
                  "Product History",
                  "Detailed activity history is coming soon.",
                );
              }
            }}
            className="ds-focus-ring flex min-h-touch w-full items-center justify-between gap-3 px-4 py-2.5 text-left font-medium text-fg-primary hover:bg-surface-subtle"
          >
            <span className="flex items-center gap-3">
              <History size={18} strokeWidth={1.9} aria-hidden="true" />
              <span>View History</span>
            </span>
            {!hasHistoryAction && (
              <span className="text-[11px] font-semibold text-fg-muted">
                Soon
              </span>
            )}
          </button>

          {isOwner && (
            <button
              type="button"
              data-testid="pd-more-archive-restore"
              onClick={() => {
                onClose();
                if (onArchiveRestoreClick) {
                  onArchiveRestoreClick();
                } else if (actions?.onArchiveOrRestore) {
                  actions.onArchiveOrRestore(product);
                } else {
                  onPlaceholderAction(
                    product.archived ? "Restore Product" : "Archive Product",
                    product.archived
                      ? "Restoring archived products is coming soon."
                      : "Archiving products is coming soon. Products are never permanently deleted.",
                  );
                }
              }}
              className={[
                "ds-focus-ring flex min-h-touch w-full items-center justify-between gap-3 px-4 py-2.5 text-left font-medium",
                product.archived
                  ? "text-fg-brand hover:bg-brand-primary-soft/50"
                  : "text-error-text hover:bg-error-soft/60",
              ].join(" ")}
            >
              <span className="flex items-center gap-3">
                {product.archived ? (
                  <ArchiveRestore
                    size={18}
                    strokeWidth={1.9}
                    aria-hidden="true"
                  />
                ) : (
                  <Archive size={18} strokeWidth={1.9} aria-hidden="true" />
                )}
                <span>
                  {product.archived ? "Restore Product" : "Archive Product"}
                </span>
              </span>
              {!hasArchiveAction && (
                <span className="text-[11px] font-semibold opacity-75">
                  Soon
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
