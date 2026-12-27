import { Eye, ZoomIn } from "lucide-react";
import { Button } from "../design-system/components";
import { ProductThumbnail, StockStatusBadge } from "../home";
import { BottomSheet } from "../layout/Overlay";
import type { InventoryProduct } from "./inventoryData";
import { ProductPriceDisplay } from "./ProductPriceDisplay";
import { formatProductStockStatus } from "./StockStatusFormatter";

export interface ProductQuickPreviewProps {
  open: boolean;
  product: InventoryProduct | null;
  onOpenImagePreview: (
    product: InventoryProduct,
    triggerEl?: HTMLElement | null,
  ) => void;
  onViewDetails: (product: InventoryProduct) => void;
  onClose: () => void;
  /** When false, hides the route-leaving View Details button (used inside Add Product). */
  showViewDetailsButton?: boolean;
}

/**
 * Read-only Product Quick Preview sheet opened from Global Search (Phase 06.4)
 * and reused in Add Product duplicate/similar inspection (Phase 07.3).
 *
 * - Larger tappable photograph opens the existing full-screen ProductImageViewer
 * - Displays name, SKU, category, stock status, and permitted selling prices
 * - Never exposes purchase cost or profit; never modifies billing drafts
 */
export function ProductQuickPreview({
  open,
  product,
  onOpenImagePreview,
  onViewDetails,
  onClose,
  showViewDetailsButton = true,
}: ProductQuickPreviewProps) {
  if (!open || !product) return null;
  const stock = formatProductStockStatus(product);

  return (
    <BottomSheet open={open} title="Product Preview" onClose={onClose}>
      <div data-testid="product-quick-preview" className="flex flex-col gap-4">
        {/* Larger tappable photo opening customer-safe full-screen viewer */}
        <div className="flex flex-col items-center gap-3 rounded-xl border border-edge-subtle bg-surface-subtle p-4">
          <button
            type="button"
            data-testid="quick-preview-image-button"
            aria-label={`Open full-screen photo of ${product.name}`}
            onClick={(e) => onOpenImagePreview(product, e.currentTarget)}
            className="ds-focus-ring group relative inline-flex overflow-hidden rounded-xl border border-edge-subtle bg-surface p-2 transition-colors hover:border-brand-primary"
          >
            <ProductThumbnail
              photo={product.photo}
              alt={product.name}
              size={168}
              className="border-0"
              priority
            />
            <span
              aria-hidden="true"
              className="absolute bottom-2 right-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-surface/90 text-fg-secondary shadow-sm ring-1 ring-edge-subtle transition-colors group-hover:text-fg-brand"
            >
              <ZoomIn size={15} strokeWidth={2} />
            </span>
          </button>

          <div className="flex w-full flex-col items-center gap-1 text-center">
            <h3
              data-testid="quick-preview-name"
              className="text-[16px] font-semibold leading-[22px] text-fg-primary"
            >
              {product.name}
            </h3>
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[12px] font-medium text-fg-muted">
              <span data-testid="quick-preview-sku" className="ds-numeric">
                {product.sku}
              </span>
              <span aria-hidden="true">·</span>
              <span>{product.category}</span>
            </div>
            <div className="mt-1">
              <StockStatusBadge
                severity={stock.severity}
                label={stock.label}
                manualIndicator={
                  stock.trackingMode === "manual" && stock.isConfigured
                }
              />
            </div>
          </div>
        </div>

        {/* Permitted selling prices (completely omitted when Hide Prices is active) */}
        <ProductPriceDisplay
          retailPricePaise={product.retailPricePaise}
          wholesalePricePaise={product.wholesalePricePaise}
          layout="columns"
          className="rounded-lg border border-edge-subtle bg-surface px-3.5 py-3"
        />

        {/* Read-only actions (never modifies billing drafts) */}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            variant="outline"
            fullWidth
            data-testid="quick-preview-close"
            onClick={onClose}
            className="sm:w-auto"
          >
            Close
          </Button>
          {showViewDetailsButton && (
            <Button
              variant="primary"
              fullWidth
              data-testid="quick-preview-view-details"
              leadingIcon={<Eye aria-hidden="true" />}
              onClick={() => onViewDetails(product)}
              className="sm:w-auto"
            >
              View Details
            </Button>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
