/**
 * Reusable TypeScript form schema for Add Product (Phase 07.1) and future
 * Edit Product workflows.
 *
 * Compatible with src/model.ts (Product/Stock) and src/inventory/inventoryData.ts
 * without duplicating core pricing or stock calculation rules.
 *
 * Mandatory to save:
 * - Product name (non-empty, non-whitespace)
 * - At least one valid product photograph (enforced in Phase 07.2–07.5)
 *
 * All other fields remain strictly optional.
 */

export interface ProductFormPhoto {
  id: string;
  /** Temporary local object URL or preview source (never persisted without valid upload). */
  previewUrl: string;
  position: number;
  /** Upload/processing state reserved for Phase 07.2+. */
  status: "pending" | "ready" | "error";
}

export interface ProductFormPricing {
  /** Text values preserve user input cleanly until validated/converted to integer paise. */
  purchasePrice: string;
  wholesalePrice: string;
  retailPrice: string;
}

export interface ProductFormSpecifications {
  brand: string;
  modelNumber: string;
  capacity: string;
  size: string;
  material: string;
  compatibleModels: readonly string[];
  customAttributes: Readonly<Record<string, string | readonly string[]>>;
}

export type ProductStockTrackingMode = "counted" | "manual";

export interface ProductFormStock {
  trackingMode: ProductStockTrackingMode;
  openingQty: string;
  lowStockThreshold: string;
  manualLevel: string | null;
}

export interface ProductFormValues {
  /** Existing product identity when reusing the form for Edit Product. */
  id: string | null;
  /** Stable unique SKU; null in create mode until allocated on save. */
  sku: string | null;
  /** User-entered product name preserving original meaningful text & symbols. */
  name: string;
  /** Mandatory at save time; empty placeholder until Phase 07.2 photo picker. */
  photos: readonly ProductFormPhoto[];
  /** Optional stable category identifier. */
  categoryId: string | null;
  /** Optional stable subcategory identifier (must belong to categoryId). */
  subcategoryId: string | null;
  /** Optional pricing fields (implemented in Phase 07.3). */
  pricing: ProductFormPricing;
  /** Optional technical specifications & custom fields (Phase 07.4). */
  specifications: ProductFormSpecifications;
  /** Optional stock tracking settings (Phase 07.5). */
  stock: ProductFormStock;
}

export type ProductFormMode = "create" | "edit";

export interface ProductFormValidationErrors {
  name?: string;
  photos?: string;
  categoryId?: string;
  subcategoryId?: string;
}

export function createEmptyProductFormValues(): ProductFormValues {
  return {
    id: null,
    sku: null,
    name: "",
    photos: [],
    categoryId: null,
    subcategoryId: null,
    pricing: {
      purchasePrice: "",
      wholesalePrice: "",
      retailPrice: "",
    },
    specifications: {
      brand: "",
      modelNumber: "",
      capacity: "",
      size: "",
      material: "",
      compatibleModels: [],
      customAttributes: {},
    },
    stock: {
      trackingMode: "counted",
      openingQty: "",
      lowStockThreshold: "",
      manualLevel: null,
    },
  };
}

/**
 * Validates the mandatory Product Name field.
 * Rejects empty or whitespace-only names while preserving letters, numbers,
 * Unicode characters, model numbers, and technical symbols.
 */
export function validateProductName(name: string): string | undefined {
  if (name.trim().length === 0) {
    return "Product name is required.";
  }
  return undefined;
}

/**
 * Determines whether the form contains meaningful unsaved changes compared
 * against its initial snapshot (used for Discard Changes protection).
 */
export function hasMeaningfulFormChanges(
  current: ProductFormValues,
  initial: ProductFormValues,
): boolean {
  if (current.name.trim() !== initial.name.trim()) return true;
  if (current.categoryId !== initial.categoryId) return true;
  if (current.subcategoryId !== initial.subcategoryId) return true;
  if (current.photos.length !== initial.photos.length) return true;

  if (
    current.photos.some(
      (photo, index) => photo.id !== initial.photos[index]?.id,
    )
  ) {
    return true;
  }

  // Future optional sections included so dirty tracking scales seamlessly.
  if (
    current.pricing.purchasePrice.trim() !==
      initial.pricing.purchasePrice.trim() ||
    current.pricing.wholesalePrice.trim() !==
      initial.pricing.wholesalePrice.trim() ||
    current.pricing.retailPrice.trim() !== initial.pricing.retailPrice.trim()
  ) {
    return true;
  }

  if (
    current.specifications.brand.trim() !==
      initial.specifications.brand.trim() ||
    current.specifications.modelNumber.trim() !==
      initial.specifications.modelNumber.trim() ||
    current.specifications.capacity.trim() !==
      initial.specifications.capacity.trim() ||
    current.specifications.size.trim() !== initial.specifications.size.trim() ||
    current.specifications.material.trim() !==
      initial.specifications.material.trim() ||
    current.specifications.compatibleModels.join("\u0000") !==
      initial.specifications.compatibleModels.join("\u0000")
  ) {
    return true;
  }

  if (
    current.stock.trackingMode !== initial.stock.trackingMode ||
    current.stock.openingQty.trim() !== initial.stock.openingQty.trim() ||
    current.stock.lowStockThreshold.trim() !==
      initial.stock.lowStockThreshold.trim() ||
    current.stock.manualLevel !== initial.stock.manualLevel
  ) {
    return true;
  }

  return false;
}

/**
 * Validates whether a product form can be committed to inventory.
 * Enforces strictly the two mandatory requirements (name + at least one valid photo).
 */
export function validateProductForm(
  values: ProductFormValues,
  options: { requireValidPhoto?: boolean } = {},
): ProductFormValidationErrors {
  const errors: ProductFormValidationErrors = {};
  const nameError = validateProductName(values.name);
  if (nameError) errors.name = nameError;

  const requirePhoto = options.requireValidPhoto ?? true;
  if (requirePhoto) {
    const hasValidPhoto = values.photos.some(
      (photo) => photo.previewUrl.trim().length > 0 && photo.status !== "error",
    );
    if (!hasValidPhoto) {
      errors.photos = "At least one valid product photo is required.";
    }
  }

  return errors;
}
