import { AlertCircle, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "../../design-system";
import {
  CategorySelector,
  SubcategorySelector,
  defaultCategoryCatalog,
  getSelectableCategories,
  getSelectableSubcategories,
} from "../../products";
import {
  DuplicateProductDetector,
  type ProductDuplicateCandidate,
} from "../../products/DuplicateProductDetector";
import { ProductPhotoSection } from "../../products/ProductPhotoSection";
import { allocateNextSku } from "../../products/skuGenerator";
import { useProductPhotos } from "../../products/useProductPhotos";
import { registerPreviewProductPhotoUrl } from "../services/purchaseDraftRepository";
import type { PurchaseCatalogItem } from "../types/purchase";

export interface InlineNewProductModalProps {
  open: boolean;
  existingCatalog: readonly PurchaseCatalogItem[];
  onProductCreated: (product: PurchaseCatalogItem) => void;
  onClose: () => void;
}

/**
 * Isolated inline New Product creation modal used inside New Purchase Entry.
 *
 * Reuses existing read-only product components (`ProductPhotoSection`,
 * `useProductPhotos`, `CategorySelector`, `SubcategorySelector`,
 * `DuplicateProductDetector`, `allocateNextSku`) WITHOUT modifying shared files
 * or mutating the shared Dexie database.
 *
 * Enforces:
 * - Product Name required (with exact duplicate blocking)
 * - At least one valid processed Product Photo required
 * - Optional Category / Subcategory
 * - NO automatic opening stock (goods receipt handles stock separately)
 */
export function InlineNewProductModal({
  open,
  existingCatalog,
  onProductCreated,
  onClose,
}: InlineNewProductModalProps) {
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [subcategoryId, setSubcategoryId] = useState<string | null>(null);
  const [nameTouched, setNameTouched] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoManager = useProductPhotos();

  const selectableCategories = useMemo(
    () => getSelectableCategories(defaultCategoryCatalog.categories),
    [],
  );
  const selectableSubcategories = useMemo(
    () =>
      categoryId
        ? getSelectableSubcategories(
            defaultCategoryCatalog.subcategories,
            categoryId,
          )
        : [],
    [categoryId],
  );
  const selectedCategory = selectableCategories.find(
    (c) => c.id === categoryId,
  );
  const selectedSubcategory = selectableSubcategories.find(
    (s) => s.id === subcategoryId,
  );

  const detector = useMemo(() => {
    const candidates: ProductDuplicateCandidate[] = existingCatalog.map(
      (p) => ({
        sku: p.sku,
        name: p.name,
        archived: p.archived,
        photo: p.photo,
      }),
    );
    return new DuplicateProductDetector(candidates);
  }, [existingCatalog]);

  const exactDuplicate = useMemo(() => {
    if (!name.trim()) return null;
    return detector.findExactDuplicate(name);
  }, [detector, name]);

  const previewNextSku = useMemo(
    () => allocateNextSku(existingCatalog.map((p) => ({ sku: p.sku }))),
    [existingCatalog],
  );

  useEffect(() => {
    if (!open) return;
    setName("");
    setCategoryId(null);
    setSubcategoryId(null);
    setNameTouched(false);
    setPhotoError(null);
    photoManager.clearAllPhotos();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  const trimmedName = name.trim();
  const nameError = !nameTouched
    ? null
    : !trimmedName
      ? "Product name is required."
      : exactDuplicate
        ? exactDuplicate.message
        : null;

  const handleSave = () => {
    setNameTouched(true);
    if (!trimmedName || exactDuplicate) return;

    if (photoManager.isProcessing) {
      setPhotoError("Please wait while photos are processing.");
      return;
    }
    if (!photoManager.hasValidPhoto || !photoManager.mainPhoto) {
      setPhotoError("Add at least one product photo.");
      return;
    }

    setPhotoError(null);
    const allocatedSku = allocateNextSku(
      existingCatalog.map((p) => ({ sku: p.sku })),
    );

    // Keep processed photo blob URL in session memory (NEVER store Base64 in localStorage).
    const thumbUrl =
      photoManager.mainPhoto.thumbnailUrl ||
      photoManager.mainPhoto.processedUrl;
    if (thumbUrl) {
      registerPreviewProductPhotoUrl(allocatedSku, thumbUrl);
    }

    const created: PurchaseCatalogItem = {
      sku: allocatedSku,
      name: trimmedName,
      category: selectedCategory?.name ?? "Others",
      photo: thumbUrl ?? null,
      stockSummary: "Stock not set",
      lastPurchaseRatePaise: null,
      isPreviewCreated: true,
    };

    onProductCreated(created);
    onClose();
  };

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#142338]/50 sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="inline-new-product-title"
        data-testid="inline-new-product-modal"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-xl sm:rounded-2xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-edge-subtle px-4 py-3">
          <div className="min-w-0">
            <h2
              id="inline-new-product-title"
              className="text-[16px] font-bold text-fg-primary"
            >
              Create New Product
            </h2>
            <p className="text-[11px] text-fg-muted">
              Preview adapter · Opening stock stays unset until Goods Receipt
            </p>
          </div>
          <button
            type="button"
            aria-label="Close new product form"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
          >
            <X size={20} strokeWidth={1.9} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
          {/* Mandatory Product Photos (reusing Phase 07.2 ProductPhotoSection read-only!) */}
          <ProductPhotoSection
            photoManager={photoManager}
            productName={trimmedName || "New Product"}
            skuLabel="Assigned on save"
            validationError={photoError}
          />

          {/* Mandatory Product Name + Duplicate Blocking */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="inline-product-name"
              className="text-[14px] font-semibold text-fg-primary"
            >
              Product Name <span className="text-error-text">*</span>
            </label>
            <input
              id="inline-product-name"
              type="text"
              data-testid="inline-product-name-input"
              placeholder="Enter product name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!nameTouched) setNameTouched(true);
              }}
              onBlur={() => setNameTouched(true)}
              className={[
                "ds-focus-ring min-h-touch w-full rounded-md border bg-surface px-3 text-[16px] text-fg-primary",
                nameError ? "border-error-border" : "border-edge-default",
              ].join(" ")}
            />
            {nameError && (
              <p
                role="alert"
                data-testid="inline-product-name-error"
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-error-text"
              >
                <AlertCircle size={14} strokeWidth={2} aria-hidden="true" />
                <span>{nameError}</span>
              </p>
            )}
            <div className="flex items-center justify-between text-[12px] text-fg-muted">
              <span>SKU: Assigned on save</span>
              <span className="ds-numeric font-medium">{previewNextSku}</span>
            </div>
          </div>

          {/* Optional Category & Subcategory (reusing Phase 07.1 selectors read-only!) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <CategorySelector
              categories={selectableCategories}
              selectedCategoryId={categoryId}
              selectedCategory={selectedCategory}
              onSelect={(id) => {
                setCategoryId(id);
                setSubcategoryId(null);
              }}
              onClear={() => {
                setCategoryId(null);
                setSubcategoryId(null);
              }}
            />
            <SubcategorySelector
              subcategories={selectableSubcategories}
              selectedSubcategoryId={subcategoryId}
              selectedSubcategory={selectedSubcategory}
              disabled={!categoryId}
              onSelect={setSubcategoryId}
              onClear={() => setSubcategoryId(null)}
            />
          </div>

          <p className="rounded-lg border border-edge-subtle bg-surface-subtle px-3 py-2 text-[11px] leading-4 text-fg-secondary">
            Only Product Name and at least one valid photo are required. The
            created item is added to this preview purchase draft without
            modifying the shared production database or setting opening stock.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 border-t border-edge-subtle px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="min-h-touch flex-1"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            data-testid="inline-product-save-button"
            disabled={Boolean(exactDuplicate) || photoManager.isProcessing}
            onClick={handleSave}
            className="min-h-touch flex-1"
          >
            Add to Purchase
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
