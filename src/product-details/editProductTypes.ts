import type { ProductPhotoItem } from "../image-viewer/photoViewer.ts";
import type { ProductDetailsRecord } from "./types.ts";

export interface EditProductPhotoItem extends ProductPhotoItem {
  /** True for photos added or replaced during the current unsaved edit session. */
  isNewSessionPhoto?: boolean;
  /** True for the single primary photo displayed in cards & search results. */
  isMain: boolean;
  /** Display order integer starting at 0. */
  order: number;
  /** Optional compressed Blob retained in memory until persisted by Dexie/repo. */
  processedBlob?: Blob;
  thumbnailBlob?: Blob;
}

export interface EditProductFormValues {
  name: string;
  brand: string;
  categoryId: string | null;
  categoryName: string;
  subcategoryId: string | null;
  subcategoryName: string;
  modelNumber: string;
  partNumber: string;
  compatibleModelsText: string;
  description: string;
  publicNotes: string;
  internalNotes: string;
  /** Only editable for Counted mode products (never changes stock qty or mode). */
  lowStockThreshold: string;
  /** Owner-only purchase price string (kept empty & untouched for employees). */
  purchasePrice: string;
  wholesalePrice: string;
  retailPrice: string;
  mrpPrice: string;
  /** Dynamic category-specific attributes keyed by attribute ID. */
  dynamicValues: Record<string, string>;
  /** Ordered draft photo list (original photos remain untouched until save succeeds). */
  photos: EditProductPhotoItem[];
}

export interface EditProductValidationErrors {
  name?: string;
  photos?: string;
  lowStockThreshold?: string;
  purchasePrice?: string;
  wholesalePrice?: string;
  retailPrice?: string;
  mrpPrice?: string;
  general?: string;
}

export interface EditProductSaveResult {
  record: ProductDetailsRecord;
  /** Non-fatal notice when newly picked photo Blobs cannot be stored in localStorage. */
  sessionOnlyPhotosCount: number;
}
