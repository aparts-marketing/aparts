import { formatINRPaise, MASKED_AMOUNT } from "../home/CurrencyFormatter.ts";
import type { ProductPhotoItem } from "../image-viewer/photoViewer.ts";
import { getProductPhotos } from "../image-viewer/productPhotoFixtures.ts";
import type { InventoryProduct } from "../inventory/inventoryData.ts";
import { formatProductStockStatus } from "../inventory/StockStatusFormatter.ts";
import type { UserRole } from "../more/menuConfig.ts";
import type {
  MarginCalculationResult,
  ProductDetailsRecord,
  ProductDynamicAttributeItem,
  ProductSyncStatus,
} from "./types.ts";

/**
 * Formats an optional price stored in integer INR paise.
 * - null / undefined / non-finite -> "Not set" (NEVER converted to ₹0).
 * - 0 -> "₹0" (preserves genuine zero prices).
 * - hideAmounts -> "₹••••".
 */
export function formatOptionalPrice(
  paise: number | null | undefined,
  hideAmounts: boolean = false,
): string {
  if (typeof paise !== "number" || !Number.isFinite(paise)) {
    return "Not set";
  }
  if (hideAmounts) {
    return MASKED_AMOUNT;
  }
  return formatINRPaise(Math.round(paise));
}

/**
 * Computes profit amount and gross margin % relative to selling price
 * strictly for the shop owner when both selling price and purchase cost exist.
 *
 * Returns null when:
 * - role !== "owner" (never exposes profit info to employees)
 * - purchasePricePaise is null / unknown
 * - sellingPricePaise is null / unknown
 */
export function calculateProfitMargin(
  purchasePricePaise: number | null | undefined,
  sellingPricePaise: number | null | undefined,
  role: UserRole,
): MarginCalculationResult | null {
  if (role !== "owner") return null;
  if (
    typeof purchasePricePaise !== "number" ||
    !Number.isFinite(purchasePricePaise) ||
    typeof sellingPricePaise !== "number" ||
    !Number.isFinite(sellingPricePaise)
  ) {
    return null;
  }
  const cost = Math.round(purchasePricePaise);
  const sell = Math.round(sellingPricePaise);
  const profitPaise = sell - cost;
  const marginPercent =
    sell > 0 ? Math.round((profitPaise / sell) * 1000) / 10 : null;
  return {
    profitPaise,
    marginPercent,
    isLoss: profitPaise < 0,
  };
}

/**
 * Normalizes compatible models into a clean string array without inventing values.
 */
export function normalizeCompatibleModels(
  value: InventoryProduct["compatibleModels"],
): string[] {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value
      .map((entry) => String(entry).trim())
      .filter((entry) => entry.length > 0);
  }
  if (typeof value === "string") {
    return value
      .split(",")
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0);
  }
  return [];
}

/**
 * Formats an optional attribute key into a readable title label.
 */
export function formatAttributeLabel(rawKey: string): string {
  const spaced = rawKey
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim();
  if (!spaced) return rawKey;
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/**
 * Extracts dynamic specification entries directly from an InventoryProduct's
 * existing customAttributes and standard specification fields (capacity, size, material).
 */
export function extractProductDynamicAttributes(
  product: InventoryProduct,
  resolvedFromCatalog: readonly ProductDynamicAttributeItem[] = [],
): ProductDynamicAttributeItem[] {
  if (resolvedFromCatalog.length > 0) {
    return [...resolvedFromCatalog];
  }

  const items: ProductDynamicAttributeItem[] = [];
  const seenKeys = new Set<string>();

  if (product.capacity?.trim()) {
    items.push({
      key: "capacity",
      label: "Capacity",
      value: product.capacity.trim(),
    });
    seenKeys.add("capacity");
  }
  if (product.size?.trim()) {
    items.push({
      key: "size",
      label: "Size",
      value: product.size.trim(),
    });
    seenKeys.add("size");
  }
  if (product.material?.trim()) {
    items.push({
      key: "material",
      label: "Material",
      value: product.material.trim(),
    });
    seenKeys.add("material");
  }

  if (product.customAttributes) {
    for (const [key, val] of Object.entries(product.customAttributes)) {
      const normalized = key.toLowerCase();
      if (seenKeys.has(normalized)) continue;
      const meta = product.customFieldMeta?.[key];
      let formatted = "";
      if (typeof meta?.booleanValue === "boolean") {
        formatted = meta.booleanValue ? "Yes" : "No";
      } else if (Array.isArray(val)) {
        formatted = val.filter(Boolean).join(", ");
      } else if (typeof val === "string") {
        formatted = val.trim();
      }
      if (!formatted) continue;
      const unitSuffix = meta?.unit?.trim() ?? null;
      const displayValue =
        unitSuffix &&
        !formatted.toLowerCase().endsWith(unitSuffix.toLowerCase())
          ? `${formatted} ${unitSuffix}`
          : formatted;
      items.push({
        key,
        label: formatAttributeLabel(key),
        value: displayValue,
        unit: unitSuffix,
      });
    }
  }

  return items;
}

/**
 * Resolves ordered photographs for a product, reusing existing galleryPhotos or
 * the existing Phase 05.4 getProductPhotos fixture resolver.
 */
export function resolveProductGalleryPhotos(
  product: InventoryProduct,
  explicitPhotos?: readonly ProductPhotoItem[],
): ProductPhotoItem[] {
  if (explicitPhotos && explicitPhotos.length > 0) {
    return [...explicitPhotos];
  }
  if (product.galleryPhotos && product.galleryPhotos.length > 0) {
    return product.galleryPhotos.map((p) => ({
      id: p.id,
      src: p.src,
      thumbnailSrc: p.thumbnailSrc,
      alt: p.alt,
      label: p.label,
    }));
  }
  return getProductPhotos(product).filter((p) => {
    if (typeof p.src === "string") return p.src.trim().length > 0;
    return typeof p.src === "number" && p.src >= 0;
  });
}

/**
 * Formats an optional timestamp into readable Indian English date & time.
 * Returns null when timestamp is missing or invalid (never invents dates).
 */
export function formatProductTimestamp(
  value: string | number | null | undefined,
): string | null {
  if (value === null || value === undefined || value === "") return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function getSyncStatusLabel(status: ProductSyncStatus): {
  label: string;
  variant: "info" | "success" | "warning" | "neutral";
} {
  switch (status) {
    case "synced":
      return { label: "Synced", variant: "success" };
    case "pending":
      return { label: "Pending sync", variant: "warning" };
    case "offline":
      return { label: "Offline only", variant: "neutral" };
    case "local":
    default:
      return { label: "Saved locally", variant: "info" };
  }
}

/**
 * Builds a role-safe ProductDetailsRecord projection.
 * Strictly strips owner-only fields (purchase price & internal notes) when role !== "owner".
 */
export function projectProductDetailsForRole(
  record: ProductDetailsRecord,
  role: UserRole,
): ProductDetailsRecord {
  if (role === "owner") {
    return record;
  }
  return {
    ...record,
    ownerOnly: null,
  };
}

/**
 * Returns the display unit text for a counted stock product without inventing
 * quantities for manual stock tracking mode.
 */
export function getStockUnitDisplay(
  record: ProductDetailsRecord,
): string | null {
  const status = formatProductStockStatus(record.product);
  if (status.trackingMode !== "counted") return null;
  return record.unit?.trim() || "pcs";
}
