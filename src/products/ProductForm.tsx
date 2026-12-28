import { AlertCircle, CheckCircle2, X } from "lucide-react";
import type { ReactNode } from "react";
import { CategorySelector } from "./CategorySelector";
import { ProductFormActions } from "./ProductFormActions";
import { ProductNameField } from "./ProductNameField";
import { ProductPhotoSection } from "./ProductPhotoSection";
import { ProductPricingSection } from "./ProductPricingSection";
import { ProductSKUDisplay } from "./ProductSKUDisplay";
import { ProductSpecificationsSection } from "./ProductSpecificationsSection";
import { ProductStockTrackingSection } from "./ProductStockTrackingSection";
import { SubcategorySelector } from "./SubcategorySelector";
import type { UseProductAttributesResult } from "./useProductAttributes";
import type { UseProductFormResult } from "./useProductForm";
import type { UseProductPhotosResult } from "./useProductPhotos";
import type { UseProductPricingResult } from "./useProductPricing";
import type { UseProductStockTrackingResult } from "./useProductStockTracking";

export interface ProductFormProps {
  form: UseProductFormResult;
  photoManager: UseProductPhotosResult;
  pricing: UseProductPricingResult;
  attributes: UseProductAttributesResult;
  stockTracking: UseProductStockTrackingResult;
  onCancel: () => void;
  /** Intercepts category selection/clearing to warn before dropping populated specs. */
  onRequestCategoryChange?: (nextCategoryId: string | null) => void;
  /** Optional inline "+ Add Subcategory" trigger inside SubcategorySelector. */
  onAddSubcategory?: () => void;
  /** Live duplicate warning / similar products panel rendered directly under Product Name. */
  nameValidationSlot?: ReactNode;
  /** Primary Save Product handler (runs full validation & atomic DB commit). */
  onSave?: () => void;
  /** Secondary Save & Add Another handler. */
  onSaveAndAddAnother?: () => void;
  saving?: boolean;
  photoValidationError?: string | null;
  submitError?: string | null;
  onDismissSubmitError?: () => void;
  successBanner?: string | null;
  onDismissSuccessBanner?: () => void;
  pricingOpen?: boolean;
  onPricingOpenChange?: (next: boolean) => void;
  specsOpen?: boolean;
  onSpecsOpenChange?: (next: boolean) => void;
  stockOpen?: boolean;
  onStockOpenChange?: (next: boolean) => void;
}

/**
 * Single vertically scrollable mobile-first Product Form (Phase 07.1–07.5).
 *
 * Exact section order:
 * A. Product Photos (required — Phase 07.2 camera, gallery, compression & management)
 * B. Product Name + Duplicate / Similar Product Suggestions (Phase 07.1 & 07.3)
 * C. Automatic SKU (read-only — Assigned on save / non-reused)
 * D. Category (optional — searchable bottom sheet)
 * E. Subcategory (optional — dependent searchable bottom sheet)
 * F. Pricing (collapsible optional — Phase 07.4)
 * G. Product Specifications & Compatible Models (collapsible optional — Phase 07.4)
 * H. Stock Tracking (collapsible — Phase 07.5 Counted / Manual, opening stock unset)
 * I. Form Actions (sticky Cancel + Save & Add Another + Save Product)
 */
