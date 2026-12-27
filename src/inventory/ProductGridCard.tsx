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

export interface ProductGridCardProps {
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
  /** Opens Phase 05.7 quick-action menu/sheet independently from card navigation. */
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
 * Reusable photo-focused Product Grid Card (Phase 05.3, memoized in Phase 05.9).
 */
export const ProductGridCard = memo(function ProductGridCard({
  product,
  onSelect,
  onImageClick,
  onStockClick,
  onActionsClick,
  activeActionsSku,
  actionsExpanded,
  priority = false,
  highlightQuery,
}: ProductGridCardProps) {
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
      data-testid={`product-grid-card-${product.sku}`}
      data-product-sku={product.sku}
      className="isolate relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-edge-subtle bg-surface transition-colors duration-100 hover:border-edge-default has-[button[data-card-main]:active]:bg-surface-subtle motion-reduce:transition-none"
    >
      {/* Top Area: Large square 1:1 spare-part photograph */}
      <div className="relative border-b border-edge-subtle bg-surface-subtle p-1.5">
        {onImageClick ? (
          <button
            type="button"
            data-testid={`product-grid-image-${product.sku}`}
            aria-label={`Preview photo of ${product.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onImageClick(product, e.currentTarget);
            }}
            className="ds-focus-ring relative z-10 flex w-full rounded-md transition-transform duration-100 active:scale-[0.985] motion-reduce:transition-none"
          >
            <ProductThumbnail
              photo={product.photo}
              alt={product.name}
              fluid
              priority={priority}
              className="rounded-md border-0 bg-surface-subtle"
            />
          </button>
        ) : (
          <div
            data-testid={`product-grid-image-${product.sku}`}
            className="relative z-10 flex w-full"
          >
            <ProductThumbnail
              photo={product.photo}
              alt={product.name}
              fluid
              priority={priority}
              className="rounded-md border-0 bg-surface-subtle"
            />
          </div>
        )}

        {/* Optional top-right action button (kept separate from card tap action) */}
        {onActionsClick && (
          <div className="absolute right-0 top-0 z-10">
            <ProductCardActions
              productName={product.name}
              floating
              expanded={isExpanded}
              onClick={(triggerEl) => onActionsClick(product, triggerEl)}
            />
          </div>
        )}
      </div>

      {/* Bottom Area: Name, SKU, Stock Badge, optional Bottom-aligned Prices */}
      <div className="flex flex-1 flex-col p-2.5 sm:p-3">
        {/* Stretched main card button (no nested interactive HTML elements) */}
        <button
          type="button"
          data-card-main="true"
          data-testid={`inventory-item-${product.sku}`}
          onClick={() => onSelect(product)}
          className="flex w-full min-w-0 flex-col items-start gap-0.5 text-left outline-none before:absolute before:inset-0 before:rounded-xl before:content-[''] focus-visible:before:shadow-[var(--ds-focus-ring)]"
        >
          <ProductName
            name={product.name}
            highlightQuery={highlightQuery}
            className="min-h-[38px] text-[14px] leading-[19px] sm:min-h-[40px] sm:text-[15px] sm:leading-5"
          />
          <span
            data-testid="product-sku"
            className="ds-numeric text-[12px] font-medium leading-4 text-fg-muted"
          >
            {skuContent}
          </span>
        </button>

        <div className="mt-2 flex items-center">
          <ProductStockBadge product={product} onClick={onStockClick} />
        </div>

        {/* Bottom-aligned selling prices (omitted completely when hidden) */}
        {showPrices && (
          <div className="mt-auto pt-2.5">
            <ProductPriceDisplay
              retailPricePaise={product.retailPricePaise}
              wholesalePricePaise={product.wholesalePricePaise}
              layout="rows"
              mode={priceMode}
              className="border-t border-edge-subtle pt-2"
            />
          </div>
        )}
      </div>
    </article>
  );
});
