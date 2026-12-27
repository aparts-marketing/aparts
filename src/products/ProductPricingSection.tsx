import { ChevronDown, Lock } from "lucide-react";
import { useId, useState } from "react";
import { usePriceVisibility } from "../inventory/PriceVisibilityProvider";
import { CurrencyInput } from "./CurrencyInput";
import { getCollapsedPricingSummary } from "./productPricing";
import type { UseProductPricingResult } from "./useProductPricing";

export interface ProductPricingSectionProps {
  pricing: UseProductPricingResult;
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
  defaultOpen?: boolean;
}

/**
 * Collapsible optional Pricing section inside Add Product (Phase 07.4–07.5).
 *
 * - Single-column on mobile, multi-column on tablet/desktop.
 * - Collapsed summary respects Inventory price visibility preferences and
 *   NEVER exposes purchase cost.
 * - Purchase Price visible/editable strictly for `owner` role.
 * - Preserves all entered inputs when collapsed and reopened.
 */
export function ProductPricingSection({
  pricing,
  open: controlledOpen,
  onOpenChange,
  defaultOpen = false,
}: ProductPricingSectionProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean) => {
    if (onOpenChange) onOpenChange(next);
    if (controlledOpen === undefined) setInternalOpen(next);
  };
  const panelId = useId();
  const { mode: priceDisplayMode } = usePriceVisibility();

  const summaryText = getCollapsedPricingSummary(
    {
      wholesalePaise: pricing.paise.wholesalePaise,
      retailPaise: pricing.paise.retailPaise,
    },
    priceDisplayMode,
  );

  return (
    <section
      data-testid="section-pricing"
      className="border-t border-edge-subtle"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        data-testid="section-pricing-toggle"
        onClick={() => setOpen(!open)}
        className="ds-focus-ring flex min-h-[56px] w-full items-center justify-between gap-3 py-3 text-left transition-colors duration-100 hover:text-fg-brand active:bg-surface-subtle"
      >
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-[15px] font-semibold leading-5 text-fg-primary">
              Pricing
            </h2>
            <span className="shrink-0 rounded-full bg-bg-subtle px-2 py-0.5 text-[11px] font-medium leading-4 text-fg-muted">
              Optional
            </span>
          </div>

          {!open && (
            <p
              data-testid="pricing-collapsed-summary"
              className="ds-numeric truncate text-[12px] leading-4 text-fg-muted"
            >
              {summaryText}
            </p>
          )}
        </div>

        <ChevronDown
          size={18}
          strokeWidth={2}
          aria-hidden="true"
          className={[
            "shrink-0 text-fg-muted transition-transform duration-150 motion-reduce:transition-none",
            open ? "rotate-180" : "",
          ].join(" ")}
        />
      </button>

      {open && (
        <div
          id={panelId}
          data-testid="section-pricing-content"
          className="flex flex-col gap-4 pb-5 pt-1"
        >
          <div
            className={[
              "grid grid-cols-1 gap-4",
              pricing.canEditPurchasePrice
                ? "sm:grid-cols-3"
                : "sm:grid-cols-2",
            ].join(" ")}
          >
            {pricing.canEditPurchasePrice && (
              <CurrencyInput
                label="Purchase Price"
                value={pricing.values.purchasePrice}
                placeholder="Enter purchase price"
                helperText="Purchase price per piece"
                error={pricing.errors.purchasePrice}
                testId="price-purchase-input"
                onChange={(v) => pricing.setPrice("purchasePrice", v)}
                onBlur={() => pricing.markTouched("purchasePrice")}
              />
            )}

            <CurrencyInput
              label="Wholesale Price"
              value={pricing.values.wholesalePrice}
              placeholder="Enter wholesale price"
              helperText="Default wholesale selling price per piece"
              error={pricing.errors.wholesalePrice}
              warning={pricing.warnings.wholesale}
              testId="price-wholesale-input"
              onChange={(v) => pricing.setPrice("wholesalePrice", v)}
              onBlur={() => pricing.markTouched("wholesalePrice")}
            />

            <CurrencyInput
              label="Retail Price"
              value={pricing.values.retailPrice}
              placeholder="Enter retail price"
              helperText="Default retail selling price per piece"
              error={pricing.errors.retailPrice}
              warning={pricing.warnings.retail}
              testId="price-retail-input"
              onChange={(v) => pricing.setPrice("retailPrice", v)}
              onBlur={() => pricing.markTouched("retailPrice")}
            />
          </div>

          {pricing.canEditPurchasePrice && (
            <p className="flex items-start gap-1.5 rounded-md bg-surface-subtle px-2.5 py-2 text-[12px] leading-[17px] text-fg-muted">
              <Lock
                size={13}
                strokeWidth={2}
                aria-hidden="true"
                className="mt-0.5 shrink-0"
              />
              <span>
                Purchase price is Owner-only manual reference info. It does not
                add stock, create a purchase bill, or record supplier dues.
              </span>
            </p>
          )}
        </div>
      )}
    </section>
  );
}
