import { AlertCircle, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ProductImageViewer,
  useProductImageViewer,
  type ProductPhotoItem,
} from "../image-viewer";
import { CameraCaptureButton } from "./CameraCaptureButton";
import { GalleryPicker } from "./GalleryPicker";
import { PhotoActionSheet } from "./PhotoActionSheet";
import { PhotoCropEditor } from "./PhotoCropEditor";
import { PhotoProcessingIndicator } from "./PhotoProcessingIndicator";
import { PHOTO_ERROR_MESSAGES } from "./photoLogic";
import type { ProductPhotoRecord } from "./photoTypes";
import { ProductPhotoGallery } from "./ProductPhotoGallery";
import { RemoveLastPhotoDialog } from "./RemoveLastPhotoDialog";
import type { UseProductPhotosResult } from "./useProductPhotos";

export interface ProductPhotoSectionProps {
  photoManager: UseProductPhotosResult;
  /** Current product name used as viewer title (never modifies product name). */
  productName: string;
  /** Display SKU or temporary label for the viewer footer. */
  skuLabel?: string;
  /** Inline validation error shown when submitting without a valid processed photo. */
  validationError?: string | null;
}

/**
 * Complete Add Product photo section (Phase 07.2 & 07.5).
 *
 * - Empty state: two equal-width Take Photo / Gallery buttons + required hint.
 * - Populated state: main preview, horizontal 320px thumbnail strip, count,
 *   add more buttons, sequential processing status, and full management sheet.
 * - Reuses existing full-screen ProductImageViewer (with revokeBlobUrlsOnUnmount={false}
 *   so useProductPhotos keeps ownership of its blob URLs).
 */
