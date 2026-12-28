import type { UserRole } from "../more/menuConfig.ts";
import type {
  EditProductFormValues,
  EditProductSaveResult,
} from "./editProductTypes.ts";
import {
  applyEditValuesToRecord,
  validateEditProductForm,
} from "./editProductUtils.ts";
import type {
  ProductArchiveMutationResult,
  ProductHistoryEntry,
} from "./productHistoryTypes.ts";
import {
  buildProductUpdateHistoryEntries,
  dedupeHistoryEntries,
} from "./productHistoryUtils.ts";
import { sampleProductDetailsList } from "./sampleProductDetails.ts";
import { getSampleHistoryBySku } from "./sampleProductHistory.ts";
import type { ProductDetailsRecord } from "./types.ts";

/**
 * Isolated preview repository for Phase 09.2 Edit Product and Phase 09.3
 * Product History & Archive/Restore mutations.
 *
 * Storage namespaces:
 * - aparts.preview.product-details.v1  (JSON-safe product overrides)
 * - aparts.preview.product-history.v1  (recorded edit/price/archive/restore history)
 *
 * Safety rules:
 * - Never touches shared Dexie `aparts-prototype` schema or inventory data.
 * - Never inserts fictional sample transactions into recorded history storage.
 * - Never stores Base64 image blobs inside localStorage.
 * - Records history ONLY after successful, valid, changed writes.
 * - Products are NEVER permanently deleted (owner-only archive/restore).
 */

export const PRODUCT_DETAILS_PREVIEW_STORAGE_KEY =
  "aparts.preview.product-details.v1";
export const PRODUCT_HISTORY_PREVIEW_STORAGE_KEY =
  "aparts.preview.product-history.v1";

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function isBlobUrl(src: unknown): boolean {
  return typeof src === "string" && src.startsWith("blob:");
}

function stripSessionBlobUrls(record: ProductDetailsRecord): {
  sanitized: ProductDetailsRecord;
  strippedCount: number;
} {
  let strippedCount = 0;
  const persistedPhotos = record.photos.filter((p) => {
    if (isBlobUrl(p.src)) {
      strippedCount += 1;
      return false;
    }
    return true;
  });

  const finalPhotos =
    persistedPhotos.length > 0
      ? persistedPhotos
      : record.photos.filter((p) => !isBlobUrl(p.src));

  const mainPhoto = finalPhotos[0];
  const safePhoto =
    typeof record.product.photo === "string" && isBlobUrl(record.product.photo)
      ? (mainPhoto?.src ?? null)
      : record.product.photo;

  return {
    strippedCount,
    sanitized: {
      ...record,
      photos: finalPhotos,
      product: {
        ...record.product,
        photo: safePhoto,
        galleryPhotos: finalPhotos.length > 0 ? finalPhotos : undefined,
      },
    },
  };
}

function makeOperationId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export interface ProductDetailsPreviewRepository {
  listProducts(): ProductDetailsRecord[];
  getProductBySku(sku: string): ProductDetailsRecord | null;
  getHistoryForSku(sku: string): ProductHistoryEntry[];
  saveProductEdit(options: {
    sku: string;
    values: EditProductFormValues;
    role: UserRole;
    staffMember?: string;
    operationId?: string;
    timestamp?: string;
    simulateFailure?: boolean;
  }): EditProductSaveResult;
  archiveProduct(options: {
    sku: string;
    role: UserRole;
    reason?: string;
    staffMember?: string;
    operationId?: string;
    timestamp?: string;
    simulateFailure?: boolean;
  }): ProductArchiveMutationResult;
  restoreProduct(options: {
    sku: string;
    role: UserRole;
    reason?: string;
    staffMember?: string;
    operationId?: string;
    timestamp?: string;
    simulateFailure?: boolean;
  }): ProductArchiveMutationResult;
  resetOverrides(): void;
}

