import { normalize } from "../model.ts";
import type { UserRole } from "../more/menuConfig.ts";
import {
  DEFAULT_ATTRIBUTE_DEFINITIONS,
  getFieldsForCategory,
  type AttributeFieldDefinition,
} from "../products/CategoryAttributeConfig.ts";
import { defaultCategoryCatalog } from "../products/categoryData.ts";
import type { ProductDuplicateCandidate } from "../products/DuplicateProductDetector.ts";
import { validateProductNameAuthoritative } from "../products/ProductNameValidator.ts";
import { parseOptionalPriceToPaise } from "../products/productPricing.ts";
import {
  SimilarProductEngine,
  type SimilarProductMatch,
} from "../products/SimilarProductEngine.ts";
import type {
  EditProductFormValues,
  EditProductPhotoItem,
  EditProductValidationErrors,
} from "./editProductTypes.ts";
import {
  extractProductDynamicAttributes,
  formatAttributeLabel,
  normalizeCompatibleModels,
} from "./productDetailsUtils.ts";
import type { ProductDetailsRecord } from "./types.ts";

function paiseToInputString(paise: number | null | undefined): string {
  if (typeof paise !== "number" || !Number.isFinite(paise)) return "";
  if (paise % 100 === 0) return String(paise / 100);
  return (paise / 100).toFixed(2);
}

export function resolveCategoryIdByName(
  name: string | undefined,
): string | null {
  const key = normalize(name ?? "");
  if (!key) return null;
  const found = defaultCategoryCatalog.categories.find(
    (c) => normalize(c.name) === key,
  );
  return found?.id ?? null;
}

export function resolveSubcategoryIdByName(
  parentCategoryId: string | null,
  name: string | undefined,
): string | null {
  if (!parentCategoryId) return null;
  const key = normalize(name ?? "");
  if (!key) return null;
  const found = defaultCategoryCatalog.subcategories.find(
    (s) => s.parentId === parentCategoryId && normalize(s.name) === key,
  );
  return found?.id ?? null;
}

export function recordToEditFormValues(
  record: ProductDetailsRecord,
  role: UserRole,
): EditProductFormValues {
  const { product } = record;
  const isOwner = role === "owner";

  const categoryId =
    product.categoryId ?? resolveCategoryIdByName(product.category);
  const subcategoryId =
    product.subcategoryId ??
    resolveSubcategoryIdByName(categoryId, product.subcategory);

  const dynamicValues: Record<string, string> = {};
  for (const attr of record.dynamicAttributes) {
    dynamicValues[attr.key] = attr.value;
  }

  const photos: EditProductPhotoItem[] = record.photos.map((p, idx) => ({
    ...p,
    order: idx,
    isMain: idx === 0,
  }));

  return {
    name: product.name,
    brand: product.brand ?? "",
    categoryId,
    categoryName: product.category ?? "",
    subcategoryId,
    subcategoryName: product.subcategory ?? "",
    modelNumber: product.modelNumber ?? "",
    partNumber: record.partNumber ?? "",
    compatibleModelsText: normalizeCompatibleModels(
      product.compatibleModels,
    ).join(", "),
    description: record.description ?? "",
    publicNotes: record.publicNotes ?? "",
    // Never prefill confidential owner notes for employees
    internalNotes: isOwner ? (record.ownerOnly?.internalNotes ?? "") : "",
    lowStockThreshold:
      product.stock.mode === "counted"
        ? String(Math.max(0, Math.floor(product.stock.lowStockThreshold)))
        : "",
    // Never prefill confidential purchase cost for employees
    purchasePrice: isOwner
      ? paiseToInputString(record.ownerOnly?.purchasePricePaise)
      : "",
    wholesalePrice: paiseToInputString(product.wholesalePricePaise),
    retailPrice: paiseToInputString(product.retailPricePaise),
    mrpPrice: paiseToInputString(record.mrpPaise),
    dynamicValues,
    photos,
  };
}

/**
 * Returns attribute definitions applicable to a category/subcategory pair
 * reusing CategoryAttributeConfig.
 */
