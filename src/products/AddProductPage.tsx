import { Info, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SubcategoryFormModal } from "../categories/SubcategoryFormModal";
import {
  ProductRepositoryError,
  projectCatalogProductToInventory,
  useCategoryCatalog,
  useCustomFieldCatalog,
  useProductCatalog,
} from "../data";
import {
  getProductPhotos,
  ProductImageViewer,
  useProductImageViewer,
  type ProductPhotoItem,
} from "../image-viewer";
import { ProductQuickPreview, type InventoryProduct } from "../inventory";
import type { UserRole } from "../more/menuConfig";
import { CategoryChangeConfirmDialog } from "./CategoryChangeConfirmDialog";
import type { CategoryCatalog } from "./categoryData";
import { DiscardChangesDialog } from "./DiscardChangesDialog";
import type { ProductDuplicateCandidate } from "./DuplicateProductDetector";
import { DuplicateProductWarning } from "./DuplicateProductWarning";
import { EditExistingProductDialog } from "./EditExistingProductDialog";
import { OpeningStockSheet } from "./OpeningStockSheet";
import { ProductAddedSuccessSheet } from "./ProductAddedSuccessSheet";
import { ProductForm } from "./ProductForm";
import { ProductPhotoComparison } from "./ProductPhotoComparison";
import { validateProductName } from "./productFormTypes";
import { SimilarProductsPanel } from "./SimilarProductsPanel";
import { SimilarProductsSheet } from "./SimilarProductsSheet";
import { useProductAttributes } from "./useProductAttributes";
import { useProductForm } from "./useProductForm";
import { useProductNameValidation } from "./useProductNameValidation";
import { useProductPhotos } from "./useProductPhotos";
import { useProductPricing } from "./useProductPricing";
import { useProductStockTracking } from "./useProductStockTracking";
import { useUnsavedChangesGuard } from "./useUnsavedChangesGuard";

export interface AddProductPageProps {
  /** Dynamic category & subcategory catalog (defaults to live IndexedDB categories). */
  categoryCatalog?: CategoryCatalog;
  /** Optional inventory override (defaults to unified live IndexedDB + sample catalog). */
  existingProducts?: readonly InventoryProduct[];
  /** Current role controlling Owner-only Purchase Price visibility. */
  userRole?: UserRole;
}

