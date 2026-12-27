import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { BrandSelector } from "./BrandSelector";
import { formatMeasurementDisplay } from "./CategoryAttributeConfig";
import { CompatibleModelsSection } from "./CompatibleModelsSection";
import { DynamicAttributeRenderer } from "./DynamicAttributeRenderer";
import { ProductModelField } from "./ProductModelField";
import type { UseProductAttributesResult } from "./useProductAttributes";

export interface ProductSpecificationsSectionProps {
  attributes: UseProductAttributesResult;
  categorySelected: boolean;
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
  defaultOpen?: boolean;
}

/**
 * Collapsible optional Product Specifications section inside Add Product (Phase 07.4–07.5).
 *
 * Includes:
 * - Shared Brand selector & spare-part Model Number
 * - Data-driven category-based & custom attribute fields
 * - Compatible Models list (multiple appliance brand/model pairs per part)
 */
export function ProductSpecificationsSection({
  attributes,
  categorySelected,
  open: controlledOpen,
  onOpenChange,
  defaultOpen = false,
}: ProductSpecificationsSectionProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean) => {
    if (onOpenChange) onOpenChange(next);
    if (controlledOpen === undefined) setInternalOpen(next);
  };
  const panelId = useId();

  const summaryParts: string[] = [];
  if (attributes.values.brand.trim())
    summaryParts.push(attributes.values.brand.trim());
  if (attributes.values.modelNumber.trim()) {
    summaryParts.push(attributes.values.modelNumber.trim());
  }
  const cap = formatMeasurementDisplay(attributes.values.capacity);
  if (cap) summaryParts.push(cap);
  if (attributes.values.material.trim()) {
    summaryParts.push(attributes.values.material.trim());
  }
  if (attributes.values.compatibleModels.length > 0) {
    summaryParts.push(
      `${attributes.values.compatibleModels.length} compatible`,
    );
  }
  const summaryText =
    summaryParts.length > 0
      ? summaryParts.join(" · ")
      : "Specifications not set";

  return (
    <section
      data-testid="section-specifications"
      className="border-t border-edge-subtle"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        data-testid="section-specifications-toggle"
        onClick={() => setOpen(!open)}
        className="ds-focus-ring flex min-h-[56px] w-full items-center justify-between gap-3 py-3 text-left transition-colors duration-100 hover:text-fg-brand active:bg-surface-subtle"
      >
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-[15px] font-semibold leading-5 text-fg-primary">
              Product Specifications
            </h2>
            <span className="shrink-0 rounded-full bg-bg-subtle px-2 py-0.5 text-[11px] font-medium leading-4 text-fg-muted">
              Optional
            </span>
          </div>

          {!open && (
            <p
              data-testid="specifications-collapsed-summary"
              className="truncate text-[12px] leading-4 text-fg-muted"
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
          data-testid="section-specifications-content"
          className="flex flex-col gap-4 pb-5 pt-1"
        >
          {/* Shared Brand & Part Model Number */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <BrandSelector
              options={attributes.brandOptions}
              value={attributes.values.brand}
              onChange={attributes.setBrand}
            />

            <ProductModelField
              value={attributes.values.modelNumber}
              onChange={attributes.setModelNumber}
            />
          </div>

          {/* Data-driven category & custom fields */}
          {attributes.activeDefinitions.length > 0 && (
            <DynamicAttributeRenderer attributes={attributes} />
          )}

          {!categorySelected && (
            <p
              data-testid="specifications-no-category-hint"
              className="rounded-md bg-surface-subtle px-3 py-2 text-[12px] leading-[17px] text-fg-muted"
            >
              Select a category above to show relevant technical specifications.
              You can also keep Brand, Model Number, and Compatible Models empty
              or fill them without a category.
            </p>
          )}

          {/* Multiple compatible appliance models */}
          <CompatibleModelsSection
            entries={attributes.values.compatibleModels}
            brandSuggestions={attributes.brandOptions}
            onAdd={attributes.addCompatibleModel}
            onUpdate={attributes.updateCompatibleModel}
            onRemove={attributes.removeCompatibleModel}
          />
        </div>
      )}
    </section>
  );
}