export function getEditableDynamicFieldsForCategory(
  categoryId: string | null,
  subcategoryId: string | null,
  definitions: readonly AttributeFieldDefinition[] = DEFAULT_ATTRIBUTE_DEFINITIONS,
): AttributeFieldDefinition[] {
  return getFieldsForCategory(categoryId, subcategoryId, definitions).filter(
    (f) => f.id !== "brand" && f.id !== "modelNumber" && !f.archived,
  );
}

/**
 * Identifies populated dynamic specification entries that become incompatible
 * when switching from one category/subcategory to another.
 */
export function findIncompatibleDynamicSpecs(
  currentDynamicValues: Readonly<Record<string, string>>,
  targetCategoryId: string | null,
  targetSubcategoryId: string | null,
  definitions: readonly AttributeFieldDefinition[] = DEFAULT_ATTRIBUTE_DEFINITIONS,
): { keys: string[]; labels: string[] } {
  const allowedIds = new Set(
    getEditableDynamicFieldsForCategory(
      targetCategoryId,
      targetSubcategoryId,
      definitions,
    ).map((f) => f.id),
  );
  const labelById = new Map(definitions.map((f) => [f.id, f.label]));

  const keys: string[] = [];
  const labels: string[] = [];

  for (const [key, raw] of Object.entries(currentDynamicValues)) {
    if (!raw || !raw.trim()) continue;
    if (!allowedIds.has(key)) {
      keys.push(key);
      labels.push(labelById.get(key) ?? formatAttributeLabel(key));
    }
  }

  return { keys, labels };
}

export function stripDynamicSpecKeys(
  values: Readonly<Record<string, string>>,
  keysToRemove: readonly string[],
): Record<string, string> {
  const removeSet = new Set(keysToRemove);
  const next: Record<string, string> = {};
  for (const [k, v] of Object.entries(values)) {
    if (!removeSet.has(k)) next[k] = v;
  }
  return next;
}

function serializeDynamic(values: Readonly<Record<string, string>>): string {
  return JSON.stringify(
    Object.entries(values)
      .filter(([, v]) => v.trim().length > 0)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => [k, v.trim()]),
  );
}

function serializePhotos(photos: readonly EditProductPhotoItem[]): string {
  return JSON.stringify(
    photos.map((p, idx) => ({
      id: p.id,
      src: typeof p.src === "string" ? p.src : `sprite:${p.src}`,
      isMain: p.isMain,
      order: idx,
    })),
  );
}

export function hasEditProductChanges(
  values: EditProductFormValues,
  initial: EditProductFormValues,
  role: UserRole,
): boolean {
  if (values.name.trim() !== initial.name.trim()) return true;
  if (values.brand.trim() !== initial.brand.trim()) return true;
  if (values.categoryId !== initial.categoryId) return true;
  if (values.categoryName.trim() !== initial.categoryName.trim()) return true;
  if (values.subcategoryId !== initial.subcategoryId) return true;
  if (values.subcategoryName.trim() !== initial.subcategoryName.trim()) {
    return true;
  }
  if (values.modelNumber.trim() !== initial.modelNumber.trim()) return true;
  if (values.partNumber.trim() !== initial.partNumber.trim()) return true;
  if (
    values.compatibleModelsText.trim() !== initial.compatibleModelsText.trim()
  ) {
    return true;
  }
  if (values.description.trim() !== initial.description.trim()) return true;
  if (values.publicNotes.trim() !== initial.publicNotes.trim()) return true;
  if (values.lowStockThreshold.trim() !== initial.lowStockThreshold.trim()) {
    return true;
  }
  if (values.wholesalePrice.trim() !== initial.wholesalePrice.trim()) {
    return true;
  }
  if (values.retailPrice.trim() !== initial.retailPrice.trim()) return true;
  if (values.mrpPrice.trim() !== initial.mrpPrice.trim()) return true;

  if (role === "owner") {
    if (values.purchasePrice.trim() !== initial.purchasePrice.trim()) {
      return true;
    }
    if (values.internalNotes.trim() !== initial.internalNotes.trim()) {
      return true;
    }
  }

  if (
    serializeDynamic(values.dynamicValues) !==
    serializeDynamic(initial.dynamicValues)
  ) {
    return true;
  }

  if (serializePhotos(values.photos) !== serializePhotos(initial.photos)) {
    return true;
  }

  return false;
}

