import type { InventoryProduct } from "../inventory/inventoryData.ts";
import type { ManualStockLevel, TrackedStock } from "../home/stockAlerts.ts";
import {
  DuplicateProductDetector,
  normalizeProductNameKey,
} from "../products/DuplicateProductDetector.ts";
import {
  buildFilterableSpecificationsPayload,
  type AttributeFieldDefinition,
  type ProductSpecificationsState,
} from "../products/CategoryAttributeConfig.ts";
import type { ReadyPhotoPersistenceItem } from "../products/photoTypes.ts";
import { allocateNextSku } from "../products/skuGenerator.ts";
import {
  isStockAlreadyConfigured,
  isValidManualStockLevel,
} from "../products/stockTrackingLogic.ts";
import type {
  ApartsDatabase,
  CatalogProductRecord,
  InitialPriceHistoryRecord,
  PersistedProductPhotoRecord,
  ProductCostRecord,
  StockMovementRecord,
} from "./apartsDb.ts";

export type ProductSaveErrorCode =
  | "DUPLICATE_NAME"
  | "DUPLICATE_SKU"
  | "QUOTA_EXCEEDED"
  | "INVALID_DATA"
  | "OPENING_STOCK_EXISTS"
  | "PRODUCT_NOT_FOUND"
  | "STORAGE_FAILURE";

export class ProductRepositoryError extends Error {
  code: ProductSaveErrorCode;
  userMessage: string;

  constructor(
    code: ProductSaveErrorCode,
    userMessage: string,
    cause?: unknown,
  ) {
    super(userMessage, cause ? { cause } : undefined);
    this.name = "ProductRepositoryError";
    this.code = code;
    this.userMessage = userMessage;
  }
}

export interface SaveNewProductInput {
  /** Stable idempotency key per form submission attempt (prevents duplicates on retry). */
  submissionId: string;
  name: string;
  categoryId: string | null;
  categoryName: string | null;
  subcategoryId: string | null;
  subcategoryName: string | null;
  /** Ready, already-processed photo blobs (processed BEFORE opening transaction). */
  photos: readonly ReadyPhotoPersistenceItem[];
  /** Optional owner-only purchase cost in integer paise (null when empty). */
  purchasePricePaise: number | null;
  wholesalePricePaise: number | null;
  retailPricePaise: number | null;
  specifications: ProductSpecificationsState;
  /** Active dynamic field definitions used to capture stable optionIds & measurement units. */
  attributeDefinitions?: readonly AttributeFieldDefinition[];
  /** Must have unset qty/level (null) at creation time. */
  stock: TrackedStock;
  actor?: string;
}

export interface SaveNewProductResult {
  product: CatalogProductRecord;
  photos: PersistedProductPhotoRecord[];
  wasDuplicateSubmission: boolean;
}

export interface RecordOpeningStockInput {
  /** Stable idempotency key preventing duplicate opening stock writes. */
  operationId: string;
  productId: string;
  /** For counted mode: non-negative whole number (0 allowed). */
  countedQty?: number;
  /** For manual mode: explicitly selected level. */
  manualLevel?: ManualStockLevel;
  openingDate: string;
  actor?: string;
}

export interface RecordOpeningStockResult {
  product: CatalogProductRecord;
  movement: StockMovementRecord;
  wasDuplicateOperation: boolean;
}

function generateId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function mapStorageError(
  err: unknown,
  fallbackMessage: string,
): ProductRepositoryError {
  if (err instanceof ProductRepositoryError) return err;
  const name =
    err && typeof err === "object" && "name" in err
      ? String((err as { name?: unknown }).name)
      : "";
  const msg =
    err && typeof err === "object" && "message" in err
      ? String((err as { message?: unknown }).message)
      : "";
  if (name === "QuotaExceededError" || /quota/i.test(msg)) {
    return new ProductRepositoryError(
      "QUOTA_EXCEEDED",
      "Not enough storage on this device.",
      err,
    );
  }
  return new ProductRepositoryError("STORAGE_FAILURE", fallbackMessage, err);
}

