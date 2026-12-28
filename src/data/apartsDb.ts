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
  /**
   * Structured custom specification values preserving numeric values separately
   * from units, stable dropdown option IDs, and explicit false booleans.
   */
  customFieldMeta?: Record<string, ProductCustomFieldMeta>;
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
  newPaise: number | null;
  actor: string;
  timestamp: string;
  source: "Product Creation" | "Product Edit";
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

export interface CategoryRecord {
  /** Stable internal ID (never regenerated on rename; matches existing sample IDs). */
  id: string;
  /** Trimmed display name as entered by owner/admin. */
  name: string;
  /** Normalized NFKC case-insensitive uniqueness key (unique across active & archived). */
  nameKey: string;
  /** Optional Lucide icon key (e.g. "flame", "cooking-pot", "tag"). */
  iconKey?: string | null;
  /** Optional short description. */
  description?: string | null;
  archived: boolean;
  /** True for initial seeded sample categories (remains fully editable and archivable). */
  isDefault?: boolean;
  /** Optimistic record version for safe future sync & edits. */
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface SubcategoryRecord {
  /** Stable internal ID (never regenerated on rename; matches e.g. "pressure-cooker--gasket"). */
  id: string;
  /** Parent category ID (references CategoryRecord.id). */
  parentId: string;
  /** Trimmed display name as entered by owner/admin. */
  name: string;
  /** Normalized NFKC case-insensitive uniqueness key scoped to parentId. */
  nameKey: string;
  /** Optional Lucide icon key. */
  iconKey?: string | null;
  /** Optional short description. */
  description?: string | null;
  /** Individual archive status (preserved independently when parent is archived/restored). */
  archived: boolean;
  /** True for initial seeded sample subcategories (remains fully editable and archivable). */
  isDefault?: boolean;
  /** Optimistic record version for safe future sync & edits. */
  version: number;
  createdAt: string;
  updatedAt: string;
}

export type CustomFieldType =
  | "text"
  | "textarea"
  | "number"
  | "decimal"
  | "dropdown"
  | "multiselect"
  | "boolean"
  | "measurement";

export interface CustomFieldOption {
  /** Stable option identifier (never regenerated on rename). */
  id: string;
  /** Display label shown in forms, filters, and previews. */
  label: string;
  /** Normalized NFKC case-insensitive uniqueness key within a field. */
  labelKey: string;
  displayOrder: number;
  archived: boolean;
}

export interface ProductCustomFieldMeta {
  /** Stable CustomFieldRecord.id when created/updated via dynamic field config. */
  fieldId?: string;
  /** Stable key matching customAttributes[attributeKey]. */
  attributeKey: string;
  /** Raw text or numeric value string (stored separately from unit). */
  value?: string;
  /** Exact unit recorded when saved (never silently converted on config edit). */
  unit?: string | null;
  /** Stable selected option IDs for dropdown / multiselect fields. */
  optionIds?: string[];
  /** Explicit boolean value preserving `false` ("No") as populated. */
  booleanValue?: boolean;
  /** Parsed finite numeric value for exact/range inventory filtering. */
  numericValue?: number | null;
}

export interface CustomFieldRecord {
  /** Stable internal field ID (never regenerated on rename). */
  id: string;
  /** Stable attribute key linking product.customAttributes & core fields. */
  attributeKey: string;
  /** Parent category ID (references CategoryRecord.id). */
  categoryId: string;
  /** Optional subcategory ID (null = category-level, inherited by all subcategories). */
  subcategoryId: string | null;
  /** Display field name as configured by the owner. */
  name: string;
  /** Normalized NFKC case-insensitive uniqueness key within scope. */
  nameKey: string;
  type: CustomFieldType;
  /** Optional primary unit (e.g. "mm", "V", "W", "µF"). */
  unit?: string | null;
  /** Optional selectable unit list for measurement fields (e.g. ["L", "ml", "kg", "g"]). */
  units?: string[];
  /** Optional dropdown / multiselect options with stable IDs. */
  options?: CustomFieldOption[];
  allowCustomOption?: boolean;
  allowFractions?: boolean;
  placeholder?: string | null;
  helperText?: string | null;
  /** Show in Product Preview & compact spec summaries. */
  showInPreview: boolean;
  /** Index values for Inventory & Global Search. */
  searchable: boolean;
  /** Expose field in Advanced Inventory Filters. */
  filterable: boolean;
  displayOrder: number;
  archived: boolean;
  /** True for initial seeded / migrated default configs (still editable & archivable). */
  isDefault?: boolean;
  /** True for top-level CatalogProductRecord fields (capacity, size, material). */
  isCoreField?: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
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
  categories!: Table<CategoryRecord, string>;
  subcategories!: Table<SubcategoryRecord, string>;
  customFields!: Table<CustomFieldRecord, string>;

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

    // Version 3 adds persistent categories non-destructively (native IndexedDB version = 30).
    this.version(3).stores({
      demo: "id",
      catalogProducts: "id, &sku, &nameKey, categoryId, archived, createdAt",
      productPhotos: "id, productId, [productId+displayOrder]",
      productCosts: "productId",
      priceHistory: "id, productId, [productId+timestamp]",
      stockMovements: "id, productId, &operationId, [productId+timestamp]",
      productSubmissions: "submissionId, productId, createdAt",
      categories: "id, &nameKey, archived, createdAt",
    });

    // Version 4 adds persistent subcategories non-destructively (native IndexedDB version = 40).
    this.version(4).stores({
      demo: "id",
      catalogProducts: "id, &sku, &nameKey, categoryId, archived, createdAt",
      productPhotos: "id, productId, [productId+displayOrder]",
      productCosts: "productId",
      priceHistory: "id, productId, [productId+timestamp]",
      stockMovements: "id, productId, &operationId, [productId+timestamp]",
      productSubmissions: "submissionId, productId, createdAt",
      categories: "id, &nameKey, archived, createdAt",
      subcategories: "id, parentId, &[parentId+nameKey], archived, createdAt",
    });

    // Version 5 adds persistent custom field definitions non-destructively (native IndexedDB version = 50).
    this.version(5).stores({
      demo: "id",
      catalogProducts: "id, &sku, &nameKey, categoryId, archived, createdAt",
      productPhotos: "id, productId, [productId+displayOrder]",
      productCosts: "productId",
      priceHistory: "id, productId, [productId+timestamp]",
      stockMovements: "id, productId, &operationId, [productId+timestamp]",
      productSubmissions: "submissionId, productId, createdAt",
      categories: "id, &nameKey, archived, createdAt",
      subcategories: "id, parentId, &[parentId+nameKey], archived, createdAt",
      customFields:
        "id, categoryId, subcategoryId, archived, displayOrder, createdAt",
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
