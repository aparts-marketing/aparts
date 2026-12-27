import { Image } from "lucide-react";
import { evaluateProductStock, StockStatusBadge } from "../home";
import type { InventoryProduct } from "./inventoryData";
import type { InventoryViewMode } from "./ProductListToolbar";

export interface ProductContentAreaProps {
  products: readonly InventoryProduct[];
  viewMode: InventoryViewMode;
  /** When true (?filter=stock-alerts), displays status badge on temporary rows. */
  showStockAlertStatus?: boolean;
  onSelectProduct: (product: InventoryProduct) => void;
}

/**
 * Responsive product listing container supporting List and Grid layout modes.
 * Renders lightweight temporary rows showing only product names and reserved
 * thumbnail space — detailed product cards will be built in Phase 05.2.
 * Never exposes purchase prices or supplier costs.
 */
export function ProductContentArea({
  products,
  viewMode,
  showStockAlertStatus = false,
  onSelectProduct,
}: ProductContentAreaProps) {
  if (viewMode === "grid") {
    return (
      <div
        data-testid="inventory-product-content"
        data-view-mode="grid"
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
      >
        {products.map((product) => {
          const alert = showStockAlertStatus
            ? evaluateProductStock(product)
            : null;
          return (
            <button
              key={product.sku}
              type="button"
              data-testid={`inventory-item-${product.sku}`}
              onClick={() => onSelectProduct(product)}
              className="ds-focus-ring flex min-h-[120px] min-w-0 flex-col items-start gap-2.5 rounded-lg border border-edge-subtle bg-surface p-3 text-left shadow-xs transition-colors duration-100 hover:border-edge-default hover:bg-surface-subtle active:bg-bg-subtle motion-reduce:transition-none"
            >
              {/* Reserved thumbnail placeholder (detailed photos added in Phase 05.2) */}
              <span
                aria-hidden="true"
                className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-dashed border-edge-default bg-surface-subtle text-fg-muted"
              >
                <Image size={18} strokeWidth={1.75} />
              </span>

              <span className="line-clamp-2 w-full break-words text-[14px] font-medium leading-[19px] text-fg-primary">
                {product.name}
              </span>

              {alert && (
                <StockStatusBadge
                  severity={alert.severity}
                  label={alert.label}
                />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      data-testid="inventory-product-content"
      data-view-mode="list"
      className="divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle bg-surface shadow-xs"
    >
      {products.map((product) => {
        const alert = showStockAlertStatus
          ? evaluateProductStock(product)
          : null;
        return (
          <button
            key={product.sku}
            type="button"
            data-testid={`inventory-item-${product.sku}`}
            onClick={() => onSelectProduct(product)}
            className="ds-focus-ring flex min-h-[68px] w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle motion-reduce:transition-none sm:px-4"
          >
            {/* Reserved 48×48 thumbnail space (detailed cards added in Phase 05.2) */}
            <span
              aria-hidden="true"
              className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-dashed border-edge-default bg-surface-subtle text-fg-muted"
            >
              <Image size={18} strokeWidth={1.75} />
            </span>

            <span className="line-clamp-2 min-w-0 flex-1 break-words text-[14px] font-medium leading-[19px] text-fg-primary">
              {product.name}
            </span>

            {alert && (
              <StockStatusBadge severity={alert.severity} label={alert.label} />
            )}
          </button>
        );
      })}
    </div>
  );
}
