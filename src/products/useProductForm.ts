import { useCallback, useMemo, useRef, useState } from "react";
import { DuplicateProductDetector } from "./DuplicateProductDetector";
import {
  defaultCategoryCatalog,
  findCategoryById,
  findSubcategoryById,
  getSelectableCategories,
  getSelectableSubcategories,
  isValidCategorySubcategoryPair,
  type CategoryCatalog,
  type ProductCategory,
  type ProductSubcategory,
} from "./categoryData";
import {
  createEmptyProductFormValues,
  hasMeaningfulFormChanges,
  validateProductForm,
  validateProductName,
  type ProductFormMode,
  type ProductFormValues,
} from "./productFormTypes";
import {
  computeNextAvailableSku,
  SKU_ASSIGNED_ON_SAVE_LABEL,
  type SkuRecordLike,
} from "./skuGenerator";

export interface ExistingProductReference extends SkuRecordLike {
  name: string;
  archived?: boolean;
}

export interface UseProductFormOptions {
  /** "create" for Add Product, "edit" for future Edit Product reuse. */
  mode?: ProductFormMode;
  /** Initial values when editing or pre-filling a form. */
  initialValues?: ProductFormValues;
  /** Dynamic category & subcategory catalog (defaults to active repo catalog). */
  categoryCatalog?: CategoryCatalog;
  /** Existing inventory records used for collision-safe SKU preview & exact duplicate check. */
  existingProducts?: readonly ExistingProductReference[];
}

export interface UseProductFormResult {
  mode: ProductFormMode;
  values: ProductFormValues;
  initialValues: ProductFormValues;
  isDirty: boolean;
  nameError: string | undefined;
  nameTouched: boolean;
  exactDuplicate: ExistingProductReference | null;
  skuDisplayText: string;
  skuPreviewCandidate: string | null;
  skuIsAssignedOnSave: boolean;
  selectableCategories: ProductCategory[];
  selectableSubcategories: ProductSubcategory[];
  selectedCategory: ProductCategory | undefined;
  selectedSubcategory: ProductSubcategory | undefined;
  subcategoryDisabled: boolean;
  hasAvailableSubcategories: boolean;
  hasValidCategoryPair: boolean;
  canSave: boolean;
  setName: (nextName: string) => void;
  markNameTouched: () => void;
  setCategoryId: (nextCategoryId: string | null) => void;
  clearCategory: () => void;
  setSubcategoryId: (nextSubcategoryId: string | null) => void;
  clearSubcategory: () => void;
  markAttemptedSubmit: () => void;
  resetForm: () => void;
}

/**
 * Controlled form state hook for Add Product (Phase 07.1–07.3) and future Edit Product.
 *
 * - Keeps all state strictly in memory (never writes photo-free drafts to
 *   localStorage or IndexedDB).
 * - Preserves exact user-entered product name without auto-reformatting.
 * - Uses centralized DuplicateProductDetector preserving decimals, fractions,
 *   and technical measurement distinctions (5L != 15L, 1/2 != 3/4, 110V != 220V).
 * - Clears incompatible subcategory whenever the parent category changes.
 * - Computes a collision-safe SKU preview without permanently consuming a SKU.
 */