export function ProductPhotoSection({
  photoManager,
  productName,
  skuLabel = "New Product",
  validationError = null,
}: ProductPhotoSectionProps) {
  const {
    photos,
    mainPhoto,
    readyPhotos,
    isProcessing,
    batchProgress,
    notice,
    addFiles,
    replacePhoto,
    retryPhoto,
    removePhoto,
    setMainPhoto,
    rotatePhoto,
    cropPhoto,
    dismissNotice,
  } = photoManager;

  const [selectedPreviewId, setSelectedPreviewId] = useState<string | null>(
    null,
  );
  const [actionPhotoId, setActionPhotoId] = useState<string | null>(null);
  const [cropPhotoId, setCropPhotoId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const actionTriggerRef = useRef<HTMLElement | null>(null);

  const viewer = useProductImageViewer();

  // Keep active preview pinned to a valid ready photo (falls back to mainPhoto).
  const activePreviewPhoto = useMemo<ProductPhotoRecord | null>(() => {
    if (selectedPreviewId) {
      const match = readyPhotos.find((p) => p.id === selectedPreviewId);
      if (match) return match;
    }
    return mainPhoto;
  }, [mainPhoto, readyPhotos, selectedPreviewId]);

  useEffect(() => {
    if (
      selectedPreviewId &&
      !readyPhotos.some((p) => p.id === selectedPreviewId)
    ) {
      setSelectedPreviewId(null);
    }
  }, [readyPhotos, selectedPreviewId]);

  const actionPhoto = useMemo(
    () => photos.find((p) => p.id === actionPhotoId) ?? null,
    [actionPhotoId, photos],
  );
  const croppingPhoto = useMemo(
    () => photos.find((p) => p.id === cropPhotoId) ?? null,
    [cropPhotoId, photos],
  );

  // Convert ready local Blob URLs for the reused Phase 05.4 ProductImageViewer.
  const viewerItems = useMemo<ProductPhotoItem[]>(
    () =>
      readyPhotos
        .filter((p) => p.processedUrl)
        .map((p, idx) => ({
          id: p.id,
          src: p.processedUrl!,
          thumbnailSrc: p.thumbnailUrl ?? undefined,
          alt: `${productName.trim() || "Product"} — photo ${idx + 1}`,
          label: p.isMain ? "Main Photo" : `Photo ${idx + 1}`,
        })),
    [productName, readyPhotos],
  );

  const handleOpenViewer = useCallback(
    (photo: ProductPhotoRecord, triggerEl?: HTMLElement | null) => {
      const idx = Math.max(
        0,
        readyPhotos.findIndex((p) => p.id === photo.id),
      );
      viewer.openViewer("draft-preview", idx, triggerEl);
    },
    [readyPhotos, viewer],
  );

  const handleRequestRemove = useCallback(
    (photo: ProductPhotoRecord) => {
      const isLastValidPhoto =
        photo.status === "ready" && readyPhotos.length <= 1;
      if (isLastValidPhoto) {
        setConfirmRemoveId(photo.id);
        return;
      }
      removePhoto(photo.id);
    },
    [readyPhotos.length, removePhoto],
  );

  const handleCameraError = useCallback((message: string) => {
    setLocalError(message);
  }, []);

  const handleCaptureCamera = useCallback(
    (files: FileList) => {
      setLocalError(null);
      addFiles(files, "camera");
    },
    [addFiles],
  );

  const handleSelectGallery = useCallback(
    (files: FileList) => {
      setLocalError(null);
      addFiles(files, "gallery");
    },
    [addFiles],
  );

  const displayedNotice = localError
    ? { tone: "error" as const, message: localError }
    : notice;

  return (
    <section
      aria-labelledby="product-photos-heading"
      data-testid="product-photos-section"
      className="flex flex-col gap-3 pb-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="product-photos-heading"
          className="text-[14px] font-semibold leading-5 text-fg-primary"
        >
          Product Photos{" "}
          <span className="text-error-solid" aria-hidden="true">
            *
          </span>
        </h2>

        {readyPhotos.length > 0 && (
          <span className="text-[12px] font-medium leading-4 text-fg-muted">
            {readyPhotos.length} {readyPhotos.length === 1 ? "photo" : "photos"}
          </span>
        )}
      </div>

      {/* Empty state: compact two equal-width actions */}
      {photos.length === 0 ? (
        <div
          data-testid="product-photos-empty"
          className={[
            "flex flex-col gap-2.5 rounded-lg border border-dashed bg-surface-subtle p-3.5",
            validationError ? "border-error-solid" : "border-edge-default",
          ].join(" ")}
        >
          <div className="grid grid-cols-2 gap-2.5">
            <CameraCaptureButton
              label="Take Photo"
              testId="photo-take-button"
              onCapture={handleCaptureCamera}
              onError={handleCameraError}
            />
            <GalleryPicker
              label="Gallery"
              testId="photo-gallery-button"
              onSelect={handleSelectGallery}
            />
          </div>

          {validationError ? (
            <p
              role="alert"
              data-testid="photo-validation-error"
              className="flex items-center justify-center gap-1 text-center text-[12px] font-medium leading-[17px] text-error-text"
            >
              <AlertCircle
                size={14}
                strokeWidth={2}
                aria-hidden="true"
                className="shrink-0"
              />
              <span>{validationError}</span>
            </p>
          ) : (
            <p
              data-testid="photo-required-hint"
              className="text-center text-[12px] leading-[17px] text-fg-secondary"
            >
              {PHOTO_ERROR_MESSAGES.required.replace(
                "At least one product photo is required.",
                "At least one photo is required.",
              )}
            </p>
          )}
        </div>
      ) : (
        <ProductPhotoGallery
          photos={photos}
          activePreviewPhoto={activePreviewPhoto}
          onSelectPreview={(photo) => setSelectedPreviewId(photo.id)}
          onOpenViewer={handleOpenViewer}
          onOpenActions={(photo, el) => {
            actionTriggerRef.current = el;
            setActionPhotoId(photo.id);
          }}
          onCaptureCamera={handleCaptureCamera}
          onSelectGallery={handleSelectGallery}
          onCameraError={handleCameraError}
          onRetryPhoto={retryPhoto}
          onRemovePhoto={handleRequestRemove}
        />
      )}

      {/* Honest processing status indicator */}
      <PhotoProcessingIndicator
        visible={isProcessing}
        batchProgress={batchProgress}
      />

      {/* User-friendly error / duplicate banner */}
      {displayedNotice && (
        <div
          role="alert"
          data-testid="photo-notice"
          data-tone={displayedNotice.tone}
          className={[
            "flex items-start justify-between gap-2 rounded-md border px-3 py-2 text-[13px] leading-[18px]",
            displayedNotice.tone === "warning"
              ? "border-warning-border bg-warning-soft text-warning-text"
              : "border-error-border bg-error-soft text-error-text",
          ].join(" ")}
        >
          <div className="flex min-w-0 items-start gap-2">
            <AlertCircle
              size={16}
              strokeWidth={2}
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            />
            <span className="min-w-0 break-words">
              {displayedNotice.message}
            </span>
          </div>
          <button
            type="button"
            aria-label="Dismiss photo message"
            onClick={() => {
              setLocalError(null);
              dismissNotice();
            }}
            className="ds-focus-ring inline-flex h-6 w-6 shrink-0 items-center justify-center rounded hover:bg-black/5"
          >
            <X size={14} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Photo management bottom sheet */}
      <PhotoActionSheet
        open={Boolean(actionPhoto)}
        photo={actionPhoto}
        onClose={() => setActionPhotoId(null)}
        onViewPhoto={(photo) =>
          handleOpenViewer(photo, actionTriggerRef.current)
        }
        onSetMainPhoto={(id) => {
          setMainPhoto(id);
          setSelectedPreviewId(id);
        }}
        onReplaceFile={(id, file, sourceType) => {
          void replacePhoto(id, file, sourceType);
        }}
        onRotate={(id, delta) => {
          void rotatePhoto(id, delta);
        }}
        onCropPhoto={(photo) => setCropPhotoId(photo.id)}
        onRemovePhoto={handleRequestRemove}
      />

      {/* Optional local crop editor */}
      <PhotoCropEditor
        open={Boolean(croppingPhoto)}
        photo={croppingPhoto}
        onCancel={() => setCropPhotoId(null)}
        onApply={async (id, rect) => {
          await cropPhoto(id, rect);
        }}
      />

      {/* Confirmation when removing the final remaining photo */}
      <RemoveLastPhotoDialog
        open={Boolean(confirmRemoveId)}
        onCancel={() => setConfirmRemoveId(null)}
        onConfirmRemove={() => {
          if (confirmRemoveId) {
            removePhoto(confirmRemoveId);
          }
          setConfirmRemoveId(null);
        }}
      />

      {/* Reused Phase 05.4 full-screen photo viewer (does NOT revoke our owned URLs) */}
      <ProductImageViewer
        open={Boolean(viewer.openSku) && viewerItems.length > 0}
        productName={productName.trim() || "Product Photos"}
        sku={skuLabel}
        photos={viewerItems}
        initialIndex={viewer.initialIndex}
        onClose={viewer.closeViewer}
        returnFocusTo={viewer.triggerElRef.current}
        revokeBlobUrlsOnUnmount={false}
      />
    </section>
  );
}
