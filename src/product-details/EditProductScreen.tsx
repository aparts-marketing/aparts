import { useNavigationGuard } from "../app/NavigationGuardContext";
import { AlertCircle, ArrowLeft, Lock } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, StatusBadge, TextInput } from "../design-system";
import { StockStatusBadge } from "../home/StockStatusBadge";
import { formatProductStockStatus } from "../inventory/StockStatusFormatter";
import type { UserRole } from "../more/menuConfig";
import { CategoryChangeConfirmDialog } from "../products/CategoryChangeConfirmDialog";
import {
  defaultCategoryCatalog,
  getSelectableCategories,
  getSelectableSubcategories,
} from "../products/categoryData";
import { DiscardChangesDialog } from "../products/DiscardChangesDialog";
import type { ProductDuplicateCandidate } from "../products/DuplicateProductDetector";
import {
  getBelowCostWarnings,
  parseOptionalPriceToPaise,
} from "../products/productPricing";
import type { EditProductFormValues } from "./editProductTypes";
import {
  findIncompatibleDynamicSpecs,
  getEditableDynamicFieldsForCategory,
  hasEditProductChanges,
  recordToEditFormValues,
  stripDynamicSpecKeys,
  validateEditProductForm,
} from "./editProductUtils";
import { EditProductPhotoManager } from "./components/EditProductPhotoManager";
import type { ProductDetailsRecord } from "./types";

export interface EditProductScreenProps {
  focusPricing?: boolean;
  record: ProductDetailsRecord;
  allCatalogProducts: readonly ProductDuplicateCandidate[];
  role: UserRole;
  onCancel: () => void;
  /** Performs the save; throw Error to keep edits on screen for recovery. */
  onSave: (values: EditProductFormValues) => void | Promise<void>;
}

/**
 * Complete mobile-first Edit Product screen.
 *
 * - Single vertically scrollable form following Add Product visual conventions.
 * - Sticky bottom Cancel / Save Changes bar respecting safe areas & >= 44px touch targets.
 * - Protects SKU, Product ID, Created Date, transaction references, stock qty,
 *   tracking mode, and unit (direct stock edits belong to Stock Adjustment).
 * - Owner-only Purchase Price & Owner Notes; hidden values preserved during Employee edits.
 * - Reuses CategoryChangeConfirmDialog, DiscardChangesDialog, DuplicateProductDetector,
 *   SimilarProductEngine, and ProductPhoto compression/viewer services.
 */
