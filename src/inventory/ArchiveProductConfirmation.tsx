import { Archive, Info } from "lucide-react";
import { Button } from "../design-system/components";
import { ProductThumbnail } from "../home";
import { BottomSheet } from "../layout/Overlay";
import type { InventoryProduct } from "./inventoryData";

export interface ArchiveProductConfirmationProps {
  open: boolean;
  product: InventoryProduct | null;
  /** Live archive handler. When omitted, renders an honest preview-only dialog. */
  onConfirmArchive?: (product: InventoryProduct) => void;
  onCancel: () => void;
}

/**
 * Archive Product confirmation dialog (Phase 05.7).
 *
 * Reuses BottomSheet (bottom sheet on mobile, centered dialog on desktop).
 * Never permanently deletes products or historical transactions. When no live
 * archive mutation is wired yet, clearly labels the preview state and never
 * fakes a successful archive.
 */
export function ArchiveProductConfirmation({
  open,
  product,
  onConfirmArchive,
  onCancel,
}: ArchiveProductConfirmationProps) {
  if (!open || !product) return null;

  const isPreviewOnly = !onConfirmArchive;

  return (
    <BottomSheet open={open} title="Archive Product?" onClose={onCancel}>
      <div data-testid="archive-product-dialog" className="flex flex-col gap-4">
        {/* Product summary */}
        <div className="flex items-center gap-3 rounded-lg border border-edge-subtle bg-surface-subtle p-3">
          <ProductThumbnail
            photo={product.photo}
            alt={product.name}
            size={56}
            className="shrink-0 rounded-lg"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span
              data-testid="archive-dialog-product-name"
              className="line-clamp-2 text-[14px] font-semibold leading-5 text-fg-primary"
            >
              {product.name}
            </span>
            <span
              data-testid="archive-dialog-product-sku"
              className="ds-numeric text-[12px] font-medium leading-4 text-fg-muted"
            >
              {product.sku}
            </span>
          </div>
        </div>

        <p className="text-[14px] leading-5 text-fg-secondary">
          This product will be hidden from the active inventory. Its previous
          transactions and billing history will be preserved.
        </p>

        {isPreviewOnly && (
          <div
            data-testid="archive-preview-notice"
            className="flex items-start gap-2 rounded-lg border border-warning-border bg-warning-soft/80 px-3 py-2.5 text-[12px] leading-4 text-warning-text"
          >
            <Info
              size={16}
              strokeWidth={2}
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            />
            <span>
              Preview only — archiving is not active yet. No stored product data
              will be modified.
            </span>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            variant="outline"
            fullWidth
            data-testid="archive-dialog-cancel"
            onClick={onCancel}
            className="sm:w-auto"
          >
            Cancel
          </Button>
          <Button
            variant="outline"
            fullWidth
            data-testid="archive-dialog-confirm"
            disabled={isPreviewOnly}
            leadingIcon={<Archive />}
            onClick={() => {
              if (onConfirmArchive) onConfirmArchive(product);
            }}
            className={
              isPreviewOnly
                ? "sm:w-auto"
                : "border-[#fed7aa] bg-[#fff7ed] text-[#9a3412] hover:border-[#fdba74] hover:bg-[#ffedd5] active:bg-[#fed7aa] sm:w-auto"
            }
          >
            Archive Product
          </Button>
        </div>
      </div>
    </BottomSheet>
  );
}
