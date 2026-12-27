import type {
  CropAspectPreset,
  NormalizedCropRect,
  PhotoRotationDegrees,
  ProductPhotoRecord,
} from "./photoTypes.ts";

/**
 * Pure, DOM-free photo business rules & geometry helpers (Phase 07.2).
 * Safe to import directly in Node unit tests (`--experimental-strip-types`).
 */

export const MAX_MAIN_LONG_EDGE = 1600;
export const MAX_THUMBNAIL_LONG_EDGE = 320;
export const MAX_SOURCE_DIMENSION = 12000;
export const MAX_SOURCE_PIXELS = 64_000_000;

export const MAIN_INITIAL_QUALITY = 0.8;
export const MAIN_MIN_QUALITY = 0.62;
export const MAIN_TARGET_MAX_BYTES = 250 * 1024;
export const THUMBNAIL_INITIAL_QUALITY = 0.78;
export const THUMBNAIL_MIN_QUALITY = 0.64;
export const THUMBNAIL_TARGET_MAX_BYTES = 40 * 1024;

export const MIN_CROP_FRACTION = 0.08;

export const PHOTO_ERROR_MESSAGES = {
  required: "At least one product photo is required.",
  unsupportedFormat:
    "This image format is not supported. Please select a JPEG, PNG, or WebP photo.",
  heicUnsupported:
    "HEIC/HEIF photos are not supported by this browser. Please select a JPEG, PNG, or WebP photo.",
  corrupted: "Please select a valid image.",
  processingFailed: "Unable to process this photo.",
  duplicate: "This photo has already been added.",
  memoryLimit:
    "This photo is too large for this device. Please select a smaller image.",
  storageFull: "Not enough storage available.",
  cameraUnavailable:
    "Camera is not available on this device. You can choose a photo from Gallery instead.",
  cameraPermissionDenied:
    "Camera access was denied. Allow camera permission or choose a photo from Gallery.",
} as const;

export type SupportedFormatCheck = "supported" | "heic" | "unsupported";

const STANDARD_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/pjpeg",
  "image/png",
  "image/webp",
]);

const HEIC_MIME_TYPES = new Set([
  "image/heic",
  "image/heif",
  "image/heic-sequence",
  "image/heif-sequence",
]);

const STANDARD_EXTENSIONS = /\.(jpe?g|png|webp)$/i;
const HEIC_EXTENSIONS = /\.(heic|heif)$/i;
const EXPLICIT_UNSUPPORTED_EXTENSIONS =
  /\.(svgz?|gif|bmp|tiff?|ico|avif|pdf|mp4|mov|webm|txt|json|zip|html?)$/i;

/**
 * Checks whether a candidate File appears to be a supported image format.
 * Actual binary magic-byte inspection & decoding still run afterward so
 * spoofed extensions are always rejected.
 */
export function classifyImageFormat(file: {
  type: string;
  name: string;
}): SupportedFormatCheck {
  const mime = file.type.trim().toLowerCase();
  const name = file.name.trim().toLowerCase();

  if (
    mime === "image/svg+xml" ||
    mime === "image/gif" ||
    mime === "image/bmp"
  ) {
    return "unsupported";
  }
  if (HEIC_MIME_TYPES.has(mime) || HEIC_EXTENSIONS.test(name)) {
    return "heic";
  }
  if (STANDARD_MIME_TYPES.has(mime)) {
    return "supported";
  }
  if (!mime || mime === "application/octet-stream") {
    if (STANDARD_EXTENSIONS.test(name)) return "supported";
    if (EXPLICIT_UNSUPPORTED_EXTENSIONS.test(name)) return "unsupported";
  }
  return "unsupported";
}

/**
 * Inspects leading magic bytes of an image buffer to catch renamed/spoofed files.
 */
export function detectMagicByteFormat(
  bytes: Uint8Array,
): "jpeg" | "png" | "webp" | "heic" | "unknown" {
  if (bytes.length < 12) return "unknown";

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "png";
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "webp";
  }

  // HEIC/HEIF: .... "ftyp" (heic | heix | hevc | hevx | mif1 | msf1)
  if (
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const brand = String.fromCharCode(
      bytes[8]!,
      bytes[9]!,
      bytes[10]!,
      bytes[11]!,
    );
    if (
      brand === "heic" ||
      brand === "heix" ||
      brand === "hevc" ||
      brand === "hevx" ||
      brand === "mif1" ||
      brand === "msf1"
    ) {
      return "heic";
    }
  }

  return "unknown";
}