export function createProductDetailsPreviewRepository(
  options: {
    storage?: StorageLike | null;
    seed?: readonly ProductDetailsRecord[];
    extraProducts?: () => readonly ProductDetailsRecord[];
  } = {},
): ProductDetailsPreviewRepository {
  const storage =
    options.storage === undefined ? getDefaultStorage() : options.storage;
  const seed = options.seed ?? sampleProductDetailsList;

  // In-memory map holds latest session state (including newly added blob: photos)
  const sessionOverrides = new Map<string, ProductDetailsRecord>();

  function loadPersistedOverrides(): Record<string, ProductDetailsRecord> {
    if (!storage) return {};
    try {
      const raw = storage.getItem(PRODUCT_DETAILS_PREVIEW_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as unknown;
      if (!parsed || typeof parsed !== "object") return {};
      return parsed as Record<string, ProductDetailsRecord>;
    } catch {
      return {};
    }
  }

  function writePersistedOverrides(
    map: Record<string, ProductDetailsRecord>,
  ): void {
    if (!storage) return;
    storage.setItem(PRODUCT_DETAILS_PREVIEW_STORAGE_KEY, JSON.stringify(map));
  }

  function loadRecordedHistory(): Record<string, ProductHistoryEntry[]> {
    if (!storage) return {};
    try {
      const raw = storage.getItem(PRODUCT_HISTORY_PREVIEW_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as unknown;
      if (!parsed || typeof parsed !== "object") return {};
      return parsed as Record<string, ProductHistoryEntry[]>;
    } catch {
      return {};
    }
  }

  function appendRecordedHistory(
    skuKey: string,
    newEntries: readonly ProductHistoryEntry[],
  ): void {
    if (newEntries.length === 0) return;
    const allRecorded = loadRecordedHistory();
    const existing = Array.isArray(allRecorded[skuKey])
      ? allRecorded[skuKey]
      : [];
    const merged = dedupeHistoryEntries([...newEntries, ...existing]);
    if (storage) {
      storage.setItem(
        PRODUCT_HISTORY_PREVIEW_STORAGE_KEY,
        JSON.stringify({
          ...allRecorded,
          [skuKey]: merged,
        }),
      );
    }
  }

  function getMergedBySku(): Map<string, ProductDetailsRecord> {
    const persisted = loadPersistedOverrides();
    const merged = new Map<string, ProductDetailsRecord>();

    for (const entry of options.extraProducts?.() ?? [])
      merged.set(entry.product.sku.toLowerCase(), entry);
    for (const base of seed) {
      const key = base.product.sku.toLowerCase();
      merged.set(key, base);
    }
    for (const [key, rec] of Object.entries(persisted)) {
      if (rec && rec.product?.sku) {
        merged.set(key.toLowerCase(), rec);
      }
    }
    for (const [key, rec] of sessionOverrides.entries()) {
      merged.set(key.toLowerCase(), rec);
    }
    return merged;
  }

  function mutateArchiveState(options: {
    sku: string;
    targetArchived: boolean;
    role: UserRole;
    reason?: string;
    staffMember?: string;
    operationId?: string;
    timestamp?: string;
    simulateFailure?: boolean;
  }): ProductArchiveMutationResult {
    const {
      sku,
      targetArchived,
      role,
      reason = "",
      staffMember,
      operationId = makeOperationId(targetArchived ? "arc" : "rst"),
      timestamp = new Date().toISOString(),
      simulateFailure = false,
    } = options;

    if (role !== "owner") {
      throw new Error(
        targetArchived
          ? "Only the shop owner can archive products."
          : "Only the shop owner can restore archived products.",
      );
    }

    const merged = getMergedBySku();
    const key = sku.trim().toLowerCase();
    const original = merged.get(key);
    if (!original) {
      throw new Error(`Product "${sku}" could not be found.`);
    }

    if (Boolean(original.product.archived) === targetArchived) {
      throw new Error(
        targetArchived
          ? "This product is already archived."
          : "This product is already active.",
      );
    }

    if (simulateFailure) {
      throw new Error(
        targetArchived
          ? "Could not archive product due to a storage error. Please try again."
          : "Could not restore product due to a storage error. Please try again.",
      );
    }

    const updated: ProductDetailsRecord = {
      ...original,
      product: {
        ...original.product,
        archived: targetArchived,
        updatedAt: timestamp,
      },
      updatedAt: timestamp,
    };

    const historyEntry: ProductHistoryEntry = {
      id: `rec-${targetArchived ? "arc" : "rst"}-${operationId}`,
      sku: original.product.sku,
      activityType: targetArchived ? "product_archived" : "product_restored",
      timestamp,
      referenceNumber: `${targetArchived ? "ARC" : "RST"}-${operationId.slice(-6).toUpperCase()}`,
      source: "recorded",
      staffMember: staffMember ?? "Shop Owner",
      notesOrReason:
        reason.trim() ||
        (targetArchived
          ? "Product archived. SKU, images, and history preserved."
          : "Product restored to active inventory."),
      changes: [
        {
          field: "status",
          label: "Status",
          previousValue: targetArchived ? "Active" : "Archived",
          nextValue: targetArchived ? "Archived" : "Active",
        },
      ],
    };

    const persistedMap = loadPersistedOverrides();
    const { sanitized } = stripSessionBlobUrls(updated);
    writePersistedOverrides({
      ...persistedMap,
      [key]: sanitized,
    });
    appendRecordedHistory(key, [historyEntry]);
    sessionOverrides.set(key, updated);

    return { record: updated, historyEntry };
  }

  return {
    listProducts(): ProductDetailsRecord[] {
      return Array.from(getMergedBySku().values());
    },

    getProductBySku(sku: string): ProductDetailsRecord | null {
      const key = sku.trim().toLowerCase();
      if (!key) return null;
      return getMergedBySku().get(key) ?? null;
    },

    getHistoryForSku(sku: string): ProductHistoryEntry[] {
      const key = sku.trim().toLowerCase();
      if (!key) return [];
      const recorded = loadRecordedHistory()[key] ?? [];
      const sample = getSampleHistoryBySku(sku);
      return dedupeHistoryEntries([...recorded, ...sample]);
    },

    saveProductEdit({
      sku,
      values,
      role,
      staffMember,
      operationId = makeOperationId("edit"),
      timestamp = new Date().toISOString(),
      simulateFailure = false,
    }): EditProductSaveResult {
      const merged = getMergedBySku();
      const key = sku.trim().toLowerCase();
      const original = merged.get(key);
      if (!original) {
        throw new Error(`Product "${sku}" could not be found.`);
      }

      // Authoritative validation right before write (excludes current product!)
      const candidates = Array.from(merged.values()).map((r) => r.product);
      const check = validateEditProductForm(values, original, candidates, role);
      if (!check.valid) {
        const firstErr =
          check.errors.name ??
          check.errors.photos ??
          check.errors.lowStockThreshold ??
          check.errors.retailPrice ??
          check.errors.wholesalePrice ??
          check.errors.purchasePrice ??
          check.errors.mrpPrice ??
          "Please fix the highlighted errors before saving.";
        throw new Error(firstErr);
      }

      // Simulated write failure — zero state mutation, zero history written!
      if (simulateFailure) {
        throw new Error(
          "Could not save changes due to a storage error. Your edits are still on screen — please try again.",
        );
      }

      const updated: ProductDetailsRecord = {
        ...applyEditValuesToRecord(original, values, role),
        updatedAt: timestamp,
        product: {
          ...applyEditValuesToRecord(original, values, role).product,
          updatedAt: timestamp,
        },
      };

      const historyEntries = buildProductUpdateHistoryEntries({
        original,
        updated,
        values,
        role,
        staffMember:
          staffMember ?? (role === "owner" ? "Shop Owner" : "Staff Member"),
        timestamp,
        operationId,
      });

      const persistedMap = loadPersistedOverrides();
      const { sanitized, strippedCount } = stripSessionBlobUrls(updated);

      // Write JSON-safe override to localStorage (throws cleanly on quota error!)
      writePersistedOverrides({
        ...persistedMap,
        [key]: sanitized,
      });

      // Only persist history AFTER the product write succeeded and only if real diffs exist!
      if (historyEntries.length > 0) {
        appendRecordedHistory(key, historyEntries);
      }

      sessionOverrides.set(key, updated);

      return {
        record: updated,
        sessionOnlyPhotosCount: strippedCount,
      };
    },

    archiveProduct(opts) {
      return mutateArchiveState({ ...opts, targetArchived: true });
    },

    restoreProduct(opts) {
      return mutateArchiveState({ ...opts, targetArchived: false });
    },

    resetOverrides(): void {
      sessionOverrides.clear();
      if (storage) {
        if (typeof storage.removeItem === "function") {
          storage.removeItem(PRODUCT_DETAILS_PREVIEW_STORAGE_KEY);
          storage.removeItem(PRODUCT_HISTORY_PREVIEW_STORAGE_KEY);
        } else {
          storage.setItem(PRODUCT_DETAILS_PREVIEW_STORAGE_KEY, "{}");
          storage.setItem(PRODUCT_HISTORY_PREVIEW_STORAGE_KEY, "{}");
        }
      }
    },
  };
}