export function EditProductScreen({
  focusPricing,
  record,
  allCatalogProducts,
  role,
  onCancel,
  onSave,
}: EditProductScreenProps) {
  const pricingRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (focusPricing) {
      const id = requestAnimationFrame(() =>
        pricingRef.current?.scrollIntoView({ block: "center" }),
      );
      return () => cancelAnimationFrame(id);
    }
  }, [focusPricing]);
  const isOwner = role === "owner";
  const initialValues = useMemo(
    () => recordToEditFormValues(record, role),
    [record, role],
  );
  const [values, setValues] = useState<EditProductFormValues>(initialValues);
  const [saving, setSaving] = useState(false);
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showDiscardDialog, setShowDiscardDialog] = useState(false);
  const [pendingCategory, setPendingCategory] = useState<{
    id: string | null;
    name: string;
    incompatibleKeys: string[];
    incompatibleLabels: string[];
  } | null>(null);

  const saveLockRef = useRef(false);
  const sessionBlobUrlsRef = useRef<Set<string>>(new Set());
  const allowPopRef = useRef(false);

  const stockStatus = formatProductStockStatus(record.product);
  const selectableCategories = useMemo(
    () => getSelectableCategories(defaultCategoryCatalog.categories),
    [],
  );
  const selectableSubcategories = useMemo(
    () =>
      getSelectableSubcategories(
        defaultCategoryCatalog.subcategories,
        values.categoryId,
      ),
    [values.categoryId],
  );
  const dynamicFields = useMemo(
    () =>
      getEditableDynamicFieldsForCategory(
        values.categoryId,
        values.subcategoryId,
      ),
    [values.categoryId, values.subcategoryId],
  );

  const isDirty = useMemo(
    () => hasEditProductChanges(values, initialValues, role),
    [values, initialValues, role],
  );

  const validation = useMemo(
    () => validateEditProductForm(values, record, allCatalogProducts, role),
    [values, record, allCatalogProducts, role],
  );

  const belowCostWarnings = useMemo(() => {
    if (!isOwner) return {};
    return getBelowCostWarnings(
      {
        purchasePaise: parseOptionalPriceToPaise(values.purchasePrice).paise,
        wholesalePaise: parseOptionalPriceToPaise(values.wholesalePrice).paise,
        retailPaise: parseOptionalPriceToPaise(values.retailPrice).paise,
      },
      role,
    );
  }, [
    isOwner,
    values.purchasePrice,
    values.wholesalePrice,
    values.retailPrice,
    role,
  ]);

  const canSave = isDirty && validation.valid && !saving && !photoProcessing;

  // Cleanup any unsaved session object URLs when leaving without saving
  const revokeSessionUrls = () => {
    for (const url of sessionBlobUrlsRef.current) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore already-revoked URLs.
      }
    }
    sessionBlobUrlsRef.current.clear();
  };

  // Protect browser refresh / tab close when dirty
  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const guard = useNavigationGuard();
  const pendingNavigation = useRef<(() => void) | null>(null);
  useEffect(() =>
    guard?.registerGuard({
      isDirty: () => isDirty,
      requestBack: requestExit,
      requestLeave: (proceed) => {
        pendingNavigation.current = proceed;
        setShowDiscardDialog(true);
      },
    }),
  );
  // Protect browser Back button when dirty
  useEffect(() => {
    if (!isDirty || allowPopRef.current) return;
    window.history.pushState(
      { ...window.history.state, apartsEditGuard: true },
      "",
    );
    const handlePopState = () => {
      if (allowPopRef.current) return;
      setShowDiscardDialog(true);
      window.history.pushState(
        { ...window.history.state, apartsEditGuard: true },
        "",
      );
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      if (guard && window.history.state?.apartsEditGuard) window.history.back();
    };
  }, [isDirty]);

  function requestExit() {
    if (!isDirty) {
      revokeSessionUrls();
      onCancel();
      return;
    }
    setShowDiscardDialog(true);
  }

  function confirmDiscard() {
    allowPopRef.current = true;
    setShowDiscardDialog(false);
    revokeSessionUrls();
    const proceed = pendingNavigation.current;
    pendingNavigation.current = null;
    if (proceed && window.history.state?.apartsEditGuard)
      window.addEventListener("popstate", proceed, { once: true });
    else proceed?.();
    onCancel();
  }

  function handleSelectCategory(nextCatIdRaw: string) {
    const nextCatId = nextCatIdRaw || null;
    const nextCat = nextCatId
      ? (selectableCategories.find((c) => c.id === nextCatId) ?? null)
      : null;
    const nextCatName = nextCat?.name ?? "";

    if (nextCatId === values.categoryId) return;

    const incompatible = findIncompatibleDynamicSpecs(
      values.dynamicValues,
      nextCatId,
      null,
    );
    if (incompatible.keys.length > 0) {
      setPendingCategory({
        id: nextCatId,
        name: nextCatName,
        incompatibleKeys: incompatible.keys,
        incompatibleLabels: incompatible.labels,
      });
      return;
    }

    setValues((prev) => ({
      ...prev,
      categoryId: nextCatId,
      categoryName: nextCatName,
      subcategoryId: null,
      subcategoryName: "",
    }));
  }

  function confirmPendingCategoryChange() {
    if (!pendingCategory) return;
    setValues((prev) => ({
      ...prev,
      categoryId: pendingCategory.id,
      categoryName: pendingCategory.name,
      subcategoryId: null,
      subcategoryName: "",
      dynamicValues: stripDynamicSpecKeys(
        prev.dynamicValues,
        pendingCategory.incompatibleKeys,
      ),
    }));
    setPendingCategory(null);
  }

  async function handleSave() {
    if (!canSave || saveLockRef.current) return;
    saveLockRef.current = true;
    setSaving(true);
    setSubmitError(null);
    try {
      await onSave(values);
      allowPopRef.current = true;
    } catch (err) {
      // Preserve every single unsaved edit so user can fix or retry cleanly!
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Unable to save changes. Please try again.",
      );
    } finally {
      saveLockRef.current = false;
      setSaving(false);
    }
  }

  return (
    <div
      data-testid="edit-product-screen"
      className="mx-auto flex w-full max-w-3xl flex-col gap-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))]"
    >
      {/* Sticky Header */}
      <header className="sticky top-0 z-20 -mx-4 flex items-center justify-between gap-2 border-b border-edge-subtle bg-surface/95 px-3 py-2.5 backdrop-blur-sm md:-mx-6 md:px-6 lg:static lg:mx-0 lg:rounded-xl lg:border lg:px-4">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            data-testid="edit-back-button"
            aria-label="Back to product details"
            onClick={requestExit}
            className="ds-focus-ring -ml-1.5 inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-primary hover:bg-bg-subtle"
          >
            <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-[18px] font-bold leading-6 text-fg-primary">
              Edit Product
            </h1>
            <p className="ds-numeric truncate text-[12px] text-fg-muted">
              {record.product.sku}
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="edit-cancel-header"
          onClick={requestExit}
          className="ds-focus-ring inline-flex min-h-touch items-center rounded-md px-3 text-[13px] font-semibold text-fg-secondary hover:bg-bg-subtle hover:text-fg-primary"
        >
          Cancel
        </button>
      </header>

      {/* Protected Read-Only Identity Summary */}
      <section
        data-testid="edit-protected-summary"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-edge-subtle bg-surface-subtle px-3.5 py-3 text-[12px]"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1 font-semibold text-fg-secondary">
            <Lock size={12} aria-hidden="true" />
            Protected
          </span>
          <span className="ds-numeric font-semibold text-fg-primary">
            SKU: {record.product.sku}
          </span>
          {record.productReference && (
            <span className="ds-numeric text-fg-muted">
              Ref: {record.productReference}
            </span>
          )}
          <StatusBadge
            variant={record.product.archived ? "warning" : "success"}
            dot
          >
            {record.product.archived ? "Archived" : "Active"}
          </StatusBadge>
        </div>

        <StockStatusBadge
          severity={stockStatus.severity}
          label={stockStatus.label}
          manualIndicator={
            stockStatus.trackingMode === "manual" && stockStatus.isConfigured
          }
        />
      </section>

      {/* Save Failure Banner (edits remain intact!) */}
      {submitError && (
        <div
          role="alert"
          data-testid="edit-save-error"
          className="flex items-start gap-2 rounded-lg border border-error-border bg-error-soft p-3 text-[13px] text-error-text"
        >
          <AlertCircle
            size={18}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <span>{submitError}</span>
        </div>
      )}

      {/* A. Product Photos */}
      <EditProductPhotoManager
        productName={values.name}
        sku={record.product.sku}
        photos={values.photos}
        error={validation.errors.photos}
        onChangePhotos={(photos) => setValues((prev) => ({ ...prev, photos }))}
        onProcessingChange={setPhotoProcessing}
        onRegisterSessionUrl={(url) => sessionBlobUrlsRef.current.add(url)}
      />

      {/* B. Basic Identity */}
      <section className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs sm:p-4">
        <h2 className="text-[15px] font-bold text-fg-primary">
          Product Details
        </h2>

        <TextInput
          label="Product Name *"
          data-testid="edit-name-input"
          value={values.name}
          onChange={(e) =>
            setValues((prev) => ({ ...prev, name: e.target.value }))
          }
          error={validation.errors.name}
          placeholder="Enter product name"
        />

        {/* Non-blocking similar product suggestions (self excluded) */}
        {!validation.errors.name && validation.similarMatches.length > 0 && (
          <div
            data-testid="edit-similar-products"
            className="rounded-lg border border-warning-border bg-warning-soft/55 px-3 py-2 text-[12px] text-warning-text"
          >
            <p className="font-semibold">Similar products already exist:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {validation.similarMatches.map((m) => (
                <li key={m.product.sku}>
                  {m.product.name} ({m.product.sku})
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-[13px] font-medium text-fg-primary">
            <span>Category</span>
            <select
              data-testid="edit-category-select"
              value={values.categoryId ?? ""}
              onChange={(e) => handleSelectCategory(e.target.value)}
              className="min-h-touch rounded-md border border-edge-default bg-surface px-3 text-[15px] text-fg-primary"
            >
              <option value="">Select category</option>
              {selectableCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-[13px] font-medium text-fg-primary">
            <span>Subcategory</span>
            <select
              data-testid="edit-subcategory-select"
              disabled={!values.categoryId}
              value={values.subcategoryId ?? ""}
              onChange={(e) => {
                const nextSubId = e.target.value || null;
                const found = nextSubId
                  ? selectableSubcategories.find((s) => s.id === nextSubId)
                  : null;
                setValues((prev) => ({
                  ...prev,
                  subcategoryId: nextSubId,
                  subcategoryName: found?.name ?? "",
                }));
              }}
              className="min-h-touch rounded-md border border-edge-default bg-surface px-3 text-[15px] text-fg-primary disabled:bg-surface-subtle disabled:text-fg-muted"
            >
              <option value="">
                {!values.categoryId
                  ? "Select category first"
                  : selectableSubcategories.length === 0
                    ? "No subcategories available"
                    : "Select subcategory"}
              </option>
              {selectableSubcategories.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {/* C. Pricing */}
      <section
        ref={pricingRef}
        className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs sm:p-4"
      >
        <div>
          <h2 className="text-[15px] font-bold text-fg-primary">Pricing</h2>
          <p className="text-[12px] text-fg-muted">
            Optional. Leave blank to keep as &ldquo;Not set&rdquo;. Historical
            bills are never altered.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextInput
            label="Retail Price (₹)"
            data-testid="edit-retail-price-input"
            inputMode="decimal"
            value={values.retailPrice}
            onChange={(e) =>
              setValues((prev) => ({ ...prev, retailPrice: e.target.value }))
            }
            error={validation.errors.retailPrice}
            helperText={belowCostWarnings.retail}
            placeholder="Not set"
          />

          <TextInput
            label="Wholesale Price (₹)"
            data-testid="edit-wholesale-price-input"
            inputMode="decimal"
            value={values.wholesalePrice}
            onChange={(e) =>
              setValues((prev) => ({
                ...prev,
                wholesalePrice: e.target.value,
              }))
            }
            error={validation.errors.wholesalePrice}
            helperText={belowCostWarnings.wholesale}
            placeholder="Not set"
          />

          <TextInput
            label="MRP (₹)"
            data-testid="edit-mrp-price-input"
            inputMode="decimal"
            value={values.mrpPrice}
            onChange={(e) =>
              setValues((prev) => ({ ...prev, mrpPrice: e.target.value }))
            }
            error={validation.errors.mrpPrice}
            placeholder="Optional"
          />

          {isOwner && (
            <TextInput
              label="Purchase Price (₹) — Owner Only"
              data-testid="edit-purchase-price-input"
              inputMode="decimal"
              value={values.purchasePrice}
              onChange={(e) =>
                setValues((prev) => ({
                  ...prev,
                  purchasePrice: e.target.value,
                }))
              }
              error={validation.errors.purchasePrice}
              placeholder="Not set"
            />
          )}
        </div>
      </section>

      {/* D. Specifications & Notes */}
      <section className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs sm:p-4">
        <h2 className="text-[15px] font-bold text-fg-primary">
          Specifications &amp; Notes
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextInput
            label="Brand"
            data-testid="edit-brand-input"
            value={values.brand}
            onChange={(e) =>
              setValues((prev) => ({ ...prev, brand: e.target.value }))
            }
            placeholder="e.g. Prestige Compatible"
          />

          <TextInput
            label="Model Number"
            data-testid="edit-model-input"
            value={values.modelNumber}
            onChange={(e) =>
              setValues((prev) => ({ ...prev, modelNumber: e.target.value }))
            }
            placeholder="e.g. BR-L88"
          />

          <TextInput
            label="Part Number"
            data-testid="edit-part-number-input"
            value={values.partNumber}
            onChange={(e) =>
              setValues((prev) => ({ ...prev, partNumber: e.target.value }))
            }
            placeholder="Optional"
          />
        </div>

        {/* Dynamic Category-Specific Attributes */}
        {dynamicFields.length > 0 && (
          <div className="grid grid-cols-1 gap-3 border-t border-edge-subtle pt-3 sm:grid-cols-2">
            {dynamicFields.map((field) => (
              <TextInput
                key={field.id}
                label={field.label}
                data-testid={`edit-attr-${field.id}`}
                value={values.dynamicValues[field.id] ?? ""}
                onChange={(e) =>
                  setValues((prev) => ({
                    ...prev,
                    dynamicValues: {
                      ...prev.dynamicValues,
                      [field.id]: e.target.value,
                    },
                  }))
                }
                placeholder={
                  field.placeholder ?? `Enter ${field.label.toLowerCase()}`
                }
              />
            ))}
          </div>
        )}

        <TextInput
          label="Compatible Models (comma-separated)"
          data-testid="edit-compatible-models-input"
          value={values.compatibleModelsText}
          onChange={(e) =>
            setValues((prev) => ({
              ...prev,
              compatibleModelsText: e.target.value,
            }))
          }
          placeholder="e.g. Prestige Popular 5L, Deluxe Alpha 5L"
        />

        <label className="flex flex-col gap-1 text-[13px] font-medium text-fg-primary">
          <span>Description</span>
          <textarea
            rows={3}
            data-testid="edit-description-input"
            value={values.description}
            onChange={(e) =>
              setValues((prev) => ({ ...prev, description: e.target.value }))
            }
            placeholder="Optional product description"
            className="rounded-md border border-edge-default bg-surface px-3 py-2 text-[15px] text-fg-primary focus:border-brand-primary focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1 text-[13px] font-medium text-fg-primary">
          <span>Notes</span>
          <textarea
            rows={2}
            data-testid="edit-public-notes-input"
            value={values.publicNotes}
            onChange={(e) =>
              setValues((prev) => ({ ...prev, publicNotes: e.target.value }))
            }
            placeholder="Optional notes"
            className="rounded-md border border-edge-default bg-surface px-3 py-2 text-[15px] text-fg-primary focus:border-brand-primary focus:outline-none"
          />
        </label>

        {isOwner && (
          <label className="flex flex-col gap-1 text-[13px] font-medium text-fg-primary">
            <span className="inline-flex items-center gap-1.5">
              <Lock size={12} aria-hidden="true" className="text-fg-muted" />
              Owner Notes (private)
            </span>
            <textarea
              rows={2}
              data-testid="edit-internal-notes-input"
              value={values.internalNotes}
              onChange={(e) =>
                setValues((prev) => ({
                  ...prev,
                  internalNotes: e.target.value,
                }))
              }
              placeholder="Private owner notes"
              className="rounded-md border border-info-border bg-info-soft/30 px-3 py-2 text-[15px] text-fg-primary focus:border-brand-primary focus:outline-none"
            />
          </label>
        )}
      </section>

      {/* E. Stock Threshold (Direct stock quantity edits intentionally blocked!) */}
      <section className="flex flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs sm:p-4">
        <h2 className="text-[15px] font-bold text-fg-primary">
          Stock Settings
        </h2>
        <p className="text-[12px] text-fg-secondary">
          Current stock quantities and tracking mode cannot be edited here. To
          change stock quantities, use the dedicated Stock Adjustment workflow.
        </p>

        {record.product.stock.mode === "counted" ? (
          <TextInput
            label="Low Stock Threshold"
            data-testid="edit-threshold-input"
            inputMode="numeric"
            value={values.lowStockThreshold}
            onChange={(e) =>
              setValues((prev) => ({
                ...prev,
                lowStockThreshold: e.target.value,
              }))
            }
            error={validation.errors.lowStockThreshold}
            helperText="Alert triggers when available stock is at or below this count."
          />
        ) : (
          <p className="rounded-lg bg-surface-subtle px-3 py-2 text-[13px] text-fg-secondary">
            Tracking Mode: <strong>Manual stock level</strong> (threshold not
            applicable).
          </p>
        )}
      </section>

      {/* Sticky Bottom Action Bar */}
      <div className="fixed right-0 bottom-[var(--edit-bottom,0px)] left-0 z-30 border-t border-edge-subtle bg-surface/95 px-4 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-2.5">
          <Button
            variant="outline"
            fullWidth
            data-testid="edit-cancel-button"
            onClick={requestExit}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            fullWidth
            disabled={!canSave}
            data-testid="edit-save-button"
            onClick={() => void handleSave()}
          >
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>

      {/* Category Change Confirmation (prevents silent spec loss!) */}
      <CategoryChangeConfirmDialog
        open={Boolean(pendingCategory)}
        affectedFieldLabels={pendingCategory?.incompatibleLabels ?? []}
        onKeepCurrent={() => setPendingCategory(null)}
        onConfirmChange={confirmPendingCategoryChange}
      />

      {/* Unsaved Changes Confirmation */}
      <DiscardChangesDialog
        open={showDiscardDialog}
        onContinueEditing={() => {
          pendingNavigation.current = null;
          setShowDiscardDialog(false);
        }}
        onDiscardChanges={confirmDiscard}
      />
    </div>
  );
}
