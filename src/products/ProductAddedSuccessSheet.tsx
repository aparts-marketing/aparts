import { CheckCircle2 } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Button } from "../design-system/components";
import { ProductThumbnail } from "../home/ProductThumbnail";
import type { InventoryProduct } from "../inventory/inventoryData";

export interface ProductAddedSuccessSheetProps {
  open: boolean;
  product: InventoryProduct | null;
  onSetOpeningStock: (product: InventoryProduct) => void;
  onViewProduct: (product: InventoryProduct) => void;
  onSkip: () => void;
}

/**
 * Compact success sheet displayed ONLY after confirmed IndexedDB transaction commit
 * (Phase 07.5 Part D). Never claims "Synced" or "Uploaded".
 */
export function ProductAddedSuccessSheet({
  open,
  product,
  onSetOpeningStock,
  onViewProduct,
  onSkip,
}: ProductAddedSuccessSheetProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current
      ?.querySelector<HTMLButtonElement>("button")
      ?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open || !product || typeof document === "undefined") return null;

  const isStockUnset =
    (product.stock.mode === "counted" && product.stock.qty === null) ||
    (product.stock.mode === "manual" && product.stock.level === null);

  return createPortal(
    <div
      role="presentation"
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-added-success-title"
        data-testid="product-added-success-sheet"
        className="w-full max-w-sm rounded-t-2xl border border-edge-subtle bg-surface px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-md sm:rounded-2xl sm:pb-5"
      >
        <div className="flex flex-col items-center text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success-solid">
            <CheckCircle2 size={28} strokeWidth={2.2} aria-hidden="true" />
          </span>

          <h2
            id="product-added-success-title"
            className="mt-3 text-[18px] font-bold leading-6 text-fg-primary"
          >
            Product Added Successfully
          </h2>
          <p className="mt-1 text-[12px] font-medium text-fg-muted">
            Saved on this device.
          </p>
        </div>

        <div className="mt-4 flex items-center gap-3 rounded-lg border border-edge-subtle bg-surface-subtle p-3">
          <ProductThumbnail
            photo={product.photo}
            alt={product.name}
            size={56}
          />
          <div className="min-w-0 flex-1">
            <p
              data-testid="success-product-name"
              className="truncate text-[14px] font-semibold leading-5 text-fg-primary"
            >
              {product.name}
            </p>
            <p
              data-testid="success-product-sku"
              className="ds-numeric text-[12px] font-medium text-fg-muted"
            >
              SKU: {product.sku}
            </p>
            <span
              data-testid="success-stock-status"
              className="mt-1 inline-flex rounded-full border border-edge-default bg-surface px-2 py-0.5 text-[11px] font-semibold text-fg-secondary"
            >
              {isStockUnset ? "Stock not set" : "Stock configured"}
            </span>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          {isStockUnset && (
            <Button
              type="button"
              variant="primary"
              data-testid="success-set-opening-stock"
              onClick={() => onSetOpeningStock(product)}
              className="min-h-touch w-full"
            >
              Set Opening Stock
            </Button>
          )}

          <Button
            type="button"
            variant={isStockUnset ? "outline" : "primary"}
            data-testid="success-view-product"
            onClick={() => onViewProduct(product)}
            className="min-h-touch w-full"
          >
            View Product
          </Button>

          <button
            type="button"
            data-testid="success-skip-for-now"
            onClick={onSkip}
            className="ds-focus-ring inline-flex min-h-touch w-full items-center justify-center rounded-md px-4 text-[14px] font-semibold text-fg-secondary hover:bg-surface-subtle hover:text-fg-primary"
          >
            Skip for Now
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
