import {
  classifyImageFormat,
  computeCompressionPercent,
  computeFitDimensions,
  detectMagicByteFormat,
  isWithinSafeDimensions,
  MAIN_INITIAL_QUALITY,
  MAIN_MIN_QUALITY,
  MAIN_TARGET_MAX_BYTES,
  MAX_MAIN_LONG_EDGE,
  PHOTO_ERROR_MESSAGES,
} from "./photoLogic";
import type { NormalizedCropRect, ProcessedPhotoPayload } from "./photoTypes";
import {
  canvasToBlob,
  generateThumbnailFromSource,
  supportsWebPEncoding,
} from "./ThumbnailGenerator";

/**
 * Browser-side local image processing service (Phase 07.2).
 *
 * - Never sends photographs to external APIs or paid services.
 * - Validates magic bytes AND real image decodability (never trusts extensions).
 * - Honors camera EXIF orientation via createImageBitmap({ imageOrientation: "from-image" }).
 * - Strips EXIF/GPS metadata by drawing onto a clean canvas before re-encoding.
 * - Adaptively compresses toward ~100–250 KB (WebP preferred, JPEG fallback)
 *   without crushing small spare-part text, model numbers, or electrical ratings.
 * - Never upscales small photos and releases ImageBitmaps/canvases immediately.
 */

interface DecodedImageHandle {
  source: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  release: () => void;
}

/**
 * Computes a SHA-256 hex digest for exact duplicate detection inside the same
 * product form. Falls back cleanly if crypto.subtle is unavailable.
 */
export async function computeFileFingerprint(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  if (
    typeof crypto !== "undefined" &&
    crypto.subtle &&
    typeof crypto.subtle.digest === "function"
  ) {
    const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
    const bytes = new Uint8Array(hashBuffer);
    let hex = "";
    for (let i = 0; i < bytes.length; i++) {
      hex += bytes[i]!.toString(16).padStart(2, "0");
    }
    return hex;
  }

  // Fallback FNV-1a sampled hash for non-secure contexts without crypto.subtle.
  const view = new Uint8Array(buffer);
  let hash = 2166136261;
  const stride = Math.max(1, Math.floor(view.length / 4096));
  for (let i = 0; i < view.length; i += stride) {
    hash ^= view[i]!;
    hash = Math.imul(hash, 16777619);
  }
  return `fallback-${view.length}-${(hash >>> 0).toString(16)}`;
}

async function decodeImageWithOrientation(
  blob: Blob,
): Promise<DecodedImageHandle> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(blob, {
        imageOrientation: "from-image",
      });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close(),
      };
    } catch {
      // Retry without options bag for older WebViews that reject imageOrientation.
      try {
        const bitmap = await createImageBitmap(blob);
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          release: () => bitmap.close(),
        };
      } catch {
        // Fall through to HTMLImageElement decoder below.
      }
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.decoding = "async";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Invalid image"));
      el.src = objectUrl;
    });
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      release: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

/**
 * Checks a small downscaled sample for meaningful alpha transparency so
 * transparent PNG/WebP spare-part cutouts keep clean transparency.
 */