export function validateEditProductForm(
  values: EditProductFormValues,
  originalRecord: ProductDetailsRecord,
  allCatalogProducts: readonly ProductDuplicateCandidate[],
  role: UserRole,
): {
  valid: boolean;
  errors: EditProductValidationErrors;
  similarMatches: SimilarProductMatch<ProductDuplicateCandidate>[];
} {
  const errors: EditProductValidationErrors = {};
  const isOwner = role === "owner";

  // 1. Authoritative name & exact duplicate validation (excludes self!)
  const nameCheck = validateProductNameAuthoritative(
    values.name,
    allCatalogProducts,
    {
      excludeSku: originalRecord.product.sku,
      excludeId: originalRecord.product.id ?? null,
    },
  );
  if (!nameCheck.valid) {
    errors.name = nameCheck.error ?? "Product name is invalid.";
  }

  // 2. Non-blocking similar product matches (excludes self!)
  let similarMatches: SimilarProductMatch<ProductDuplicateCandidate>[] = [];
  if (values.name.trim().length >= 3) {
    const engine = new SimilarProductEngine(allCatalogProducts);
    similarMatches = engine.findSimilar(values.name, {
      excludeSku: originalRecord.product.sku,
      excludeId: originalRecord.product.id ?? null,
      maxResults: 3,
    });
  }

  // 3. Mandatory photo rule (at least 1 valid photo)
  const validPhotos = values.photos.filter((p) => {
    if (typeof p.src === "string") return p.src.trim().length > 0;
    return typeof p.src === "number" && p.src >= 0;
  });
  if (validPhotos.length === 0) {
    errors.photos = "At least one product photo is required.";
  }

  // 4. Low stock threshold validation (Counted mode only; NEVER allows editing qty)
  if (originalRecord.product.stock.mode === "counted") {
    const rawThreshold = values.lowStockThreshold.trim();
    if (!/^\d+$/.test(rawThreshold)) {
      errors.lowStockThreshold =
        "Enter a whole number (0 or greater) for the low stock threshold.";
    } else {
      const parsed = Number.parseInt(rawThreshold, 10);
      if (!Number.isSafeInteger(parsed) || parsed < 0) {
        errors.lowStockThreshold = "Enter a valid non-negative whole number.";
      }
    }
  }

  // 5. Optional selling & MRP prices (empty -> null; never coerced to 0)
  const wholesale = parseOptionalPriceToPaise(values.wholesalePrice);
  if (wholesale.status === "invalid") errors.wholesalePrice = wholesale.error;

  const retail = parseOptionalPriceToPaise(values.retailPrice);
  if (retail.status === "invalid") errors.retailPrice = retail.error;

  const mrp = parseOptionalPriceToPaise(values.mrpPrice);
  if (mrp.status === "invalid") errors.mrpPrice = mrp.error;

  if (isOwner) {
    const purchase = parseOptionalPriceToPaise(values.purchasePrice);
    if (purchase.status === "invalid") errors.purchasePrice = purchase.error;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    similarMatches,
  };
}

/**
 * Produces an updated immutable ProductDetailsRecord from validated edit values.
 *
 * STRICTLY PRESERVES:
 * - product.id, product.sku, createdAt, productReference
 * - stock.mode, stock.qty (or stock.level), unit
 * - ownerOnly.purchasePricePaise & internalNotes during Employee edits!
 */
