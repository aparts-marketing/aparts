/**
 * Core types for Phase 07.2 Product Photos (camera, gallery, compression,
 * thumbnails, rotation, cropping, and future Phase 07.5 Dexie/IndexedDB saving).
 */

export type PhotoProcessingStatus = "processing" | "ready" | "error";
export type PhotoSourceType = "camera" | "gallery";
export type PhotoRotationDegrees = 0 | 90 | 180 | 270;
export type CropAspectPreset = "free" | "square";

export interface NormalizedCropRect {
  /** Normalized left coordinate [0..1]. */
  x: number;
  /** Normalized top coordinate [0..1]. */
  y: number;
  /** Normalized width (0..1]. */
  width: number;
  /** Normalized height (0..1]. */
  height: number;
}

export interface ProductPhotoRecord {
  /** Stable unique identifier (never relies on array position). */
  id: string;
  /** Display order integer. */
  order: number;
  /** True for the single main product photo used in lists/grids/search. */
  isMain: boolean;
  /** Current local processing state. */
  status: PhotoProcessingStatus;
  /** Origin trigger ("camera" or "gallery"). */
  sourceType: PhotoSourceType;
  /** Original file label (in memory only, never logged externally). */
  originalName: string;
  /** Original input file size in bytes. */
  originalSize: number;
  /** Original decoded dimensions before resize (0 while pending/failed). */
  originalWidth: number;
  originalHeight: number;
  /** Content fingerprint (SHA-256 hex) for exact duplicate prevention within one form. */
  fingerprint: string | null;
  /** Compressed main image Blob (EXIF/GPS stripped). Compatible with Dexie/IndexedDB. */
  processedBlob: Blob | null;
  /** Object URL owned by useProductPhotos (revoked on remove/replace/cleanup). */
  processedUrl: string | null;
  processedSize: number;
  processedWidth: number;
  processedHeight: number;
  processedMimeType: string;
  /** Separate lightweight thumbnail Blob (max 320px long edge, no auto-crop). */
  thumbnailBlob: Blob | null;
  /** Object URL owned by useProductPhotos (revoked on remove/replace/cleanup). */
  thumbnailUrl: string | null;
  thumbnailSize: number;
  thumbnailWidth: number;
  thumbnailHeight: number;
  /** Cumulative manual rotation applied to this photo. */
  rotation: PhotoRotationDegrees;
  /** Whether transparent pixels were detected (preserves transparency when encoding). */
  hasTransparency: boolean;
  /** Actual saved percentage (0..100), never fabricated. */
  compressionPercent: number;
  /** User-friendly English error message when status === "error". */
  errorMessage?: string;
  /** Transient File kept only for Retry after a failed attempt (cleared on success). */
  retryFile?: File;
}

export interface PhotoBatchProgress {
  completed: number;
  total: number;
}

export interface ProcessedPhotoPayload {
  fingerprint: string;
  originalSize: number;
  originalWidth: number;
  originalHeight: number;
  processedBlob: Blob;
  processedSize: number;
  processedWidth: number;
  processedHeight: number;
  processedMimeType: string;
  thumbnailBlob: Blob;
  thumbnailSize: number;
  thumbnailWidth: number;
  thumbnailHeight: number;
  hasTransparency: boolean;
  compressionPercent: number;
}

/**
 * Clean Blob-based output prepared for Phase 07.5 atomic IndexedDB persistence.
 * Never embeds large Base64 strings in localStorage.
 */
export interface ReadyPhotoPersistenceItem {
  id: string;
  order: number;
  isMain: boolean;
  mimeType: string;
  processedBlob: Blob;
  processedSize: number;
  processedWidth: number;
  processedHeight: number;
  thumbnailBlob: Blob;
  thumbnailSize: number;
  thumbnailWidth: number;
  thumbnailHeight: number;
}