/**
 * Computes resized dimensions preserving aspect ratio without ever upscaling.
 */
export function computeFitDimensions(
  srcWidth: number,
  srcHeight: number,
  maxLongEdge: number,
): { width: number; height: number } {
  const safeW = Math.max(1, Math.round(srcWidth));
  const safeH = Math.max(1, Math.round(srcHeight));
  const safeMax = Math.max(1, Math.round(maxLongEdge));
  const longEdge = Math.max(safeW, safeH);

  if (longEdge <= safeMax) {
    return { width: safeW, height: safeH };
  }

  const scale = safeMax / longEdge;
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

/**
 * Protects lower-end mobile devices from excessive image decompression memory.
 */
export function isWithinSafeDimensions(width: number, height: number): boolean {
  if (!Number.isFinite(width) || !Number.isFinite(height)) return false;
  if (width <= 0 || height <= 0) return false;
  if (width > MAX_SOURCE_DIMENSION || height > MAX_SOURCE_DIMENSION) {
    return false;
  }
  return width * height <= MAX_SOURCE_PIXELS;
}

export function nextRotationDegrees(
  current: PhotoRotationDegrees,
  delta: 90 | -90,
): PhotoRotationDegrees {
  const normalized = (((current + delta) % 360) + 360) % 360;
  return normalized as PhotoRotationDegrees;
}

export function rotateDimensions(
  width: number,
  height: number,
  degrees: PhotoRotationDegrees,
): { width: number; height: number } {
  if (degrees === 90 || degrees === 270) {
    return { width: height, height: width };
  }
  return { width, height };
}

/**
 * Clamps a normalized crop rectangle inside [0..1], preserving a sensible
 * minimum size and optional square pixel aspect ratio.
 */
export function clampCropRect(
  rect: NormalizedCropRect,
  preset: CropAspectPreset = "free",
  imageAspect = 1,
): NormalizedCropRect {
  const safeAspect =
    Number.isFinite(imageAspect) && imageAspect > 0 ? imageAspect : 1;

  let width = Math.min(1, Math.max(MIN_CROP_FRACTION, rect.width));
  let height = Math.min(1, Math.max(MIN_CROP_FRACTION, rect.height));

  if (preset === "square") {
    // Pixel square: (width * imgW) === (height * imgH) => width * safeAspect === height
    const maxSquareHeight = Math.min(1, safeAspect);
    const maxSquareWidth = maxSquareHeight / safeAspect;
    const targetH = Math.min(
      maxSquareHeight,
      Math.max(MIN_CROP_FRACTION, height),
    );
    const targetW = targetH / safeAspect;
    if (targetW > maxSquareWidth) {
      width = maxSquareWidth;
      height = width * safeAspect;
    } else {
      width = targetW;
      height = targetH;
    }
  }

  const x = Math.min(1 - width, Math.max(0, rect.x));
  const y = Math.min(1 - height, Math.max(0, rect.y));

  return { x, y, width, height };
}

/**
 * Returns a centered full-image or largest-possible centered square crop rect.
 */
export function createDefaultCropRect(
  preset: CropAspectPreset,
  imageAspect = 1,
): NormalizedCropRect {
  if (preset === "free") {
    return { x: 0, y: 0, width: 1, height: 1 };
  }
  const safeAspect =
    Number.isFinite(imageAspect) && imageAspect > 0 ? imageAspect : 1;
  if (safeAspect >= 1) {
    // Landscape: full height, centered square width.
    const width = 1 / safeAspect;
    return { x: (1 - width) / 2, y: 0, width, height: 1 };
  }
  // Portrait: full width, centered square height.
  const height = safeAspect;
  return { x: 0, y: (1 - height) / 2, width: 1, height };
}

/**
 * Guarantees strictly one valid ("ready") photo is marked as main.
 * If the current main was removed or failed, promotes the next lowest-order
 * ready photo. Never marks a "processing" or "error" photo as main.
 */
export function reconcileMainPhoto<
  T extends Pick<ProductPhotoRecord, "id" | "order" | "isMain" | "status">,
>(photos: readonly T[]): T[] {
  const readySorted = photos
    .filter((p) => p.status === "ready")
    .sort((a, b) => a.order - b.order);

  if (readySorted.length === 0) {
    return photos.map((p) => (p.isMain ? { ...p, isMain: false } : p));
  }

  const existingMain = readySorted.find((p) => p.isMain);
  const chosenMainId = existingMain ? existingMain.id : readySorted[0]!.id;

  let changed = false;
  const next = photos.map((p) => {
    const shouldBeMain = p.status === "ready" && p.id === chosenMainId;
    if (p.isMain !== shouldBeMain) {
      changed = true;
      return { ...p, isMain: shouldBeMain };
    }
    return p;
  });

  return changed ? next : [...photos];
}

export function hasValidReadyPhoto(
  photos: readonly Pick<
    ProductPhotoRecord,
    "status" | "processedBlob" | "processedUrl"
  >[],
): boolean {
  return photos.some(
    (p) =>
      p.status === "ready" &&
      p.processedBlob !== null &&
      typeof p.processedUrl === "string" &&
      p.processedUrl.length > 0,
  );
}

export function isPhotoProcessingActive(
  photos: readonly Pick<ProductPhotoRecord, "status">[],
): boolean {
  return photos.some((p) => p.status === "processing");
}

export function getPhotoProcessingLabel(
  completed: number,
  total: number,
): string {
  if (total <= 1) return "Processing photo...";
  const current = Math.min(total, Math.max(1, completed + 1));
  return `Processing ${current} of ${total} photos`;
}

export function computeCompressionPercent(
  originalBytes: number,
  processedBytes: number,
): number {
  if (originalBytes <= 0 || processedBytes >= originalBytes) return 0;
  return Math.round(((originalBytes - processedBytes) / originalBytes) * 100);
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Maps unknown processing failures to clear owner-friendly English messages
 * without exposing raw stack traces or technical exception text.
 */
export function classifyPhotoError(
  error: unknown,
  formatHint?: SupportedFormatCheck,
): string {
  if (formatHint === "heic") {
    return PHOTO_ERROR_MESSAGES.heicUnsupported;
  }
  if (formatHint === "unsupported") {
    return PHOTO_ERROR_MESSAGES.unsupportedFormat;
  }

  const name = error instanceof Error ? error.name.toLowerCase() : "";
  const message =
    error instanceof Error
      ? error.message.toLowerCase()
      : String(error).toLowerCase();

  if (
    name.includes("quota") ||
    message.includes("quota") ||
    message.includes("storage")
  ) {
    return PHOTO_ERROR_MESSAGES.storageFull;
  }
  if (
    message.includes("too large") ||
    message.includes("memory") ||
    message.includes("dimension")
  ) {
    return PHOTO_ERROR_MESSAGES.memoryLimit;
  }
  if (message.includes("heic") || message.includes("heif")) {
    return PHOTO_ERROR_MESSAGES.heicUnsupported;
  }
  if (message.includes("unsupported")) {
    return PHOTO_ERROR_MESSAGES.unsupportedFormat;
  }
  if (
    message.includes("corrupt") ||
    message.includes("decode") ||
    message.includes("valid image") ||
    message.includes("invalid image")
  ) {
    return PHOTO_ERROR_MESSAGES.corrupted;
  }

  return PHOTO_ERROR_MESSAGES.processingFailed;
}

/**
 * Checks whether an exact fingerprint already exists among active photos
 * (optionally ignoring one photo ID during replacement).
 */
export function isDuplicateFingerprint(
  fingerprint: string,
  photos: readonly Pick<ProductPhotoRecord, "id" | "fingerprint" | "status">[],
  excludePhotoId?: string,
): boolean {
  if (!fingerprint) return false;
  return photos.some(
    (p) =>
      p.id !== excludePhotoId &&
      p.status !== "error" &&
      p.fingerprint !== null &&
      p.fingerprint === fingerprint,
  );
}
