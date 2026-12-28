import { memo } from "react";
import { ProductThumbnail } from "../home";
import type { StockAlertProduct } from "../home/stockAlerts";
import type { InventoryProduct } from "./inventoryData";
import { ProductCardActions } from "./ProductCardActions";
import { ProductName } from "./ProductName";
import { ProductPriceDisplay } from "./ProductPriceDisplay";
import { usePriceVisibility } from "./PriceVisibilityProvider";
import { ProductStockBadge } from "./ProductStockBadge";

import {
  getSkuHighlightSegments,
  renderHighlightedText,
} from "./searchHighlight";

export interface ProductListCardProps {
  product: InventoryProduct;
  onSelect: (product: InventoryProduct) => void;
  /** Opens full-screen photo preview independently from card navigation. */
  onImageClick?: (
    product: InventoryProduct,
    triggerEl?: HTMLElement | null,
  ) => void;
  /** Opens read-only Stock Information sheet independently from card navigation. */
  onStockClick?: (
    product: StockAlertProduct,
    triggerEl?: HTMLElement | null,
  ) => void;
  /** Opens Phase 05.7 product quick-action menu/sheet independently from card navigation. */
  onActionsClick?: (
    product: InventoryProduct,
    triggerEl?: HTMLElement | null,
  ) => void;
  /** SKU whose quick-action menu/sheet is currently open. */
  activeActionsSku?: string | null;
  /** Preferred boolean flag so memoized sibling cards skip re-renders when another card opens actions. */
  actionsExpanded?: boolean;
  /** Eagerly loads initially visible above-the-fold product thumbnails. */
  priority?: boolean;
  /** Optional active search query for subtle safe text highlighting. */
  highlightQuery?: string;
}

/**
 * Reusable mobile-first Product List Card (Phase 05.2, memoized in Phase 05.9).
 */
export const ProductListCard = memo(function ProductListCard({
  product,
  onSelect,
  onImageClick,
  onStockClick,
  onActionsClick,
  activeActionsSku,
  actionsExpanded,
  priority = false,
  highlightQuery,
}: ProductListCardProps) {
  const { mode: priceMode } = usePriceVisibility();
  const showPrices = priceMode !== "hidden";
  const isExpanded = actionsExpanded ?? activeActionsSku === product.sku;
  const skuContent = highlightQuery?.trim()
    ? renderHighlightedText(
        getSkuHighlightSegments(product.sku, highlightQuery),
      )
    : product.sku;

  return (
    <article
      data-testid={`product-card-${product.sku}`}
      data-product-sku={product.sku}
      className="isolate relative flex flex-col rounded-xl border border-edge-subtle bg-surface p-3 transition-colors duration-100 hover:border-edge-default has-[button[data-card-main]:active]:bg-surface-subtle motion-reduce:transition-none"
    >
      {/* Top Row: Thumbnail + Name/SKU/Actions/Prices */}
      <div className="flex items-start gap-3">
        {/* Independent image slot (outside main card button so Phase 05.4 can attach zoom safely) */}
        {onImageClick ? (
          <button
            type="button"
            data-testid={`product-image-${product.sku}`}
            aria-label={`Preview photo of ${product.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onImageClick(product, e.currentTarget);
            }}
            className="ds-focus-ring relative z-10 flex shrink-0 rounded-lg transition-transform duration-100 active:scale-[0.98] motion-reduce:transition-none"
          >
            <ProductThumbnail
              photo={product.photo}
              alt={product.name}
              size={80}
              priority={priority}
            />
          </button>
        ) : (
          <div
            data-testid={`product-image-${product.sku}`}
            className="relative z-10 flex shrink-0"
          >
            <ProductThumbnail
              photo={product.photo}
              alt={product.name}
              size={80}
              priority={priority}
            />
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-1">
            {/* Stretched main card button (no nested interactive HTML elements) */}
            <button
              type="button"
              data-card-main="true"
              data-testid={`inventory-item-${product.sku}`}
              onClick={() => onSelect(product)}
              className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left outline-none before:absolute before:inset-0 before:rounded-xl before:content-[''] focus-visible:before:shadow-[var(--ds-focus-ring)]"
            >
              <ProductName
                name={product.name}
                highlightQuery={highlightQuery}
              />
              <span
                data-testid="product-sku"
                className="ds-numeric text-[12px] font-medium leading-4 text-fg-muted"
              >
                {skuContent}
              </span>
            </button>

            {/* Independent top-right 44×44 action button (Phase 05.7 quick actions) */}
            <ProductCardActions
              productName={product.name}
              expanded={isExpanded}
              onClick={
                onActionsClick
                  ? (triggerEl) => onActionsClick(product, triggerEl)
                  : undefined
              }
              className="relative z-10 -mr-2 -mt-2"
            />
          </div>

          {showPrices && (
            <ProductPriceDisplay
              retailPricePaise={product.retailPricePaise}
              wholesalePricePaise={product.wholesalePricePaise}
              mode={priceMode}
              className="mt-1.5"
            />
          )}
        </div>
      </div>

      {/* Bottom Row: Category (left) + Interactive Stock Badge (right) */}
      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-edge-subtle pt-2">
        <span
          data-testid="product-category"
          className="min-w-0 truncate text-[12px] font-medium leading-4 text-fg-secondary"
        >
          {product.subcategory
            ? `${product.category} › ${product.subcategory}`
            : product.category}
        </span>

        <ProductStockBadge product={product} onClick={onStockClick} />
      </div>
    </article>
  );
});