export function applyEditValuesToRecord(
  original: ProductDetailsRecord,
  values: EditProductFormValues,
  role: UserRole,
  nowIso: string = new Date().toISOString(),
): ProductDetailsRecord {
  const isOwner = role === "owner";
  const wholesale = parseOptionalPriceToPaise(values.wholesalePrice);
  const retail = parseOptionalPriceToPaise(values.retailPrice);
  const mrp = parseOptionalPriceToPaise(values.mrpPrice);
  const purchase = isOwner
    ? parseOptionalPriceToPaise(values.purchasePrice)
    : null;

  // Preserve stock tracking mode and exact quantity / manual level untouched!
  const nextStock =
    original.product.stock.mode === "counted"
      ? {
          ...original.product.stock,
          lowStockThreshold: Math.max(
            0,
            Number.parseInt(values.lowStockThreshold.trim(), 10) || 0,
          ),
        }
      : { ...original.product.stock };

  const orderedPhotos = [...values.photos].sort((a, b) => a.order - b.order);
  const mainIdx = Math.max(
    0,
    orderedPhotos.findIndex((p) => p.isMain),
  );
  // Put main photo first so existing thumbnails/viewers show it immediately
  const normalizedPhotos = orderedPhotos.length
    ? [
        orderedPhotos[mainIdx]!,
        ...orderedPhotos.filter((_, idx) => idx !== mainIdx),
      ].map((p, idx) => ({
        id: p.id,
        src: p.src,
        thumbnailSrc: p.thumbnailSrc,
        alt: p.alt || values.name.trim(),
        label: p.label,
        isMain: idx === 0,
        order: idx,
      }))
    : [];

  const mainPhoto = normalizedPhotos[0];
  const nextPhotoField =
    mainPhoto &&
    (typeof mainPhoto.src === "number" || typeof mainPhoto.src === "string")
      ? mainPhoto.src
      : original.product.photo;

  const customAttrs: Record<string, string> = {};
  for (const [k, v] of Object.entries(values.dynamicValues)) {
    const trimmed = v.trim();
    if (trimmed) customAttrs[k] = trimmed;
  }

  const compatibleList = values.compatibleModelsText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const nextProduct = {
    ...original.product,
    // Protected fields explicitly preserved:
    id: original.product.id,
    sku: original.product.sku,
    createdAt: original.product.createdAt,
    // Editable fields:
    name: values.name.trim(),
    brand: values.brand.trim() || undefined,
    categoryId: values.categoryId,
    category: values.categoryName.trim() || "Others",
    subcategoryId: values.subcategoryId,
    subcategory: values.subcategoryName.trim() || undefined,
    modelNumber: values.modelNumber.trim() || undefined,
    capacity: customAttrs.capacity || undefined,
    size: customAttrs.size || undefined,
    material: customAttrs.material || undefined,
    compatibleModels: compatibleList.length > 0 ? compatibleList : undefined,
    customAttributes:
      Object.keys(customAttrs).length > 0 ? customAttrs : undefined,
    photo: nextPhotoField,
    galleryPhotos: normalizedPhotos.map((p) => ({
      id: p.id,
      src: p.src,
      thumbnailSrc: p.thumbnailSrc,
      alt: p.alt,
      label: p.label,
    })),
    wholesalePricePaise: wholesale.status === "valid" ? wholesale.paise : null,
    retailPricePaise: retail.status === "valid" ? retail.paise : null,
    stock: nextStock,
    updatedAt: nowIso,
  };

  // Build updated dynamic attributes list with proper labels & units
  const resolvedDynamic = extractProductDynamicAttributes(
    nextProduct,
    Object.entries(customAttrs).map(([key, value]) => {
      const def = DEFAULT_ATTRIBUTE_DEFINITIONS.find((d) => d.id === key);
      return {
        key,
        label: def?.label ?? formatAttributeLabel(key),
        value,
      };
    }),
  );

  // CRITICAL: Preserve hidden owner-only fields untouched during Employee edits!
  const nextOwnerOnly = isOwner
    ? {
        purchasePricePaise:
          purchase && purchase.status === "valid" ? purchase.paise : null,
        internalNotes: values.internalNotes.trim() || null,
      }
    : (original.ownerOnly ?? null);

  return {
    ...original,
    product: nextProduct,
    partNumber: values.partNumber.trim() || null,
    mrpPaise: mrp.status === "valid" ? mrp.paise : null,
    description: values.description.trim() || null,
    publicNotes: values.publicNotes.trim() || null,
    photos: normalizedPhotos.map((p) => ({
      id: p.id,
      src: p.src,
      thumbnailSrc: p.thumbnailSrc,
      alt: p.alt,
      label: p.label,
    })),
    dynamicAttributes: resolvedDynamic,
    ownerOnly: nextOwnerOnly,
    // Protected metadata preserved:
    productReference: original.productReference,
    createdAt: original.createdAt,
    updatedAt: nowIso,
    syncStatus: "local",
  };
}