function createSubmissionId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `sub-${crypto.randomUUID()}`;
  }
  return `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function scrollToSection(id: string) {
  requestAnimationFrame(() => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      const focusable = el.querySelector<HTMLElement>(
        "input, button, select, textarea",
      );
      focusable?.focus({ preventScroll: true });
    }
  });
}

/**
 * Complete Add Product screen mounted at `/inventory/new` (Phase 07.1–07.5).
 *
 * - Unified local catalog powered by IndexedDB / Dexie (`aparts-prototype` v3).
 * - Atomic save transaction committing product + Blob photos + thumbnails +
 *   separate owner-only purchase cost + initial price history + submission ID.
 * - Separate Opening Stock workflow (never auto-creates opening stock).
 * - Supports Save Product (with success sheet) and Save & Add Another.
 */
export function AddProductPage({
  categoryCatalog: providedCategoryCatalog,
  existingProducts: providedProducts,
  userRole = "owner",
}: AddProductPageProps) {
  const navigate = useNavigate();
  const {
    categoryCatalog: liveCategoryCatalog,
    categories: liveCategories,
    subcategories: liveSubcategories,
    createSubcategory,
  } = useCategoryCatalog();
  const { getAttributeDefinitions } = useCustomFieldCatalog();
  const catalog = useProductCatalog();
  const categoryCatalog = providedCategoryCatalog ?? liveCategoryCatalog;
  const existingProducts = providedProducts ?? catalog.products;

  const form = useProductForm({
    mode: "create",
    categoryCatalog,
    existingProducts,
  });

  const [addSubcategoryOpen, setAddSubcategoryOpen] = useState(false);
  const [pendingSelectSubId, setPendingSelectSubId] = useState<string | null>(
    null,
  );

  // Auto-select newly created inline subcategory once the live catalog updates.
  useEffect(() => {
    if (!pendingSelectSubId) return;
    const exists = form.selectableSubcategories.some(
      (s) => s.id === pendingSelectSubId,
    );
    if (exists) {
      form.setSubcategoryId(pendingSelectSubId);
      setPendingSelectSubId(null);
    }
  }, [form, pendingSelectSubId]);

  const photoManager = useProductPhotos();
  const pricing = useProductPricing({ role: userRole });

  const existingBrands = useMemo(() => {
    const brands: string[] = [];
    for (const product of existingProducts) {
      if (product.brand) brands.push(product.brand);
    }
    return brands;
  }, [existingProducts]);

  const liveFieldDefinitions = useMemo(
    () =>
      getAttributeDefinitions(
        form.values.categoryId,
        form.values.subcategoryId,
      ),
    [
      form.values.categoryId,
      form.values.subcategoryId,
      getAttributeDefinitions,
    ],
  );

  const attributes = useProductAttributes({
    categoryId: form.values.categoryId,
    subcategoryId: form.values.subcategoryId,
    existingBrands,
    definitions: liveFieldDefinitions,
  });

  const stockTracking = useProductStockTracking();

  // Controlled collapse state so failed validation auto-expands the right section.
  const [pricingOpen, setPricingOpen] = useState(false);
  const [specsOpen, setSpecsOpen] = useState(false);
  const [stockOpen, setStockOpen] = useState(false);

  // Submission & validation feedback state.
  const [saving, setSaving] = useState(false);
  const savingLockRef = useRef(false);
  const submissionIdRef = useRef<string>(createSubmissionId());
  const [photoValidationError, setPhotoValidationError] = useState<
    string | null
  >(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Post-save success sheet & separate Opening Stock workflow state.
  const [savedProduct, setSavedProduct] = useState<InventoryProduct | null>(
    null,
  );
  const [savedProductId, setSavedProductId] = useState<string | null>(null);
  const [openingSheetOpen, setOpeningSheetOpen] = useState(false);
  const [openingSaving, setOpeningSaving] = useState(false);
  const [openingError, setOpeningError] = useState<string | null>(null);

  const [pendingCategoryChange, setPendingCategoryChange] = useState<{
    nextCategoryId: string | null;
    affectedLabels: string[];
  } | null>(null);

  const isDirty =
    !savedProduct &&
    (form.isDirty ||
      photoManager.photos.length > 0 ||
      pricing.isDirty ||
      attributes.isDirty ||
      stockTracking.isDirty);

  const guard = useUnsavedChangesGuard({
    isDirty,
    fallbackPath: "/inventory",
  });

  const clearAllFormFields = useCallback(() => {
    form.resetForm();
    photoManager.clearAllPhotos();
    pricing.resetPricing();
    attributes.resetAttributes();
    stockTracking.resetStockTracking();
    setPhotoValidationError(null);
    setSubmitError(null);
    setPricingOpen(false);
    setSpecsOpen(false);
    setStockOpen(false);
    submissionIdRef.current = createSubmissionId();
  }, [attributes, form, photoManager, pricing, stockTracking]);

  // Clear photo error as soon as a valid photo becomes ready.
  const effectivePhotoError = photoManager.hasValidPhoto
    ? null
    : photoValidationError;

  const applyCategoryChange = useCallback(
    (nextCategoryId: string | null) => {
      const nextDefs = getAttributeDefinitions(nextCategoryId, null);
      attributes.pruneForCategoryChange(nextCategoryId, null, nextDefs);
      if (nextCategoryId) {
        form.setCategoryId(nextCategoryId);
      } else {
        form.clearCategory();
      }
    },
    [attributes, form, getAttributeDefinitions],
  );

  const handleRequestCategoryChange = useCallback(
    (nextCategoryId: string | null) => {
      if (nextCategoryId === form.values.categoryId) return;
      const nextDefs = getAttributeDefinitions(nextCategoryId, null);
      const affected = attributes.getIncompatibleForCategoryChange(
        nextCategoryId,
        null,
        nextDefs,
      );
      if (affected.length > 0) {
        setPendingCategoryChange({
          nextCategoryId,
          affectedLabels: affected.map((d) => d.label),
        });
        return;
      }
      applyCategoryChange(nextCategoryId);
    },
    [
      applyCategoryChange,
      attributes,
      form.values.categoryId,
      getAttributeDefinitions,
    ],
  );

  const nameValidation = useProductNameValidation({
    productName: form.values.name,
    catalog: existingProducts,
  });

  const handlePerformSave = useCallback(
    async (mode: "save" | "save_and_add_another") => {
      if (savingLockRef.current) return;
      setSubmitError(null);
      setSuccessBanner(null);

      // Mark all relevant fields touched so inline errors show clearly.
      form.markAttemptedSubmit();
      pricing.markAllTouched();
      stockTracking.markThresholdTouched();

      // 1. Validate photos (mandatory >= 1 valid processed photo).
      if (photoManager.isProcessing) {
        setSubmitError("Please wait while photos are processing.");
        scrollToSection("product-form-section-photos");
        return;
      }
      if (!photoManager.hasValidPhoto) {
        setPhotoValidationError("Add at least one product photo.");
        scrollToSection("product-form-section-photos");
        return;
      }
      setPhotoValidationError(null);

      // 2. Validate product name (mandatory).
      const nameErr = validateProductName(form.values.name);
      if (nameErr) {
        scrollToSection("product-form-section-name");
        return;
      }

      // 3. Block exact normalized duplicate names (no Continue Anyway).
      if (nameValidation.exactDuplicate) {
        setSubmitError(
          nameValidation.exactDuplicate.isArchived
            ? "An archived product already uses this name."
            : "A product with this name already exists.",
        );
        scrollToSection("product-form-section-name");
        return;
      }

      // 4. Validate category/subcategory consistency.
      if (!form.hasValidCategoryPair) {
        setSubmitError("Selected subcategory does not match the category.");
        return;
      }

      // 5. Validate optional Pricing (auto-expand if invalid).
      if (pricing.hasErrors) {
        setPricingOpen(true);
        setSubmitError("Please enter a valid price.");
        scrollToSection("product-form-section-pricing");
        return;
      }

      // 6. Validate optional Specifications (auto-expand if invalid).
      if (attributes.hasErrors) {
        setSpecsOpen(true);
        setSubmitError("Please fix the invalid specification values.");
        scrollToSection("product-form-section-specs");
        return;
      }

      // 7. Validate Stock Tracking configuration (auto-expand if invalid).
      const stockResult = stockTracking.buildTrackedStock();
      if (!stockResult.ok) {
        setStockOpen(true);
        setSubmitError(stockResult.error);
        scrollToSection("product-form-section-stock");
        return;
      }

      // 8. Execute atomic Dexie transaction (all photos already compressed!).
      savingLockRef.current = true;
      setSaving(true);

      try {
        const persistencePhotos = photoManager.getReadyPersistenceItems();
        if (persistencePhotos.length === 0) {
          setPhotoValidationError("Add at least one product photo.");
          scrollToSection("product-form-section-photos");
          return;
        }

        const result = await catalog.saveNewProduct({
          submissionId: submissionIdRef.current,
          name: form.values.name,
          categoryId: form.values.categoryId,
          categoryName: form.selectedCategory?.name ?? null,
          subcategoryId: form.values.subcategoryId,
          subcategoryName: form.selectedSubcategory?.name ?? null,
          photos: persistencePhotos,
          purchasePricePaise: pricing.paise.purchasePaise,
          wholesalePricePaise: pricing.paise.wholesalePaise,
          retailPricePaise: pricing.paise.retailPaise,
          specifications: attributes.values,
          attributeDefinitions: liveFieldDefinitions,
          stock: stockResult.stock,
          actor: userRole === "owner" ? "Owner" : "Admin",
        });

        // Grab freshly projected product (includes thumbnail URL owned by catalog!).
        const projectedFromCatalog =
          catalog.findProductBySku(result.product.sku) ??
          projectCatalogProductToInventory(
            result.product,
            result.photos,
            new Map(),
          );

        if (mode === "save_and_add_another") {
          const savedName = result.product.name;
          const savedSku = result.product.sku;
          clearAllFormFields();
          setSuccessBanner(
            `Saved "${savedName}" (${savedSku}) on this device. Ready for the next product.`,
          );
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }

        // Standard Save Product -> open success sheet with Set Opening Stock / View / Skip.
        setSavedProductId(result.product.id);
        setSavedProduct(projectedFromCatalog);
      } catch (err) {
        const message =
          err instanceof ProductRepositoryError
            ? err.userMessage
            : "Unable to save product. Please try again.";
        setSubmitError(message);
        if (
          err instanceof ProductRepositoryError &&
          err.code === "DUPLICATE_NAME"
        ) {
          scrollToSection("product-form-section-name");
        }
      } finally {
        savingLockRef.current = false;
        setSaving(false);
      }
    },
    [
      attributes.hasErrors,
      attributes.values,
      catalog,
      clearAllFormFields,
      form,
      nameValidation.exactDuplicate,
      photoManager,
      pricing,
      stockTracking,
      userRole,
    ],
  );

  const [allSimilarOpen, setAllSimilarOpen] = useState(false);
  const [previewProduct, setPreviewProduct] = useState<InventoryProduct | null>(
    null,
  );
  const [compareProduct, setCompareProduct] = useState<InventoryProduct | null>(
    null,
  );
  const [editConfirmProduct, setEditConfirmProduct] =
    useState<ProductDuplicateCandidate | null>(null);
  const [editPendingNotice, setEditPendingNotice] = useState<string | null>(
    null,
  );

  const viewer = useProductImageViewer();
  const [viewerMode, setViewerMode] = useState<{
    title: string;
    sku: string;
    items: ProductPhotoItem[];
    ownsBlobs: boolean;
  } | null>(null);
  const viewerTriggerRef = useRef<HTMLElement | null>(null);

  const openExistingPhotoViewer = useCallback(
    (product: ProductDuplicateCandidate, triggerEl?: HTMLElement | null) => {
      const fullProduct =
        existingProducts.find((p) => p.sku === product.sku) ?? null;
      if (!fullProduct) return;
      viewerTriggerRef.current = triggerEl ?? null;
      setViewerMode({
        title: fullProduct.name,
        sku: fullProduct.sku,
        items: getProductPhotos(fullProduct),
        ownsBlobs: false,
      });
      viewer.openViewer(fullProduct.sku, 0, triggerEl);
    },
    [existingProducts, viewer],
  );

  const openNewPhotoZoomViewer = useCallback(() => {
    const main = photoManager.mainPhoto;
    if (!main?.processedUrl) return;
    setViewerMode({
      title: form.values.name.trim() || "New Product",
      sku: "New Product",
      items: [
        {
          id: main.id,
          src: main.processedUrl,
          thumbnailSrc: main.thumbnailUrl ?? undefined,
          alt: form.values.name.trim() || "New product photo",
          label: "Main Photo",
        },
      ],
      ownsBlobs: false,
    });
    viewer.openViewer("compare-new-photo", 0);
  }, [form.values.name, photoManager.mainPhoto, viewer]);

  const handleViewProduct = useCallback(
    (product: ProductDuplicateCandidate) => {
      const fullProduct =
        existingProducts.find((p) => p.sku === product.sku) ?? null;
      if (fullProduct) {
        setPreviewProduct(fullProduct);
      }
    },
    [existingProducts],
  );

  const handleEditRequest = useCallback(
    (product: ProductDuplicateCandidate) => {
      setEditPendingNotice(null);
      if (isDirty) {
        setEditConfirmProduct(product);
        return;
      }
      setEditPendingNotice(
        `Editing "${product.name}" (${product.sku}) will be available once the full Product Editor module is built.`,
      );
    },
    [isDirty],
  );

  const handleComparePhotos = useCallback(
    (product: ProductDuplicateCandidate) => {
      const fullProduct =
        existingProducts.find((p) => p.sku === product.sku) ?? null;
      if (fullProduct && photoManager.mainPhoto) {
        setCompareProduct(fullProduct);
      }
    },
    [existingProducts, photoManager.mainPhoto],
  );

  const canComparePhotos = Boolean(photoManager.mainPhoto?.processedUrl);

  const nameValidationSlot = useMemo(() => {
    if (nameValidation.exactDuplicate) {
      return (
        <DuplicateProductWarning
          duplicate={nameValidation.exactDuplicate}
          onOpenPhoto={openExistingPhotoViewer}
          onViewProduct={handleViewProduct}
          onEditProduct={handleEditRequest}
        />
      );
    }

    if (nameValidation.showSimilarPanel) {
      return (
        <SimilarProductsPanel
          matches={nameValidation.similarMatches}
          canComparePhotos={canComparePhotos}
          onOpenPhoto={openExistingPhotoViewer}
          onView={handleViewProduct}
          onEdit={handleEditRequest}
          onComparePhotos={handleComparePhotos}
          onViewAll={() => setAllSimilarOpen(true)}
          onContinueAsNew={nameValidation.dismissSimilarPanel}
        />
      );
    }

    return null;
  }, [
    canComparePhotos,
    handleComparePhotos,
    handleEditRequest,
    handleViewProduct,
    nameValidation.dismissSimilarPanel,
    nameValidation.exactDuplicate,
    nameValidation.showSimilarPanel,
    nameValidation.similarMatches,
    openExistingPhotoViewer,
  ]);

  const combinedSlot = (
    <>
      {nameValidationSlot}
      {editPendingNotice && (
        <div
          role="status"
          data-testid="edit-existing-pending-notice"
          className="flex items-start justify-between gap-2 rounded-md border border-info-border bg-info-soft px-3 py-2 text-[12px] leading-[17px] text-info-text"
        >
          <div className="flex min-w-0 items-start gap-2">
            <Info
              size={15}
              strokeWidth={2}
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            />
            <span className="min-w-0 break-words">{editPendingNotice}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setEditPendingNotice(null)}
            className="ds-focus-ring inline-flex h-6 w-6 shrink-0 items-center justify-center rounded hover:bg-black/5"
          >
            <X size={14} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  );

  // Use live catalog projection inside the success sheet so blob URLs stay valid.
  const activeSavedProduct = savedProduct
    ? (catalog.findProductBySku(savedProduct.sku) ?? savedProduct)
    : null;

  return (
    <div data-testid="add-product-page" className="flex w-full flex-1 flex-col">
      <ProductForm
        form={form}
        photoManager={photoManager}
        pricing={pricing}
        attributes={attributes}
        stockTracking={stockTracking}
        nameValidationSlot={combinedSlot}
        onRequestCategoryChange={handleRequestCategoryChange}
        onAddSubcategory={
          form.values.categoryId && !form.selectedCategory?.archived
            ? () => setAddSubcategoryOpen(true)
            : undefined
        }
        onSave={() => void handlePerformSave("save")}
        onSaveAndAddAnother={() =>
          void handlePerformSave("save_and_add_another")
        }
        saving={saving}
        photoValidationError={effectivePhotoError}
        submitError={submitError}
        onDismissSubmitError={() => setSubmitError(null)}
        successBanner={successBanner}
        onDismissSuccessBanner={() => setSuccessBanner(null)}
        pricingOpen={pricingOpen}
        onPricingOpenChange={setPricingOpen}
        specsOpen={specsOpen}
        onSpecsOpenChange={setSpecsOpen}
        stockOpen={stockOpen}
        onStockOpenChange={setStockOpen}
        onCancel={() => guard.requestLeave()}
      />

      {/* Post-save success sheet (shown ONLY after confirmed IndexedDB commit) */}
      <ProductAddedSuccessSheet
        open={Boolean(activeSavedProduct) && !openingSheetOpen}
        product={activeSavedProduct}
        onSetOpeningStock={() => {
          setOpeningError(null);
          setOpeningSheetOpen(true);
        }}
        onViewProduct={(prod) => {
          clearAllFormFields();
          setSavedProduct(null);
          navigate(`/inventory/${encodeURIComponent(prod.sku)}`, {
            replace: true,
          });
        }}
        onSkip={() => {
          clearAllFormFields();
          setSavedProduct(null);
          navigate("/inventory", { replace: true });
        }}
      />

      {/* Separate Opening Stock sheet (never runs automatically during creation) */}
      <OpeningStockSheet
        open={openingSheetOpen && Boolean(activeSavedProduct)}
        product={activeSavedProduct}
        saving={openingSaving}
        errorMessage={openingError}
        onCancel={() => {
          setOpeningSheetOpen(false);
          setOpeningError(null);
        }}
        onSave={async (payload) => {
          if (!savedProductId || !activeSavedProduct) return;
          setOpeningSaving(true);
          setOpeningError(null);
          try {
            await catalog.recordOpeningStock({
              operationId: payload.operationId,
              productId: savedProductId,
              countedQty: payload.countedQty,
              manualLevel: payload.manualLevel,
              openingDate: payload.openingDate,
              actor: userRole === "owner" ? "Owner" : "Admin",
            });
            setOpeningSheetOpen(false);
            const sku = activeSavedProduct.sku;
            clearAllFormFields();
            setSavedProduct(null);
            navigate(`/inventory/${encodeURIComponent(sku)}`, {
              replace: true,
            });
          } catch (err) {
            setOpeningError(
              err instanceof ProductRepositoryError
                ? err.userMessage
                : "Unable to save opening stock. Please try again.",
            );
          } finally {
            setOpeningSaving(false);
          }
        }}
      />

      {/* Scrollable bottom sheet for > 3 similar matches */}
      <SimilarProductsSheet
        open={allSimilarOpen}
        matches={nameValidation.similarMatches}
        canComparePhotos={canComparePhotos}
        onClose={() => setAllSimilarOpen(false)}
        onOpenPhoto={openExistingPhotoViewer}
        onView={handleViewProduct}
        onEdit={handleEditRequest}
        onComparePhotos={handleComparePhotos}
      />

      {/* Reused read-only Product Quick Preview (keeps Add Product mounted!) */}
      <ProductQuickPreview
        open={Boolean(previewProduct)}
        product={previewProduct}
        showViewDetailsButton={false}
        onOpenImagePreview={(prod, el) => openExistingPhotoViewer(prod, el)}
        onViewDetails={() => {}}
        onClose={() => setPreviewProduct(null)}
      />

      {/* Read-only Photo Comparison overlay */}
      <ProductPhotoComparison
        open={Boolean(compareProduct)}
        newPhoto={photoManager.mainPhoto}
        newProductName={form.values.name}
        existingProduct={compareProduct}
        onZoomNewPhoto={openNewPhotoZoomViewer}
        onZoomExistingPhoto={() => {
          if (compareProduct) {
            openExistingPhotoViewer(compareProduct);
          }
        }}
        onClose={() => setCompareProduct(null)}
      />

      {/* Confirmation when tapping Edit while Add Product form has unsaved data */}
      <EditExistingProductDialog
        open={Boolean(editConfirmProduct)}
        product={editConfirmProduct}
        onContinueNew={() => setEditConfirmProduct(null)}
        onConfirmEdit={(product) => {
          setEditConfirmProduct(null);
          setEditPendingNotice(
            `Editing "${product.name}" (${product.sku}) is pending the Product Editor module. Your new product details remain preserved here.`,
          );
        }}
      />

      {/* Reused full-screen viewer for existing product photos or comparison zoom */}
      <ProductImageViewer
        open={Boolean(viewer.openSku && viewerMode)}
        productName={viewerMode?.title ?? ""}
        sku={viewerMode?.sku ?? ""}
        photos={viewerMode?.items ?? []}
        initialIndex={viewer.initialIndex}
        onClose={() => {
          viewer.closeViewer();
        }}
        returnFocusTo={viewerTriggerRef.current}
        revokeBlobUrlsOnUnmount={viewerMode?.ownsBlobs ?? false}
      />

      {/* Safeguard dialog when switching category would clear populated specs */}
      <CategoryChangeConfirmDialog
        open={Boolean(pendingCategoryChange)}
        affectedFieldLabels={pendingCategoryChange?.affectedLabels ?? []}
        onKeepCurrent={() => setPendingCategoryChange(null)}
        onConfirmChange={() => {
          if (pendingCategoryChange) {
            applyCategoryChange(pendingCategoryChange.nextCategoryId);
          }
          setPendingCategoryChange(null);
        }}
      />

      {/* Inline Add Subcategory modal (preserves all entered form fields & uploaded photos) */}
      <SubcategoryFormModal
        open={addSubcategoryOpen && Boolean(form.values.categoryId)}
        mode="create"
        categories={liveCategories}
        existingSubcategories={liveSubcategories}
        defaultParentId={form.values.categoryId}
        lockParentCategory
        hideSaveAndAddAnother
        onClose={() => setAddSubcategoryOpen(false)}
        onSave={async (values) => {
          const created = await createSubcategory(values);
          setAddSubcategoryOpen(false);
          setPendingSelectSubId(created.id);
        }}
      />

      <DiscardChangesDialog
        open={guard.dialogOpen}
        onContinueEditing={guard.continueEditing}
        onDiscardChanges={() => {
          clearAllFormFields();
          guard.discardChanges();
        }}
      />
    </div>
  );
}
