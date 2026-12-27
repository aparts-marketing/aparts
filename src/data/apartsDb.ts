import Dexie, { type Table } from "dexie";
import type { TrackedStock } from "../home/stockAlerts.ts";
import type { CompatibleModelEntry } from "../products/CategoryAttributeConfig.ts";
import type { Store } from "../model.ts";

/**
 * Unified IndexedDB / Dexie database shared safely with the legacy prototype
 * (`/prototype.html`). Database name stays `"aparts-prototype"`.
 *
 * - Version 1 (preserved intact): `demo: "id"` (legacy prototype single-record store)
 * - Version 2 (non-destructive upgrade): adds normalized catalog tables while
 *   keeping existing `demo` products, prices, changes, draft, and sales untouched.
 */
export const APARTS_DB_NAME = "aparts-prototype";

export interface CatalogProductRecord {
  /** Stable internal UUID (never derived from product name or SKU). */
  id: string;
  /** Unique SKU (e.g. AP-1017). Never reused, never changed on edit. */
  sku: string;
  /** Original meaningful display name preserved as typed by owner. */
  name: string;
  /** Centralized normalized name key for unique exact duplicate enforcement. */
  nameKey: string;
  categoryId: string | null;
  categoryName: string | null;
  subcategoryId: string | null;
  subcategoryName: string | null;
  /** Stable ID of the main photograph in `productPhotos`. */
  mainPhotoId: string | null;
  /** Ordered stable photo IDs in `productPhotos`. */
  photoIds: string[];
  /** Optional selling prices in integer INR paise (null = unset, never 0). */
  wholesalePricePaise: number | null;
  retailPricePaise: number | null;
  brand?: string;
  modelNumber?: string;
  capacity?: string;
  size?: string;
  material?: string;
  compatibleModels?: CompatibleModelEntry[];
  customAttributes?: Record<string, string | string[]>;
  /** Stock tracking config; initial qty/level is strictly null ("Stock not set"). */
  stock: TrackedStock;
  archived: boolean;
  /** Optimistic record version for safe future sync & edits. */
  version: number;
  createdAt: string;
  updatedAt: string;
  /** Local-only sync state (never claims "synced" without real server ack). */
  syncState: "local";
}

export interface PersistedProductPhotoRecord {
  /** Stable unique photo ID. */
  id: string;
  productId: string;
  displayOrder: number;
  isMain: boolean;
  processedBlob: Blob;
  thumbnailBlob: Blob;
  mimeType: string;
  width: number;
  height: number;
  thumbWidth: number;
  thumbHeight: number;
  fileSizeBytes: number;
  thumbnailSizeBytes: number;
  fingerprint: string;
  createdAt: string;
}

/**
 * Owner-only manual reference purchase cost stored separately from ordinary
 * catalog projections so listings, search, and customer previews never touch it.
 */
export interface ProductCostRecord {
  productId: string;
  purchasePricePaise: number | null;
  source: "manual_initial" | "updated";
  updatedAt: string;
}

export interface InitialPriceHistoryRecord {
  id: string;
  productId: string;
  sku: string;
  priceType: "purchase" | "wholesale" | "retail";
  previousPaise: number | null;
  newPaise: number;
  actor: string;
  timestamp: string;
  source: "Product Creation";
}

export interface StockMovementRecord {
  id: string;
  productId: string;
  sku: string;
  /** Stable unique operation ID preventing duplicate opening stock writes. */
  operationId: string;
  reason: "Opening Stock";
  previousStock: TrackedStock;
  newStock: TrackedStock;
  openingDate: string;
  actor: string;
  timestamp: string;
}

export interface ProductSubmissionRecord {
  submissionId: string;
  productId: string;
  sku: string;
  createdAt: string;
}

export interface LegacyDemoRow {
  id: string;
  revision: number;
  data: Store;
}

export class ApartsDatabase extends Dexie {
  demo!: Table<LegacyDemoRow, string>;
  catalogProducts!: Table<CatalogProductRecord, string>;
  productPhotos!: Table<PersistedProductPhotoRecord, string>;
  productCosts!: Table<ProductCostRecord, string>;
  priceHistory!: Table<InitialPriceHistoryRecord, string>;
  stockMovements!: Table<StockMovementRecord, string>;
  productSubmissions!: Table<ProductSubmissionRecord, string>;

  constructor(name: string = APARTS_DB_NAME) {
    super(name);

    // Version 1 preserved verbatim for safe upgrade from legacy prototype data.
    this.version(1).stores({
      demo: "id",
    });

    // Version 2 adds normalized, Blob-friendly catalog tables non-destructively.
    this.version(2).stores({
      demo: "id",
      catalogProducts: "id, &sku, &nameKey, categoryId, archived, createdAt",
      productPhotos: "id, productId, [productId+displayOrder]",
      productCosts: "productId",
      priceHistory: "id, productId, [productId+timestamp]",
      stockMovements: "id, productId, &operationId, [productId+timestamp]",
      productSubmissions: "submissionId, productId, createdAt",
    });
  }
}

let sharedDbInstance: ApartsDatabase | null = null;

export function getApartsDb(): ApartsDatabase {
  if (!sharedDbInstance) {
    sharedDbInstance = new ApartsDatabase(APARTS_DB_NAME);
  }
  return sharedDbInstance;
}
