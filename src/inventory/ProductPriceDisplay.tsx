import { formatOptionalINRPaise } from "./productDisplay";
import {
  shouldShowRetailPrice,
  shouldShowWholesalePrice,
  type PriceDisplayMode,
} from "./priceVisibility";
import { usePriceVisibility } from "./PriceVisibilityProvider";

export interface ProductPriceDisplayProps {
  /** Retail selling price in integer paise, or null when missing. */
  retailPricePaise: number | null;
  /** Wholesale selling price in integer paise, or null when missing. */
  wholesalePricePaise: number | null;
  /** "columns" for List View (default); "rows" for compact Grid View cards. */
  layout?: "columns" | "rows";
  /** Optional explicit override; defaults to shared usePriceVisibility() mode. */
  mode?: PriceDisplayMode;
  className?: string;
}

/**
 * Reusable Retail & Wholesale price display supporting all four Phase 05.5
 * visibility modes: Both Prices, Retail Only, Wholesale Only, and Hide Prices.
 *
 * - Completely omits hidden price nodes (no DOM, label, tooltip, or ARIA leaks).
 * - Never exposes purchase cost or profit.
 * - Displays "—" for missing prices while keeping genuine ₹0 distinguishable.
 * - Preserves en-IN grouping and non-zero paise values without text clipping.
 */
export function ProductPriceDisplay({
  retailPricePaise,
  wholesalePricePaise,
  layout = "columns",
  mode: explicitMode,
  className,
}: ProductPriceDisplayProps) {
  const { mode: contextMode } = usePriceVisibility();
  const mode = explicitMode ?? contextMode;

  const showRetail = shouldShowRetailPrice(mode);
  const showWholesale = shouldShowWholesalePrice(mode);

  if (!showRetail && !showWholesale) {
    return null;
  }

  const isSinglePrice = showRetail !== showWholesale;
  const retailText = showRetail ? formatOptionalINRPaise(retailPricePaise) : "";
  const wholesaleText = showWholesale
    ? formatOptionalINRPaise(wholesalePricePaise)
    : "";
  const retailMissing = retailText === "—";
  const wholesaleMissing = wholesaleText === "—";

  if (layout === "rows") {
    return (
      <div
        data-testid="product-price-display"
        data-price-mode={mode}
        className={["flex flex-col gap-0.5", className ?? ""]
          .filter(Boolean)
          .join(" ")}
      >
        {showRetail && (
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <span className="text-[11px] font-medium leading-4 text-fg-muted">
              Retail
            </span>
            <span
              data-testid="product-retail-price"
              className={[
                "ds-numeric break-words leading-[18px]",
                isSinglePrice
                  ? "text-[14px] font-bold sm:text-[15px]"
                  : "text-[13px] font-semibold sm:text-[14px]",
                retailMissing ? "text-fg-muted" : "text-fg-primary",
              ].join(" ")}
            >
              {retailText}
            </span>
          </div>
        )}

        {showWholesale && (
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <span className="text-[11px] font-medium leading-4 text-fg-muted">
              Wholesale
            </span>
            <span
              data-testid="product-wholesale-price"
              className={[
                "ds-numeric break-words leading-[18px]",
                isSinglePrice
                  ? "text-[14px] font-bold sm:text-[15px]"
                  : "text-[13px] font-medium",
                wholesaleMissing
                  ? "text-fg-muted"
                  : isSinglePrice
                    ? "text-fg-primary"
                    : "text-fg-secondary",
              ].join(" ")}
            >
              {wholesaleText}
            </span>
          </div>
        )}
      </div>
    );
  }

  // Single-price List View layout: concise, emphasized, zero wasted blank column.
  if (isSinglePrice) {
    const label = showRetail ? "Retail" : "Wholesale";
    const text = showRetail ? retailText : wholesaleText;
    const missing = showRetail ? retailMissing : wholesaleMissing;
    const testId = showRetail
      ? "product-retail-price"
      : "product-wholesale-price";

    return (
      <div
        data-testid="product-price-display"
        data-price-mode={mode}
        className={["flex flex-col", className ?? ""].filter(Boolean).join(" ")}
      >
        <span className="text-[11px] font-medium leading-[14px] text-fg-muted">
          {label}
        </span>
        <span
          data-testid={testId}
          className={[
            "ds-numeric break-words text-[15px] font-bold leading-5 sm:text-[16px]",
            missing ? "text-fg-muted" : "text-fg-primary",
          ].join(" ")}
        >
          {text}
        </span>
      </div>
    );
  }

  return (
    <div
      data-testid="product-price-display"
      data-price-mode={mode}
      className={[
        "flex flex-wrap items-start gap-x-4 gap-y-1 min-[360px]:grid min-[360px]:max-w-[280px] min-[360px]:grid-cols-2 min-[360px]:gap-x-3",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex min-w-0 flex-col">
        <span className="text-[11px] font-medium leading-[14px] text-fg-muted">
          Retail
        </span>
        <span
          data-testid="product-retail-price"
          className={[
            "ds-numeric break-words text-[14px] font-semibold leading-5",
            retailMissing ? "text-fg-muted" : "text-fg-primary",
          ].join(" ")}
        >
          {retailText}
        </span>
      </div>

      <div className="flex min-w-0 flex-col">
        <span className="text-[11px] font-medium leading-[14px] text-fg-muted">
          Wholesale
        </span>
        <span
          data-testid="product-wholesale-price"
          className={[
            "ds-numeric break-words text-[14px] font-medium leading-5",
            wholesaleMissing ? "text-fg-muted" : "text-fg-secondary",
          ].join(" ")}
        >
          {wholesaleText}
        </span>
      </div>
    </div>
  );
}
