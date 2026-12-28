import { EyeOff, Lock } from "lucide-react";
import { formatINRPaise, MASKED_AMOUNT } from "../../home/CurrencyFormatter";
import {
  getPriceDisplayOption,
  shouldShowRetailPrice,
  shouldShowWholesalePrice,
  type PriceDisplayMode,
} from "../../inventory/priceVisibility";
import type { UserRole } from "../../more/menuConfig";
import {
  calculateProfitMargin,
  formatOptionalPrice,
} from "../productDetailsUtils";
import type { ProductDetailsRecord } from "../types";

export interface ProductPricingCardProps {
  record: ProductDetailsRecord;
  role: UserRole;
  priceDisplayMode: PriceDisplayMode;
  hideFinancialAmounts?: boolean;
}

/**
 * Read-only Pricing Information card enforcing strict privacy rules:
 * - Unknown prices ALWAYS display "Not set" (never converted to ₹0).
 * - Genuine ₹0 selling prices remain visibly ₹0.
 * - Respects existing Inventory PriceDisplayMode (retail, wholesale, both, hidden).
 * - Respects shared financial privacy masking (₹••••).
 * - Purchase price and Profit Margin are strictly OWNER-ONLY — never rendered
 *   for Employee ("admin") accounts in DOM, text, tooltips, or aria-labels.
 */
export function ProductPricingCard({
  record,
  role,
  priceDisplayMode,
  hideFinancialAmounts = false,
}: ProductPricingCardProps) {
  const isOwner = role === "owner";
  const { product } = record;
  const showRetail = shouldShowRetailPrice(priceDisplayMode);
  const showWholesale = shouldShowWholesalePrice(priceDisplayMode);
  const allSellingHidden = priceDisplayMode === "hidden";

  const purchasePricePaise = isOwner
    ? (record.ownerOnly?.purchasePricePaise ?? null)
    : null;
  const mrpPaise = record.mrpPaise ?? null;

  const retailMargin = isOwner
    ? calculateProfitMargin(purchasePricePaise, product.retailPricePaise, role)
    : null;
  const wholesaleMargin = isOwner
    ? calculateProfitMargin(
        purchasePricePaise,
        product.wholesalePricePaise,
        role,
      )
    : null;

  const formatMargin = (
    margin: NonNullable<ReturnType<typeof calculateProfitMargin>>,
  ) => {
    if (hideFinancialAmounts) return MASKED_AMOUNT;
    const amt = formatINRPaise(margin.profitPaise);
    return margin.marginPercent !== null
      ? `${amt} (${margin.marginPercent}%)`
      : amt;
  };

  return (
    <section
      data-testid="pd-pricing-card"
      className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-bold leading-5 text-fg-primary">
          Pricing Information
        </h2>
        <span className="rounded-full border border-edge-subtle bg-surface-subtle px-2.5 py-0.5 text-[11px] font-semibold text-fg-secondary">
          {getPriceDisplayOption(priceDisplayMode).label}
        </span>
      </div>

      {allSellingHidden && !isOwner ? (
        <div
          data-testid="pd-prices-hidden-notice"
          className="flex items-center gap-2 rounded-lg border border-edge-subtle bg-surface-subtle px-3.5 py-3 text-[13px] text-fg-secondary"
        >
          <EyeOff size={16} aria-hidden="true" className="shrink-0" />
          <span>Prices are hidden based on your display preference.</span>
        </div>
      ) : (
        <dl className="divide-y divide-edge-subtle rounded-lg border border-edge-subtle bg-surface-subtle/60 px-3.5 text-[13px]">
          {allSellingHidden && (
            <div className="flex items-center gap-2 py-2.5 text-[12px] text-fg-secondary">
              <EyeOff size={15} aria-hidden="true" className="shrink-0" />
              <span>Selling prices are currently hidden.</span>
            </div>
          )}

          {showRetail && (
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="font-medium text-fg-secondary">Retail Price</dt>
              <dd
                data-testid="pd-retail-price"
                className="ds-numeric text-right text-[15px] font-bold text-fg-primary"
              >
                {formatOptionalPrice(
                  product.retailPricePaise,
                  hideFinancialAmounts,
                )}
              </dd>
            </div>
          )}

          {showWholesale && (
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="font-medium text-fg-secondary">Wholesale Price</dt>
              <dd
                data-testid="pd-wholesale-price"
                className="ds-numeric text-right text-[15px] font-bold text-fg-primary"
              >
                {formatOptionalPrice(
                  product.wholesalePricePaise,
                  hideFinancialAmounts,
                )}
              </dd>
            </div>
          )}

          {!allSellingHidden && mrpPaise !== null && (
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="font-medium text-fg-secondary">MRP</dt>
              <dd
                data-testid="pd-mrp-price"
                className="ds-numeric text-right font-semibold text-fg-primary"
              >
                {formatOptionalPrice(mrpPaise, hideFinancialAmounts)}
              </dd>
            </div>
          )}

          {/* Owner-only confidential cost & margin rows */}
          {isOwner && (
            <>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="inline-flex items-center gap-1.5 font-medium text-fg-secondary">
                  <Lock
                    size={13}
                    className="text-fg-muted"
                    aria-hidden="true"
                  />
                  <span>Purchase Price</span>
                </dt>
                <dd
                  data-testid="pd-purchase-price"
                  className="ds-numeric text-right font-semibold text-fg-primary"
                >
                  {formatOptionalPrice(
                    purchasePricePaise,
                    hideFinancialAmounts,
                  )}
                </dd>
              </div>

              {showRetail && retailMargin && (
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="font-medium text-fg-secondary">
                    Retail Margin
                  </dt>
                  <dd
                    data-testid="pd-retail-margin"
                    className={[
                      "ds-numeric text-right font-semibold",
                      retailMargin.isLoss
                        ? "text-error-text"
                        : "text-success-text",
                    ].join(" ")}
                  >
                    {formatMargin(retailMargin)}
                  </dd>
                </div>
              )}

              {showWholesale && wholesaleMargin && (
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="font-medium text-fg-secondary">
                    Wholesale Margin
                  </dt>
                  <dd
                    data-testid="pd-wholesale-margin"
                    className={[
                      "ds-numeric text-right font-semibold",
                      wholesaleMargin.isLoss
                        ? "text-error-text"
                        : "text-success-text",
                    ].join(" ")}
                  >
                    {formatMargin(wholesaleMargin)}
                  </dd>
                </div>
              )}
            </>
          )}
        </dl>
      )}
    </section>
  );
}