/**
 * Ensures initial creation stock is strictly unset and mode-consistent.
 */
function sanitizeCreationStock(stock: TrackedStock): TrackedStock {
  if (stock.mode === "manual") {
    return { mode: "manual", level: null };
  }
  const safeThreshold = Math.max(0, Math.floor(stock.lowStockThreshold));
  if (!Number.isSafeInteger(safeThreshold)) {
    throw new ProductRepositoryError(
      "INVALID_DATA",
      "Enter a whole number for the stock limit.",
    );
  }
  return { mode: "counted", qty: null, lowStockThreshold: safeThreshold };
}

/**
 * Atomically saves a new product along with its compressed Blob photos,
 * thumbnails, separate owner-only purchase cost, initial price history, and
 * submission idempotency record inside one Dexie read-write transaction.
 *
 * Precondition: ALL image compression & thumbnail generation MUST be completed
 * before calling this function. No async image work runs inside the transaction.
 */
export async function saveNewProductAtomic(
  db: ApartsDatabase,
  input: SaveNewProductInput,
  seedProducts: readonly InventoryProduct[] = [],
): Promise<SaveNewProductResult> {
  const trimmedName = input.name.trim();
  const nameKey = normalizeProductNameKey(trimmedName);
  if (!nameKey) {
    throw new ProductRepositoryError(
      "INVALID_DATA",
      "Product name is required.",
    );
  }
  if (!input.photos || input.photos.length === 0) {
    throw new ProductRepositoryError(
      "INVALID_DATA",
      "Add at least one product photo.",
    );
  }

  const sanitizedStock = sanitizeCreationStock(input.stock);
  const specPayload = buildFilterableSpecificationsPayload(
    input.specifications,
    input.attributeDefinitions,
  );
  const actor = input.actor ?? "Owner";
  const nowIso = new Date().toISOString();

  // Pick main photo strictly by explicit flag, falling back to first ordered item.
  const orderedInputPhotos = [...input.photos].sort(
    (a, b) => a.order - b.order,
  );
  const mainIndex = Math.max(
    0,
    orderedInputPhotos.findIndex((p) => p.isMain),
  );

  try {
    return await db.transaction(
      "rw",
      [
        db.demo,
        db.catalogProducts,
        db.productPhotos,
        db.productCosts,
        db.priceHistory,
        db.productSubmissions,
      ],
      async () => {
        // 1. Idempotent retry protection (double-submit / uncertain retry).
        const existingSubmission = await db.productSubmissions.get(
          input.submissionId,
        );
        if (existingSubmission) {
          const existingProduct = await db.catalogProducts.get(
            existingSubmission.productId,
          );
          if (existingProduct) {
            const existingPhotos = await db.productPhotos
              .where("productId")
              .equals(existingProduct.id)
              .sortBy("displayOrder");
            return {
              product: existingProduct,
              photos: existingPhotos,
              wasDuplicateSubmission: true,
            };
          }
        }

        // 2. Gather latest catalog records (IndexedDB + seed + legacy demo store)
        //    for authoritative duplicate detection and collision-safe SKU allocation.
        const [storedProducts, legacyOwnerRow] = await Promise.all([
          db.catalogProducts.toArray(),
          db.demo.get("owner"),
        ]);

        const legacyProducts = legacyOwnerRow?.data?.products ?? [];
        const allExistingForChecks = [
          ...storedProducts.map((p) => ({
            sku: p.sku,
            name: p.name,
            archived: p.archived,
          })),
          ...seedProducts.map((p) => ({
            sku: p.sku,
            name: p.name,
            archived: p.archived,
          })),
          ...legacyProducts.map((p) => ({
            sku: p.sku,
            name: p.name,
            archived: false,
          })),
        ];

        const detector = new DuplicateProductDetector(allExistingForChecks);
        const dup = detector.findExactDuplicate(trimmedName);
        if (dup) {
          throw new ProductRepositoryError(
            "DUPLICATE_NAME",
            dup.isArchived
              ? "An archived product already uses this name."
              : "A product with this name already exists.",
          );
        }

        // Also guard indexed `&nameKey` constraint directly.
        const byNameKey = await db.catalogProducts
          .where("nameKey")
          .equals(nameKey)
          .first();
        if (byNameKey) {
          throw new ProductRepositoryError(
            "DUPLICATE_NAME",
            byNameKey.archived
              ? "An archived product already uses this name."
              : "A product with this name already exists.",
          );
        }

        // 3. Allocate collision-safe SKU (never uses count alone; never reuses archived SKU).
        const sku = allocateNextSku(allExistingForChecks);
        const existingSku = await db.catalogProducts
          .where("sku")
          .equals(sku)
          .first();
        if (existingSku) {
          throw new ProductRepositoryError(
            "DUPLICATE_SKU",
            "Unable to reserve a unique SKU. Please try again.",
          );
        }

        const productId = generateId("prod");

        // 4. Persist Blob-based photographs & thumbnails (no temporary object URLs!).
        const photoRecords: PersistedProductPhotoRecord[] =
          orderedInputPhotos.map((item, index) => ({
            id: item.id || generateId("photo"),
            productId,
            displayOrder: index,
            isMain: index === mainIndex,
            processedBlob: item.processedBlob,
            thumbnailBlob: item.thumbnailBlob,
            mimeType: item.mimeType,
            width: item.processedWidth,
            height: item.processedHeight,
            thumbWidth: item.thumbnailWidth,
            thumbHeight: item.thumbnailHeight,
            fileSizeBytes: item.processedSize,
            thumbnailSizeBytes: item.thumbnailSize,
            fingerprint: "",
            createdAt: nowIso,
          }));

        const mainPhotoId = photoRecords[mainIndex]?.id ?? photoRecords[0]!.id;

        // 5. Build cost-free catalog product record.
        const productRecord: CatalogProductRecord = {
          id: productId,
          sku,
          name: trimmedName,
          nameKey,
          categoryId: input.categoryId,
          categoryName: input.categoryName,
          subcategoryId: input.subcategoryId,
          subcategoryName: input.subcategoryName,
          mainPhotoId,
          photoIds: photoRecords.map((p) => p.id),
          wholesalePricePaise: input.wholesalePricePaise,
          retailPricePaise: input.retailPricePaise,
          ...(specPayload.brand ? { brand: specPayload.brand } : {}),
          ...(specPayload.modelNumber
            ? { modelNumber: specPayload.modelNumber }
            : {}),
          ...(specPayload.capacity ? { capacity: specPayload.capacity } : {}),
          ...(specPayload.size ? { size: specPayload.size } : {}),
          ...(specPayload.material ? { material: specPayload.material } : {}),
          ...(input.specifications.compatibleModels.length > 0
            ? {
                compatibleModels: input.specifications.compatibleModels.map(
                  (m) => ({ ...m }),
                ),
              }
            : {}),
          ...(specPayload.customAttributes
            ? { customAttributes: specPayload.customAttributes }
            : {}),
          ...(specPayload.customFieldMeta
            ? { customFieldMeta: specPayload.customFieldMeta }
            : {}),
          stock: sanitizedStock,
          archived: false,
          version: 1,
          createdAt: nowIso,
          updatedAt: nowIso,
          syncState: "local",
        };

        await db.catalogProducts.add(productRecord);
        await db.productPhotos.bulkAdd(photoRecords);

        // 6. Store owner-only manual reference purchase price separately.
        if (input.purchasePricePaise !== null) {
          const costRecord: ProductCostRecord = {
            productId,
            purchasePricePaise: input.purchasePricePaise,
            source: "manual_initial",
            updatedAt: nowIso,
          };
          await db.productCosts.put(costRecord);
        }

        // 7. Record initial price history strictly for explicitly entered prices.
        const historyEntries: InitialPriceHistoryRecord[] = [];
        const addPriceEntry = (
          priceType: InitialPriceHistoryRecord["priceType"],
          newPaise: number | null,
        ) => {
          if (newPaise === null) return;
          historyEntries.push({
            id: generateId("ph"),
            productId,
            sku,
            priceType,
            previousPaise: null,
            newPaise,
            actor,
            timestamp: nowIso,
            source: "Product Creation",
          });
        };
        addPriceEntry("purchase", input.purchasePricePaise);
        addPriceEntry("wholesale", input.wholesalePricePaise);
        addPriceEntry("retail", input.retailPricePaise);
        if (historyEntries.length > 0) {
          await db.priceHistory.bulkAdd(historyEntries);
        }

        // 8. Record idempotency submission receipt.
        await db.productSubmissions.add({
          submissionId: input.submissionId,
          productId,
          sku,
          createdAt: nowIso,
        });

        return {
          product: productRecord,
          photos: photoRecords,
          wasDuplicateSubmission: false,
        };
      },
    );
  } catch (err) {
    throw mapStorageError(err, "Unable to save product. Please try again.");
  }
}

