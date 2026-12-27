import { ProductThumbnail } from "./ProductThumbnail";
import type { StockAlertEntry } from "./stockAlerts";
import { StockStatusBadge } from "./StockStatusBadge";

export interface StockAlertRowProps {
  entry: StockAlertEntry;
  onSelect: (entry: StockAlertEntry) => void;
}

/**
 * Compact tappable product alert row with 48×48 thumbnail, 2-line wrapped
 * product name + SKU, and non-overlapping status badge on the right.
 */
export function StockAlertRow({ entry, onSelect }: StockAlertRowProps) {
  const { product, alert } = entry;

  return (
    <button
      type="button"
      data-testid={`stock-alert-row-${product.sku}`}
      onClick={() => onSelect(entry)}
      aria-label={`${product.name}, SKU ${product.sku}, ${alert.label}`}
      className="ds-focus-ring flex min-h-[68px] w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle motion-reduce:transition-none sm:px-4"
    >
      <ProductThumbnail photo={product.photo} alt="" />

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="line-clamp-2 break-words text-[14px] font-semibold leading-[19px] text-fg-primary">
          {product.name}
        </span>
        <span className="ds-numeric text-[12px] font-medium leading-4 text-fg-muted">
          {product.sku}
        </span>
      </div>

      <StockStatusBadge severity={alert.severity} label={alert.label} />
    </button>
  );
}