function detectTransparency(
  source: ImageBitmap | HTMLImageElement | HTMLCanvasElement,
  srcWidth: number,
  srcHeight: number,
): boolean {
  const sampleSize = computeFitDimensions(srcWidth, srcHeight, 64);
  const canvas = document.createElement("canvas");
  canvas.width = sampleSize.width;
  canvas.height = sampleSize.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return false;
  try {
    ctx.drawImage(source, 0, 0, sampleSize.width, sampleSize.height);
    const pixels = ctx.getImageData(
      0,
      0,
      sampleSize.width,
      sampleSize.height,
    ).data;
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i]! < 250) return true;
    }
    return false;
  } catch {
    return false;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function encodeAdaptiveMainBlob(
  canvas: HTMLCanvasElement,
  hasTransparency: boolean,
): Promise<Blob> {
  const webp = supportsWebPEncoding();
  const preferredMime = webp
    ? "image/webp"
    : hasTransparency
      ? "image/png"
      : "image/jpeg";

  if (preferredMime === "image/png") {
    return canvasToBlob(canvas, "image/png");
  }

  let bestBlob = await canvasToBlob(
    canvas,
    preferredMime,
    MAIN_INITIAL_QUALITY,
  );

  // If WebP ended up larger than JPEG on a non-transparent photo, pick the smaller re-encoded blob.
  if (preferredMime === "image/webp" && !hasTransparency) {
    const jpegCandidate = await canvasToBlob(
      canvas,
      "image/jpeg",
      MAIN_INITIAL_QUALITY,
    );
    if (jpegCandidate.size < bestBlob.size) {
      bestBlob = jpegCandidate;
    }
  }

  // Adaptive step-down toward soft target (250 KB) while preserving technical legibility.
  const activeMime = bestBlob.type || preferredMime;
  if (bestBlob.size > MAIN_TARGET_MAX_BYTES) {
    const qualities = [0.72, 0.66, MAIN_MIN_QUALITY];
    for (const quality of qualities) {
      const candidate = await canvasToBlob(canvas, activeMime, quality);
      if (candidate.size < bestBlob.size) {
        bestBlob = candidate;
      }
      if (bestBlob.size <= MAIN_TARGET_MAX_BYTES) break;
    }
  }

  return bestBlob;
}

/**
 * Encodes an already drawn canvas into both compressed main Blob and separate
 * 320px thumbnail Blob, guaranteeing EXIF/GPS stripping.
 */
async function encodeCanvasToPhotoPair(
  canvas: HTMLCanvasElement,
  hasTransparency: boolean,
): Promise<{
  processedBlob: Blob;
  processedMimeType: string;
  thumbnail: Awaited<ReturnType<typeof generateThumbnailFromSource>>;
}> {
  const processedBlob = await encodeAdaptiveMainBlob(canvas, hasTransparency);
  const thumbnail = await generateThumbnailFromSource(
    canvas,
    canvas.width,
    canvas.height,
    { hasTransparency },
  );
  return {
    processedBlob,
    processedMimeType: processedBlob.type || "image/webp",
    thumbnail,
  };
}

/**
 * Validates, decodes, strips EXIF/GPS metadata, compresses, and builds a
 * separate 320px thumbnail from a user-selected File.
 */
export async function processProductPhotoFile(
  file: File,
): Promise<ProcessedPhotoPayload> {
  if (!file || file.size <= 0) {
    throw new Error(PHOTO_ERROR_MESSAGES.corrupted);
  }

  const formatHint = classifyImageFormat(file);
  if (formatHint === "unsupported") {
    throw new Error(PHOTO_ERROR_MESSAGES.unsupportedFormat);
  }

  // Inspect actual binary header so spoofed extensions (.jpg containing HTML/SVG/PDF) fail fast.
  const headerSlice = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const magicFormat = detectMagicByteFormat(headerSlice);
  if (magicFormat === "unknown") {
    throw new Error(
      formatHint === "heic"
        ? PHOTO_ERROR_MESSAGES.heicUnsupported
        : PHOTO_ERROR_MESSAGES.corrupted,
    );
  }

  const fingerprint = await computeFileFingerprint(file);

  let decoded: DecodedImageHandle;
  try {
    decoded = await decodeImageWithOrientation(file);
  } catch {
    throw new Error(
      magicFormat === "heic" || formatHint === "heic"
        ? PHOTO_ERROR_MESSAGES.heicUnsupported
        : PHOTO_ERROR_MESSAGES.corrupted,
    );
  }

  const canvas = document.createElement("canvas");
  try {
    if (!isWithinSafeDimensions(decoded.width, decoded.height)) {
      throw new Error(PHOTO_ERROR_MESSAGES.memoryLimit);
    }

    const mayHaveAlpha = magicFormat === "png" || magicFormat === "webp";
    const hasTransparency = mayHaveAlpha
      ? detectTransparency(decoded.source, decoded.width, decoded.height)
      : false;

    const target = computeFitDimensions(
      decoded.width,
      decoded.height,
      MAX_MAIN_LONG_EDGE,
    );
    canvas.width = target.width;
    canvas.height = target.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error(PHOTO_ERROR_MESSAGES.processingFailed);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const useWhiteBg = !supportsWebPEncoding() && !hasTransparency;
    if (useWhiteBg) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, target.width, target.height);
    }
    ctx.drawImage(decoded.source, 0, 0, target.width, target.height);

    // Release full-resolution decoded bitmap immediately before encoding.
    decoded.release();
    decoded = {
      source: decoded.source,
      width: decoded.width,
      height: decoded.height,
      release: () => {},
    };

    const { processedBlob, processedMimeType, thumbnail } =
      await encodeCanvasToPhotoPair(canvas, hasTransparency);

    return {
      fingerprint,
      originalSize: file.size,
      originalWidth: decoded.width,
      originalHeight: decoded.height,
      processedBlob,
      processedSize: processedBlob.size,
      processedWidth: target.width,
      processedHeight: target.height,
      processedMimeType,
      thumbnailBlob: thumbnail.blob,
      thumbnailSize: thumbnail.size,
      thumbnailWidth: thumbnail.width,
      thumbnailHeight: thumbnail.height,
      hasTransparency,
      compressionPercent: computeCompressionPercent(
        file.size,
        processedBlob.size,
      ),
    };
  } finally {
    decoded.release();
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * Rotates a processed Blob 90 degrees clockwise (+90) or counterclockwise (-90)
 * and regenerates its thumbnail cleanly.
 */
export async function rotatePhotoBlob(
  sourceBlob: Blob,
  delta: 90 | -90,
  options: { hasTransparency?: boolean } = {},
): Promise<{
  processedBlob: Blob;
  processedSize: number;
  processedWidth: number;
  processedHeight: number;
  processedMimeType: string;
  thumbnailBlob: Blob;
  thumbnailSize: number;
  thumbnailWidth: number;
  thumbnailHeight: number;
}> {
  const decoded = await decodeImageWithOrientation(sourceBlob);
  const canvas = document.createElement("canvas");
  try {
    const outW = decoded.height;
    const outH = decoded.width;
    canvas.width = outW;
    canvas.height = outH;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error(PHOTO_ERROR_MESSAGES.processingFailed);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.translate(outW / 2, outH / 2);
    ctx.rotate((delta * Math.PI) / 180);
    ctx.drawImage(decoded.source, -decoded.width / 2, -decoded.height / 2);
    decoded.release();

    const { processedBlob, processedMimeType, thumbnail } =
      await encodeCanvasToPhotoPair(canvas, Boolean(options.hasTransparency));

    return {
      processedBlob,
      processedSize: processedBlob.size,
      processedWidth: outW,
      processedHeight: outH,
      processedMimeType,
      thumbnailBlob: thumbnail.blob,
      thumbnailSize: thumbnail.size,
      thumbnailWidth: thumbnail.width,
      thumbnailHeight: thumbnail.height,
    };
  } finally {
    decoded.release();
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * Crops a processed Blob locally using normalized [0..1] coordinates and
 * regenerates its thumbnail cleanly without modifying the original gallery file.
 */
export async function cropPhotoBlob(
  sourceBlob: Blob,
  cropRect: NormalizedCropRect,
  options: { hasTransparency?: boolean } = {},
): Promise<{
  processedBlob: Blob;
  processedSize: number;
  processedWidth: number;
  processedHeight: number;
  processedMimeType: string;
  thumbnailBlob: Blob;
  thumbnailSize: number;
  thumbnailWidth: number;
  thumbnailHeight: number;
}> {
  const decoded = await decodeImageWithOrientation(sourceBlob);
  const canvas = document.createElement("canvas");
  try {
    const sx = Math.max(0, Math.round(cropRect.x * decoded.width));
    const sy = Math.max(0, Math.round(cropRect.y * decoded.height));
    const sw = Math.max(
      1,
      Math.min(decoded.width - sx, Math.round(cropRect.width * decoded.width)),
    );
    const sh = Math.max(
      1,
      Math.min(
        decoded.height - sy,
        Math.round(cropRect.height * decoded.height),
      ),
    );

    const target = computeFitDimensions(sw, sh, MAX_MAIN_LONG_EDGE);
    canvas.width = target.width;
    canvas.height = target.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error(PHOTO_ERROR_MESSAGES.processingFailed);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      decoded.source,
      sx,
      sy,
      sw,
      sh,
      0,
      0,
      target.width,
      target.height,
    );
    decoded.release();

    const { processedBlob, processedMimeType, thumbnail } =
      await encodeCanvasToPhotoPair(canvas, Boolean(options.hasTransparency));

    return {
      processedBlob,
      processedSize: processedBlob.size,
      processedWidth: target.width,
      processedHeight: target.height,
      processedMimeType,
      thumbnailBlob: thumbnail.blob,
      thumbnailSize: thumbnail.size,
      thumbnailWidth: thumbnail.width,
      thumbnailHeight: thumbnail.height,
    };
  } finally {
    decoded.release();
    canvas.width = 0;
    canvas.height = 0;
  }
}

export const ImageCompressionService = {
  processFile: processProductPhotoFile,
  rotateBlob: rotatePhotoBlob,
  cropBlob: cropPhotoBlob,
  computeFingerprint: computeFileFingerprint,
};