/**
 * Records explicit Opening Stock as a SEPARATE atomic inventory operation.
 *
 * - Protects against duplicate opening stock on the same product.
 * - Idempotent per `operationId` for safe retries.
 * - Never creates supplier dues, purchase bills, or duplicate products.
 */
export async function recordOpeningStockAtomic(
  db: ApartsDatabase,
  input: RecordOpeningStockInput,
): Promise<RecordOpeningStockResult> {
  const actor = input.actor ?? "Owner";
  const nowIso = new Date().toISOString();

  try {
    return await db.transaction(
      "rw",
      [db.catalogProducts, db.stockMovements],
      async () => {
        // 1. Idempotency check on operationId.
        const existingOp = await db.stockMovements
          .where("operationId")
          .equals(input.operationId)
          .first();
        if (existingOp) {
          const existingProduct = await db.catalogProducts.get(
            existingOp.productId,
          );
          if (existingProduct) {
            return {
              product: existingProduct,
              movement: existingOp,
              wasDuplicateOperation: true,
            };
          }
        }

        // 2. Load latest product record inside transaction.
        const product = await db.catalogProducts.get(input.productId);
        if (!product) {
          throw new ProductRepositoryError(
            "PRODUCT_NOT_FOUND",
            "Unable to find this saved product.",
          );
        }

        // 3. Guard against duplicate opening stock or overwriting existing stock.
        const priorMovements = await db.stockMovements
          .where("productId")
          .equals(product.id)
          .count();
        if (priorMovements > 0 || isStockAlreadyConfigured(product.stock)) {
          throw new ProductRepositoryError(
            "OPENING_STOCK_EXISTS",
            "Opening stock has already been recorded for this product.",
          );
        }

        // 4. Construct compatible next stock state strictly by tracking mode.
        let nextStock: TrackedStock;
        if (product.stock.mode === "counted") {
          if (
            typeof input.countedQty !== "number" ||
            !Number.isSafeInteger(input.countedQty) ||
            input.countedQty < 0
          ) {
            throw new ProductRepositoryError(
              "INVALID_DATA",
              "Enter a whole number for the opening quantity.",
            );
          }
          nextStock = {
            mode: "counted",
            qty: input.countedQty,
            lowStockThreshold: product.stock.lowStockThreshold,
          };
        } else {
          if (!isValidManualStockLevel(input.manualLevel)) {
            throw new ProductRepositoryError(
              "INVALID_DATA",
              "Select an opening stock level.",
            );
          }
          nextStock = {
            mode: "manual",
            level: input.manualLevel,
          };
        }

        const updatedProduct: CatalogProductRecord = {
          ...product,
          stock: nextStock,
          version: product.version + 1,
          updatedAt: nowIso,
        };

        const movement: StockMovementRecord = {
          id: generateId("sm"),
          productId: product.id,
          sku: product.sku,
          operationId: input.operationId,
          reason: "Opening Stock",
          previousStock: product.stock,
          newStock: nextStock,
          openingDate: input.openingDate || nowIso.slice(0, 10),
          actor,
          timestamp: nowIso,
        };

        await db.catalogProducts.put(updatedProduct);
        await db.stockMovements.add(movement);

        return {
          product: updatedProduct,
          movement,
          wasDuplicateOperation: false,
        };
      },
    );
  } catch (err) {
    throw mapStorageError(
      err,
      "Unable to save opening stock. Please try again.",
    );
  }
}

