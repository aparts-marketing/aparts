import { ProductThumbnail, StockStatusBadge } from "../home";
import type { InventoryProduct } from "./inventoryData";
import { ProductPriceDisplay } from "./ProductPriceDisplay";
import {
  getNameHighlightSegments,
  getSkuHighlightSegments,
  renderHighlightedText,
} from "./searchHighlight";
import { formatProductStockStatus } from "./StockStatusFormatter";

export interface GlobalSearchResultRowProps {
  product: InventoryProduct;
  highlightQuery?: string;
  isActive?: boolean;
  onSelect: (product: InventoryProduct, triggerEl?: HTMLElement | null) => void;
  id?: string;
}

/**
 * Compact Global Search result row (Phase 06.4).
 * Reuses ProductThumbnail, StockStatusBadge, ProductPriceDisplay, and safe
 * React <mark> highlighting. Never exposes purchase cost or profit.
 */
export function GlobalSearchResultRow({
  product,
  highlightQuery,
  isActive = false,
  onSelect,
  id,
}: GlobalSearchResultRowProps) {
  const stock = formatProductStockStatus(product);
  const nameContent = highlightQuery?.trim()
    ? renderHighlightedText(
        getNameHighlightSegments(product.name, highlightQuery),
      )
    : product.name;
  const skuContent = highlightQuery?.trim()
    ? renderHighlightedText(
        getSkuHighlightSegments(product.sku, highlightQuery),
      )
    : product.sku;

  return (
    <button
      id={id}
      type="button"
      role="option"
      aria-selected={isActive}
      data-testid={`global-search-result-${product.sku}`}
      onClick={(e) => onSelect(product, e.currentTarget)}
      className={[
        "ds-focus-ring flex w-full items-center gap-3 border-b border-edge-subtle px-3.5 py-2.5 text-left transition-colors duration-100 last:border-b-0",
        isActive
          ? "bg-brand-primary-soft/60"
          : "bg-surface hover:bg-surface-subtle active:bg-bg-subtle",
      ].join(" ")}
    >
      <ProductThumbnail
        photo={product.photo}
        alt={product.name}
        size={52}
        className="shrink-0 rounded-lg"
      />

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="line-clamp-1 text-[14px] font-semibold leading-5 text-fg-primary">
              {nameContent}
            </p>
            <p className="ds-numeric text-[12px] font-medium leading-4 text-fg-muted">
              {skuContent}
            </p>
          </div>

          <StockStatusBadge
            severity={stock.severity}
            label={stock.label}
            manualIndicator={
              stock.trackingMode === "manual" && stock.isConfigured
            }
            className="shrink-0"
          />
        </div>

        <ProductPriceDisplay
          retailPricePaise={product.retailPricePaise}
          wholesalePricePaise={product.wholesalePricePaise}
          layout="columns"
          className="pt-0.5"
        />
      </div>
    </button>
  );
}
