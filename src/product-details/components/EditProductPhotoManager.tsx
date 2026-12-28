import {
  ArrowLeft,
  ArrowRight,
  Maximize2,
  RefreshCw,
  Star,
  Trash2,
} from "lucide-react";
import { useRef, useState } from "react";
import { ProductImageViewer } from "../../image-viewer";
import { OptimizedProductImage } from "../../inventory/OptimizedProductImage";
import { CameraCaptureButton } from "../../products/CameraCaptureButton";
import { GalleryPicker } from "../../products/GalleryPicker";
import { processProductPhotoFile } from "../../products/ImageCompressionService";
import { MainPhotoBadge } from "../../products/MainPhotoBadge";
import { PHOTO_ERROR_MESSAGES } from "../../products/photoLogic";
import type { EditProductPhotoItem } from "../editProductTypes";

export interface EditProductPhotoManagerProps {
  productName: string;
  sku: string;
  photos: readonly EditProductPhotoItem[];
  error?: string;
  onChangePhotos: (next: EditProductPhotoItem[]) => void;
  onProcessingChange?: (processing: boolean) => void;
  /** Optional hook so EditProductScreen can track temporary session URLs for cleanup on discard. */
  onRegisterSessionUrl?: (url: string) => void;
}

function normalizePhotoList(
  list: readonly EditProductPhotoItem[],
): EditProductPhotoItem[] {
  if (list.length === 0) return [];
  const hasMain = list.some((p) => p.isMain);
  return list.map((p, idx) => ({
    ...p,
    order: idx,
    isMain: hasMain ? p.isMain : idx === 0,
  }));
}