export interface ManagedPhotoUrlEntry {
  thumbUrl: string;
  mainUrl: string;
}

/**
 * Projects a persisted CatalogProductRecord + its photo URLs into the unified
 * cost-free `InventoryProduct` shape consumed across Inventory, Search, Global
 * Search, Filters, Sorting, Low Stock Alerts, and Product Details.
 *
 * When `categoryNameById` is supplied, resolves the live category display name
 * from the category's stable `categoryId` so renames propagate immediately.
 */
export function projectCatalogProductToInventory(
  record: CatalogProductRecord,
  photos: readonly PersistedProductPhotoRecord[],
  urlCache: Map<string, ManagedPhotoUrlEntry>,
  categoryNameById?: ReadonlyMap<string, string>,
  subcategoryNameById?: ReadonlyMap<string, string>,
): InventoryProduct {
  const orderedPhotos = [...photos].sort(
    (a, b) => a.displayOrder - b.displayOrder,
  );
  const mainPhoto =
    orderedPhotos.find((p) => p.id === record.mainPhotoId) ??
    orderedPhotos.find((p) => p.isMain) ??
    orderedPhotos[0] ??
    null;

  const galleryPhotos = orderedPhotos.map((photo) => {
    let urls = urlCache.get(photo.id);
    if (!urls) {
      urls = {
        thumbUrl: URL.createObjectURL(photo.thumbnailBlob),
        mainUrl: URL.createObjectURL(photo.processedBlob),
      };
      urlCache.set(photo.id, urls);
    }
    return {
      id: photo.id,
      src: urls.mainUrl,
      thumbnailSrc: urls.thumbUrl,
      alt: record.name,
      label: photo.isMain ? "Main Photo" : undefined,
    };
  });

  const mainUrls = mainPhoto ? urlCache.get(mainPhoto.id) : undefined;
  const resolvedCategoryName =
    (record.categoryId
      ? categoryNameById?.get(record.categoryId)
      : undefined) ??
    record.categoryName?.trim() ??
    "Others";
  const resolvedSubcategoryName =
    (record.subcategoryId
      ? subcategoryNameById?.get(record.subcategoryId)
      : undefined) ??
    record.subcategoryName?.trim() ??
    undefined;

  const compatibleStrings =
    record.compatibleModels && record.compatibleModels.length > 0
      ? record.compatibleModels.map((m) =>
          `${m.brand.trim()} ${m.modelNumber.trim()}`.trim(),
        )
      : undefined;

  return {
    id: record.id,
    sku: record.sku,
    name: record.name,
    categoryId: record.categoryId ?? null,
    category: resolvedCategoryName,
    subcategoryId: record.subcategoryId ?? null,
    subcategory: resolvedSubcategoryName,
    photo: mainUrls?.thumbUrl ?? null,
    galleryPhotos,
    stock: record.stock,
    retailPricePaise: record.retailPricePaise,
    wholesalePricePaise: record.wholesalePricePaise,
    brand: record.brand,
    modelNumber: record.modelNumber,
    capacity: record.capacity,
    size: record.size,
    material: record.material,
    compatibleModels: compatibleStrings,
    customAttributes: record.customAttributes,
    customFieldMeta: record.customFieldMeta,
    archived: record.archived,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    isPersistedLocal: true,
  };
}