export function useProductForm({
  mode = "create",
  initialValues: providedInitialValues,
  categoryCatalog = defaultCategoryCatalog,
  existingProducts = [],
}: UseProductFormOptions = {}): UseProductFormResult {
  const initialSnapshotRef = useRef<ProductFormValues>(
    providedInitialValues ?? createEmptyProductFormValues(),
  );
  const [values, setValues] = useState<ProductFormValues>(
    () => initialSnapshotRef.current,
  );
  const [nameTouched, setNameTouched] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const isDirty = useMemo(
    () => hasMeaningfulFormChanges(values, initialSnapshotRef.current),
    [values],
  );

  // Validation error appears only after field interaction or submit attempt.
  const rawNameError = useMemo(
    () => validateProductName(values.name),
    [values.name],
  );
  const nameError = nameTouched || submitAttempted ? rawNameError : undefined;

  const duplicateDetector = useMemo(
    () => new DuplicateProductDetector(existingProducts),
    [existingProducts],
  );

  // Exact normalized duplicate protection (active & archived, excludes self in edit mode).
  const exactDuplicate = useMemo<ExistingProductReference | null>(() => {
    const match = duplicateDetector.findExactDuplicate(values.name, {
      excludeSku: mode === "edit" ? values.sku : null,
      excludeId: mode === "edit" ? values.id : null,
    });
    return match ? match.product : null;
  }, [duplicateDetector, mode, values.id, values.name, values.sku]);

  // Collision-safe SKU preview (pure read; never reserves or consumes on cancel).
  // In create mode, display "Assigned on save" until real save reservation exists.
  const skuPreviewCandidate = useMemo(() => {
    if (mode === "edit" && values.sku) return values.sku;
    return computeNextAvailableSku(existingProducts);
  }, [existingProducts, mode, values.sku]);

  const skuIsAssignedOnSave = mode === "create" || !values.sku;
  const skuDisplayText = skuIsAssignedOnSave
    ? SKU_ASSIGNED_ON_SAVE_LABEL
    : (values.sku ?? SKU_ASSIGNED_ON_SAVE_LABEL);

  const selectableCategories = useMemo(
    () => getSelectableCategories(categoryCatalog.categories),
    [categoryCatalog.categories],
  );

  const selectableSubcategories = useMemo(
    () =>
      getSelectableSubcategories(
        categoryCatalog.subcategories,
        values.categoryId,
      ),
    [categoryCatalog.subcategories, values.categoryId],
  );

  const selectedCategory = useMemo(
    () => findCategoryById(categoryCatalog.categories, values.categoryId),
    [categoryCatalog.categories, values.categoryId],
  );

  const selectedSubcategory = useMemo(
    () =>
      findSubcategoryById(categoryCatalog.subcategories, values.subcategoryId),
    [categoryCatalog.subcategories, values.subcategoryId],
  );

  const subcategoryDisabled = !values.categoryId;
  const hasAvailableSubcategories = selectableSubcategories.length > 0;
  const hasValidCategoryPair = useMemo(
    () =>
      isValidCategorySubcategoryPair(
        categoryCatalog.subcategories,
        values.categoryId,
        values.subcategoryId,
      ),
    [categoryCatalog.subcategories, values.categoryId, values.subcategoryId],
  );

  // Saving requires valid product name + at least one valid photo + no exact duplicate.
  const canSave = useMemo(() => {
    if (exactDuplicate) return false;
    if (!hasValidCategoryPair) return false;
    const errors = validateProductForm(values, { requireValidPhoto: true });
    return Object.keys(errors).length === 0;
  }, [exactDuplicate, hasValidCategoryPair, values]);

  const setName = useCallback((nextName: string) => {
    setValues((prev) =>
      prev.name === nextName ? prev : { ...prev, name: nextName },
    );
  }, []);

  const markNameTouched = useCallback(() => {
    setNameTouched(true);
  }, []);

  const setCategoryId = useCallback(
    (nextCategoryId: string | null) => {
      setValues((prev) => {
        if (prev.categoryId === nextCategoryId) return prev;
        // Preserve existing subcategory only if compatible with the new parent category.
        const keepSubcategory =
          nextCategoryId !== null &&
          isValidCategorySubcategoryPair(
            categoryCatalog.subcategories,
            nextCategoryId,
            prev.subcategoryId,
          );
        return {
          ...prev,
          categoryId: nextCategoryId,
          subcategoryId: keepSubcategory ? prev.subcategoryId : null,
        };
      });
    },
    [categoryCatalog.subcategories],
  );

  const clearCategory = useCallback(() => {
    setCategoryId(null);
  }, [setCategoryId]);

  const setSubcategoryId = useCallback(
    (nextSubcategoryId: string | null) => {
      setValues((prev) => {
        if (nextSubcategoryId !== null) {
          if (!prev.categoryId) return prev;
          const valid = isValidCategorySubcategoryPair(
            categoryCatalog.subcategories,
            prev.categoryId,
            nextSubcategoryId,
          );
          if (!valid) return prev;
        }
        if (prev.subcategoryId === nextSubcategoryId) return prev;
        return { ...prev, subcategoryId: nextSubcategoryId };
      });
    },
    [categoryCatalog.subcategories],
  );

  const clearSubcategory = useCallback(() => {
    setSubcategoryId(null);
  }, [setSubcategoryId]);

  const markAttemptedSubmit = useCallback(() => {
    setNameTouched(true);
    setSubmitAttempted(true);
  }, []);

  const resetForm = useCallback(() => {
    setValues(initialSnapshotRef.current);
    setNameTouched(false);
    setSubmitAttempted(false);
  }, []);

  return {
    mode,
    values,
    initialValues: initialSnapshotRef.current,
    isDirty,
    nameError,
    nameTouched,
    exactDuplicate,
    skuDisplayText,
    skuPreviewCandidate,
    skuIsAssignedOnSave,
    selectableCategories,
    selectableSubcategories,
    selectedCategory,
    selectedSubcategory,
    subcategoryDisabled,
    hasAvailableSubcategories,
    hasValidCategoryPair,
    canSave,
    setName,
    markNameTouched,
    setCategoryId,
    clearCategory,
    setSubcategoryId,
    clearSubcategory,
    markAttemptedSubmit,
    resetForm,
  };
}
