import {
  computeFitDimensions,
  MAX_THUMBNAIL_LONG_EDGE,
  THUMBNAIL_INITIAL_QUALITY,
  THUMBNAIL_MIN_QUALITY,
  THUMBNAIL_TARGET_MAX_BYTES,
} from "./photoLogic";

export interface GeneratedThumbnail {
  blob: Blob;
  width: number;
  height: number;
  size: number;
  mimeType: string;
}

let cachedWebPSupport: boolean | null = null;

/**
 * Checks once whether this browser can encode WebP via Canvas.
 */
export function supportsWebPEncoding(): boolean {
  if (cachedWebPSupport !== null) return cachedWebPSupport;
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 2;
    canvas.height = 2;
    cachedWebPSupport = canvas
      .toDataURL("image/webp")
      .startsWith("data:image/webp");
  } catch {
    cachedWebPSupport = false;
  }
  return cachedWebPSupport;
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
          return;
        }
        reject(new Error("Canvas encoding failed"));
      },
      mimeType,
      quality,
    );
  });
}

/**
 * Generates a lightweight thumbnail (max 320px long edge) preserving the exact
 * aspect ratio without automatic cropping. Reuses WebP when supported (or JPEG
 * fallback; PNG fallback for transparent images when WebP encoding is absent).
 *
 * Strips EXIF and GPS metadata naturally because pixels are drawn onto a fresh
 * canvas.
 */
export async function generateThumbnailFromSource(
  source: ImageBitmap | HTMLImageElement | HTMLCanvasElement,
  sourceWidth: number,
  sourceHeight: number,
  options: { hasTransparency?: boolean } = {},
): Promise<GeneratedThumbnail> {
  const target = computeFitDimensions(
    sourceWidth,
    sourceHeight,
    MAX_THUMBNAIL_LONG_EDGE,
  );
  const canvas = document.createElement("canvas");
  canvas.width = target.width;
  canvas.height = target.height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas context unavailable");
  }

  const webp = supportsWebPEncoding();
  const hasTransparency = Boolean(options.hasTransparency);
  const mimeType = webp
    ? "image/webp"
    : hasTransparency
      ? "image/png"
      : "image/jpeg";

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // JPEG has no alpha channel; fill clean white behind transparent areas.
  if (mimeType === "image/jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, target.width, target.height);
  }
  ctx.drawImage(source, 0, 0, target.width, target.height);

  try {
    if (mimeType === "image/png") {
      const blob = await canvasToBlob(canvas, "image/png");
      return {
        blob,
        width: target.width,
        height: target.height,
        size: blob.size,
        mimeType: blob.type || "image/png",
      };
    }

    let bestBlob = await canvasToBlob(
      canvas,
      mimeType,
      THUMBNAIL_INITIAL_QUALITY,
    );

    if (bestBlob.size > THUMBNAIL_TARGET_MAX_BYTES) {
      const qualities = [0.7, THUMBNAIL_MIN_QUALITY];
      for (const quality of qualities) {
        const candidate = await canvasToBlob(canvas, mimeType, quality);
        if (candidate.size < bestBlob.size) {
          bestBlob = candidate;
        }
        if (bestBlob.size <= THUMBNAIL_TARGET_MAX_BYTES) break;
      }
    }

    return {
      blob: bestBlob,
      width: target.width,
      height: target.height,
      size: bestBlob.size,
      mimeType: bestBlob.type || mimeType,
    };
  } finally {
    // Release backing store immediately on memory-constrained Android devices.
    canvas.width = 0;
    canvas.height = 0;
  }
}

export const ThumbnailGenerator = {
  generateFromSource: generateThumbnailFromSource,
  supportsWebPEncoding,
};
