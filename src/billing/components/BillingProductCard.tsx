import { Plus } from "lucide-react";
import { StockStatusBadge } from "../../home/StockStatusBadge";
import { ProductThumbnail } from "../../home/ProductThumbnail";
import type { InventoryProduct } from "../../inventory/inventoryData";
import { formatProductStockStatus } from "../../inventory/StockStatusFormatter";
import {
  formatBillingPrice,
  getCatalogSellingPricePaise,
} from "../billingLogic";
import type { BillingPriceMode } from "../types";

export interface BillingProductCardProps {
  product: InventoryProduct;
  priceMode: BillingPriceMode;
  inCartQty: number;
  onQuickAdd: (product: InventoryProduct) => void;
}

/**
 * Compact cashier-friendly product card for fast single-tap bill entry.
 * Excludes purchase cost and profit information completely.
 */
export function BillingProductCard({
  product,
  priceMode,
  inCartQty,
  onQuickAdd,
}: BillingProductCardProps) {
  const stockStatus = formatProductStockStatus(product);
  const pricePaise = getCatalogSellingPricePaise(product, priceMode);

  const rawAvail =
    stockStatus.trackingMode === "counted" &&
    product.stock.mode === "counted" &&
    typeof product.stock.qty === "number"
      ? Math.trunc(product.stock.qty)
      : null;

  const isExceedingStock = rawAvail !== null && inCartQty > rawAvail;
  const isBlockedStyle =
    !stockStatus.isConfigured ||
    stockStatus.isNegative ||
    (stockStatus.trackingMode === "counted" && rawAvail === 0) ||
    stockStatus.manualLevel === "Out of Stock";

  return (
    <article
      data-testid={`billing-product-${product.sku}`}
      className="flex items-center gap-3 rounded-xl border border-edge-subtle bg-surface p-2.5 transition-colors hover:border-edge-default"
    >
      <ProductThumbnail photo={product.photo} size={48} />

      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-[13px] font-semibold leading-4 text-fg-primary">
          {product.name}
        </p>
        <p className="mt-0.5 text-[11px] text-fg-muted">
          {product.sku} · {product.category}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <span className="ds-numeric text-[14px] font-bold text-fg-primary">
            {formatBillingPrice(pricePaise)}
          </span>
          <StockStatusBadge
            severity={stockStatus.severity}
            label={stockStatus.label}
          />
          {pricePaise === null && (
            <span className="text-[10px] font-semibold text-warning-text">
              Price unset
            </span>
          )}
        </div>
        {isExceedingStock && (
          <p className="mt-0.5 text-[11px] font-medium text-warning-text">
            In cart ({inCartQty}) exceeds available ({rawAvail})
          </p>
        )}
      </div>

      <button
        type="button"
        data-testid={`quick-add-${product.sku}`}
        aria-label={`Add ${product.name} to bill`}
        onClick={() => onQuickAdd(product)}
        className={[
          "ds-focus-ring inline-flex min-h-touch min-w-[64px] shrink-0 items-center justify-center gap-1 rounded-lg px-2.5 text-[13px] font-semibold transition-colors active:scale-[0.98]",
          isBlockedStyle
            ? "border border-warning-border bg-warning-soft text-warning-text hover:bg-warning-soft/80"
            : "bg-brand-primary text-fg-on-brand hover:bg-brand-primary-hover",
        ].join(" ")}
      >
        <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
        <span>{inCartQty > 0 ? inCartQty : "Add"}</span>
      </button>
    </article>
  );
}