export function ProductForm({
  form,
  photoManager,
  pricing,
  attributes,
  stockTracking,
  onCancel,
  onRequestCategoryChange,
  onAddSubcategory,
  nameValidationSlot,
  onSave,
  onSaveAndAddAnother,
  saving = false,
  photoValidationError = null,
  submitError = null,
  onDismissSubmitError,
  successBanner = null,
  onDismissSuccessBanner,
  pricingOpen,
  onPricingOpenChange,
  specsOpen,
  onSpecsOpenChange,
  stockOpen,
  onStockOpenChange,
}: ProductFormProps) {
  // Exact duplicates strictly block saving (no "Continue Anyway").
  // Other validation errors (missing photo/name, bad price/threshold) run on submit
  // so the form can expand the relevant section and scroll straight to the field.
  const saveBlockedByDuplicate = Boolean(form.exactDuplicate);
  const saveDisabled = !onSave || saveBlockedByDuplicate || saving;

  const helperNote = saving
    ? "Saving product on this device..."
    : saveBlockedByDuplicate
      ? "Resolve the duplicate product name before saving."
      : photoManager.isProcessing
        ? "Please wait while photos are processing."
        : !onSave
          ? "Product saving is unavailable."
          : undefined;

  return (
    <form
      noValidate
      data-testid="product-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!saveDisabled && onSave) {
          onSave();
        }
      }}
      className="flex min-h-[calc(100dvh-56px-env(safe-area-inset-top))] w-full flex-col bg-surface lg:min-h-[calc(100dvh-60px-env(safe-area-inset-top))]"
    >
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-5 pb-8 md:px-6 lg:px-8">
        {successBanner && (
          <div
            role="status"
            data-testid="save-add-another-banner"
            className="mb-4 flex items-start justify-between gap-2 rounded-lg border border-success-border bg-success-soft px-3 py-2.5 text-[13px] font-medium leading-[18px] text-success-text"
          >
            <div className="flex min-w-0 items-start gap-2">
              <CheckCircle2
                size={16}
                strokeWidth={2.2}
                aria-hidden="true"
                className="mt-0.5 shrink-0"
              />
              <span className="min-w-0 break-words">{successBanner}</span>
            </div>
            {onDismissSuccessBanner && (
              <button
                type="button"
                aria-label="Dismiss success message"
                onClick={onDismissSuccessBanner}
                className="ds-focus-ring inline-flex h-6 w-6 shrink-0 items-center justify-center rounded hover:bg-black/5"
              >
                <X size={14} strokeWidth={2.2} aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            data-testid="product-submit-error"
            className="mb-4 flex items-start justify-between gap-2 rounded-lg border border-error-border bg-error-soft px-3 py-2.5 text-[13px] font-medium leading-[18px] text-error-text"
          >
            <div className="flex min-w-0 items-start gap-2">
              <AlertCircle
                size={16}
                strokeWidth={2.2}
                aria-hidden="true"
                className="mt-0.5 shrink-0"
              />
              <span className="min-w-0 break-words">{submitError}</span>
            </div>
            {onDismissSubmitError && (
              <button
                type="button"
                aria-label="Dismiss error"
                onClick={onDismissSubmitError}
                className="ds-focus-ring inline-flex h-6 w-6 shrink-0 items-center justify-center rounded hover:bg-black/5"
              >
                <X size={14} strokeWidth={2.2} aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* A. Product Photos (Phase 07.2 & 07.5) */}
        <div id="product-form-section-photos">
          <ProductPhotoSection
            photoManager={photoManager}
            productName={form.values.name}
            skuLabel={
              form.skuIsAssignedOnSave
                ? "Assigned on save"
                : form.skuDisplayText
            }
            validationError={photoValidationError}
          />
        </div>

        {/* B & C. Product Name + Live Duplicate/Similar Panel + Automatic SKU */}
        <section
          id="product-form-section-name"
          aria-label="Product identity"
          className="flex flex-col gap-4 border-t border-edge-subtle py-5"
        >
          <ProductNameField
            value={form.values.name}
            onChange={form.setName}
            onBlur={form.markNameTouched}
            error={form.nameError}
            exactDuplicate={form.exactDuplicate}
            hideBuiltInDuplicateBox={Boolean(nameValidationSlot)}
          />

          {nameValidationSlot}

          <ProductSKUDisplay
            value={form.skuDisplayText}
            isAssignedOnSave={form.skuIsAssignedOnSave}
            previewCandidate={form.skuPreviewCandidate}
          />
        </section>

        {/* D & E. Category + Subcategory */}
        <section
          aria-label="Classification"
          className="flex flex-col gap-4 border-t border-edge-subtle py-5"
        >
          <CategorySelector
            categories={form.selectableCategories}
            selectedCategoryId={form.values.categoryId}
            selectedCategory={form.selectedCategory}
            onSelect={(id) =>
              onRequestCategoryChange
                ? onRequestCategoryChange(id)
                : form.setCategoryId(id)
            }
            onClear={() =>
              onRequestCategoryChange
                ? onRequestCategoryChange(null)
                : form.clearCategory()
            }
          />

          <SubcategorySelector
            subcategories={form.selectableSubcategories}
            selectedSubcategoryId={form.values.subcategoryId}
            selectedSubcategory={form.selectedSubcategory}
            disabled={form.subcategoryDisabled}
            onAddSubcategory={onAddSubcategory}
            onSelect={form.setSubcategoryId}
            onClear={form.clearSubcategory}
          />
        </section>

        {/* F, G, H. Reusable collapsible optional sections */}
        <div className="flex flex-col border-b border-edge-subtle">
          <div id="product-form-section-pricing">
            <ProductPricingSection
              pricing={pricing}
              open={pricingOpen}
              onOpenChange={onPricingOpenChange}
            />
          </div>

          <div id="product-form-section-specs">
            <ProductSpecificationsSection
              attributes={attributes}
              categorySelected={Boolean(form.values.categoryId)}
              open={specsOpen}
              onOpenChange={onSpecsOpenChange}
            />
          </div>

          <div id="product-form-section-stock">
            <ProductStockTrackingSection
              stockTracking={stockTracking}
              open={stockOpen}
              onOpenChange={onStockOpenChange}
            />
          </div>
        </div>
      </div>

      {/* I. Sticky bottom form actions */}
      <ProductFormActions
        onCancel={onCancel}
        saveDisabled={saveDisabled}
        saving={saving}
        disabledReason={helperNote}
        showSaveAndAddAnother={Boolean(onSaveAndAddAnother)}
        onSaveAndAddAnother={onSaveAndAddAnother}
      />
    </form>
  );
}
