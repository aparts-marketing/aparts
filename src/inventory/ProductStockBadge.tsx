import { StockStatusBadge } from "../home";
import type { StockAlertProduct } from "../home/stockAlerts";
import { formatProductStockStatus } from "./StockStatusFormatter";

export interface ProductStockBadgeProps {
  product: StockAlertProduct;
  /** Optional handler to open the read-only Stock Information sheet. */
  onClick?: (
    product: StockAlertProduct,
    triggerEl?: HTMLElement | null,
  ) => void;
  className?: string;
}

/**
 * Reusable inventory stock badge powered by StockStatusFormatter.
 * When interactive (onClick provided), exposes a guaranteed 44px touch target
 * without enlarging the visible pill and stops propagation so parent cards do
 * not navigate accidentally.
 */
export function ProductStockBadge({
  product,
  onClick,
  className,
}: ProductStockBadgeProps) {
  const status = formatProductStockStatus(product);
  const isManual = status.trackingMode === "manual" && status.isConfigured;

  const badge = (
    <StockStatusBadge
      severity={status.severity}
      label={status.label}
      manualIndicator={isManual}
    />
  );

  if (!onClick) {
    return badge;
  }

  const trackingLabel =
    status.trackingMode === "manual" ? "Manual tracking" : "Counted tracking";

  return (
    <button
      type="button"
      data-testid={`stock-badge-${product.sku}`}
      aria-label={`${product.name} stock: ${status.label} (${trackingLabel}). View stock information`}
      onClick={(e) => {
        e.stopPropagation();
        onClick(product, e.currentTarget);
      }}
      className={[
        "ds-focus-ring relative z-10 -my-2.5 inline-flex min-h-touch max-w-full shrink-0 items-center rounded-full px-0.5 py-2.5 transition-opacity duration-100 hover:opacity-90 active:opacity-75 motion-reduce:transition-none",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {badge}
    </button>
  );
}