function createPhotoId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `photo-${crypto.randomUUID()}`;
  }
  return `photo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Edit Product Photo Manager:
 * - Reuses CameraCaptureButton, GalleryPicker, processProductPhotoFile,
 *   MainPhotoBadge, OptimizedProductImage, and ProductImageViewer.
 * - Supports add (camera/gallery), replace, remove, reorder, set primary, fullscreen view.
 * - Never deletes existing stored images prior to Save; Cancel keeps originals intact.
 * - Shows clear validation error when attempting to save with 0 photos.
 */
export function EditProductPhotoManager({
  productName,
  sku,
  photos,
  error,
  onChangePhotos,
  onProcessingChange,
  onRegisterSessionUrl,
}: EditProductPhotoManagerProps) {
  const [processingLabel, setProcessingLabel] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const replaceTargetIdRef = useRef<string | null>(null);

  async function processFilesAndAppend(files: FileList) {
    if (files.length === 0) return;
    setPhotoError(null);
    onProcessingChange?.(true);
    const added: EditProductPhotoItem[] = [];
    const total = files.length;

    try {
      for (let i = 0; i < total; i++) {
        const file = files[i]!;
        setProcessingLabel(
          total === 1
            ? "Processing photo..."
            : `Processing ${i + 1} of ${total} photos`,
        );
        try {
          const payload = await processProductPhotoFile(file);
          const processedUrl = URL.createObjectURL(payload.processedBlob);
          const thumbnailUrl = URL.createObjectURL(payload.thumbnailBlob);
          onRegisterSessionUrl?.(processedUrl);
          onRegisterSessionUrl?.(thumbnailUrl);
          added.push({
            id: createPhotoId(),
            src: processedUrl,
            thumbnailSrc: thumbnailUrl,
            alt: productName || "Product photo",
            label: "New photo",
            isMain: photos.length === 0 && added.length === 0,
            order: photos.length + added.length,
            isNewSessionPhoto: true,
            processedBlob: payload.processedBlob,
            thumbnailBlob: payload.thumbnailBlob,
          });
        } catch (err) {
          const msg =
            err instanceof Error ? err.message : PHOTO_ERROR_MESSAGES.corrupted;
          setPhotoError(msg);
        }
      }
      if (added.length > 0) {
        onChangePhotos(normalizePhotoList([...photos, ...added]));
      }
    } finally {
      setProcessingLabel(null);
      onProcessingChange?.(false);
    }
  }

  async function handleReplaceFile(file: File, targetId: string) {
    setPhotoError(null);
    setProcessingLabel("Replacing photo...");
    onProcessingChange?.(true);
    try {
      const payload = await processProductPhotoFile(file);
      const processedUrl = URL.createObjectURL(payload.processedBlob);
      const thumbnailUrl = URL.createObjectURL(payload.thumbnailBlob);
      onRegisterSessionUrl?.(processedUrl);
      onRegisterSessionUrl?.(thumbnailUrl);

      const next = photos.map((p) =>
        p.id === targetId
          ? {
              ...p,
              id: createPhotoId(),
              src: processedUrl,
              thumbnailSrc: thumbnailUrl,
              label: "Replaced photo",
              isNewSessionPhoto: true,
              processedBlob: payload.processedBlob,
              thumbnailBlob: payload.thumbnailBlob,
            }
          : p,
      );
      onChangePhotos(normalizePhotoList(next));
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : PHOTO_ERROR_MESSAGES.corrupted;
      setPhotoError(msg);
    } finally {
      setProcessingLabel(null);
      onProcessingChange?.(false);
    }
  }

  function handleSetMain(id: string) {
    const next = photos.map((p) => ({
      ...p,
      isMain: p.id === id,
    }));
    onChangePhotos(normalizePhotoList(next));
  }

  function handleMove(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= photos.length) return;
    const copy = [...photos];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved!);
    onChangePhotos(normalizePhotoList(copy));
  }

  function handleRemove(id: string) {
    const next = photos.filter((p) => p.id !== id);
    onChangePhotos(normalizePhotoList(next));
  }

  const displayError = error ?? photoError;

  return (
    <div
      data-testid="edit-photo-manager"
      className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-bold leading-5 text-fg-primary">
            Product Photos <span className="text-error-text">*</span>
          </h2>
          <p className="text-[12px] text-fg-muted">
            {photos.length} {photos.length === 1 ? "photo" : "photos"} · At
            least one photo is required to save.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <CameraCaptureButton
            compact
            label="Camera"
            disabled={Boolean(processingLabel)}
            testId="edit-photo-camera"
            onCapture={(files) => void processFilesAndAppend(files)}
            onError={setPhotoError}
          />
          <GalleryPicker
            compact
            label="Gallery"
            disabled={Boolean(processingLabel)}
            testId="edit-photo-gallery"
            onSelect={(files) => void processFilesAndAppend(files)}
          />
        </div>
      </div>

      {/* Hidden input used by per-photo Replace button */}
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif"
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const targetId = replaceTargetIdRef.current;
          e.target.value = "";
          if (file && targetId) {
            void handleReplaceFile(file, targetId);
          }
        }}
      />

      {processingLabel && (
        <div
          role="status"
          className="rounded-lg border border-info-border bg-info-soft px-3 py-2 text-[12px] font-medium text-info-text"
        >
          {processingLabel}
        </div>
      )}

      {displayError && (
        <p
          role="alert"
          data-testid="edit-photo-error"
          className="rounded-lg border border-error-border bg-error-soft px-3 py-2 text-[12px] font-medium text-error-text"
        >
          {displayError}
        </p>
      )}

      {photos.length === 0 ? (
        <div
          data-testid="edit-photos-empty"
          className="rounded-lg border border-dashed border-error-border bg-error-soft/30 px-4 py-6 text-center text-[13px] text-fg-secondary"
        >
          No photos selected. Add at least one photo using Camera or Gallery
          before saving.
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {photos.map((photo, idx) => (
            <li
              key={photo.id}
              data-testid={`edit-photo-item-${idx}`}
              className="flex gap-2.5 rounded-lg border border-edge-subtle bg-surface-subtle/60 p-2.5"
            >
              <button
                type="button"
                aria-label={`Preview photo ${idx + 1}`}
                onClick={() => setViewerIndex(idx)}
                className="ds-focus-ring relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border border-edge-subtle bg-surface"
              >
                <OptimizedProductImage
                  source={photo.thumbnailSrc ?? photo.src}
                  alt={photo.alt}
                  size={76}
                  cacheKey={`${sku}-edit-${photo.id}`}
                />
                <span
                  aria-hidden="true"
                  className="absolute right-1 bottom-1 rounded bg-secondary/80 p-0.5 text-white"
                >
                  <Maximize2 size={11} />
                </span>
              </button>

              <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[12px] font-semibold text-fg-primary">
                    Photo {idx + 1}
                  </span>
                  {photo.isMain && <MainPhotoBadge />}
                  {photo.isNewSessionPhoto && (
                    <span className="rounded-full bg-info-soft px-1.5 py-0.5 text-[10px] font-semibold text-info-text">
                      New
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!photo.isMain && (
                      <button
                        type="button"
                        data-testid={`edit-photo-set-main-${idx}`}
                        onClick={() => handleSetMain(photo.id)}
                        className="ds-focus-ring inline-flex min-h-[44px] items-center gap-1 rounded border border-edge-default bg-surface px-2.5 text-[12px] font-semibold text-fg-brand hover:bg-brand-primary-soft/50"
                      >
                        <Star size={13} aria-hidden="true" />
                        <span>Main</span>
                      </button>
                    )}

                    <button
                      type="button"
                      aria-label={`Replace photo ${idx + 1}`}
                      data-testid={`edit-photo-replace-${idx}`}
                      onClick={() => {
                        replaceTargetIdRef.current = photo.id;
                        replaceInputRef.current?.click();
                      }}
                      className="ds-focus-ring inline-flex min-h-[44px] items-center gap-1 rounded border border-edge-default bg-surface px-2.5 text-[12px] font-medium text-fg-primary hover:bg-surface-subtle"
                    >
                      <RefreshCw size={13} aria-hidden="true" />
                      <span>Replace</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {idx > 0 && (
                      <button
                        type="button"
                        aria-label={`Move photo ${idx + 1} earlier`}
                        data-testid={`edit-photo-move-left-${idx}`}
                        onClick={() => handleMove(idx, -1)}
                        className="ds-focus-ring inline-flex h-11 w-11 items-center justify-center rounded border border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle"
                      >
                        <ArrowLeft size={15} aria-hidden="true" />
                      </button>
                    )}

                    {idx < photos.length - 1 && (
                      <button
                        type="button"
                        aria-label={`Move photo ${idx + 1} later`}
                        data-testid={`edit-photo-move-right-${idx}`}
                        onClick={() => handleMove(idx, 1)}
                        className="ds-focus-ring inline-flex h-11 w-11 items-center justify-center rounded border border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle"
                      >
                        <ArrowRight size={15} aria-hidden="true" />
                      </button>
                    )}

                    <button
                      type="button"
                      aria-label={`Remove photo ${idx + 1}`}
                      data-testid={`edit-photo-remove-${idx}`}
                      onClick={() => handleRemove(photo.id)}
                      className="ds-focus-ring ml-auto inline-flex h-11 w-11 items-center justify-center rounded border border-error-border bg-error-soft/70 text-error-text hover:bg-error-soft"
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ProductImageViewer
        open={viewerIndex !== null}
        productName={productName || "Product"}
        sku={sku}
        photos={photos}
        initialIndex={viewerIndex ?? 0}
        revokeBlobUrlsOnUnmount={false}
        onClose={() => setViewerIndex(null)}
      />
    </div>
  );
}
