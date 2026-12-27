import { Expand, MoreVertical } from "lucide-react";
import { CameraCaptureButton } from "./CameraCaptureButton";
import { GalleryPicker } from "./GalleryPicker";
import { MainPhotoBadge } from "./MainPhotoBadge";
import { formatFileSize } from "./photoLogic";
import type { ProductPhotoRecord } from "./photoTypes";
import { ProductPhotoThumbnail } from "./ProductPhotoThumbnail";

export interface ProductPhotoGalleryProps {
  photos: readonly ProductPhotoRecord[];
  activePreviewPhoto: ProductPhotoRecord | null;
  onSelectPreview: (photo: ProductPhotoRecord) => void;
  onOpenViewer: (
    photo: ProductPhotoRecord,
    triggerEl?: HTMLElement | null,
  ) => void;
  onOpenActions: (photo: ProductPhotoRecord, triggerEl: HTMLElement) => void;
  onCaptureCamera: (files: FileList) => void;
  onSelectGallery: (files: FileList) => void;
  onCameraError: (message: string) => void;
  onRetryPhoto: (photoId: string) => void;
  onRemovePhoto: (photo: ProductPhotoRecord) => void;
}

/**
 * Populated multiple-photo gallery inside the Add Product form.
 * Displays the active/main preview, photo count, compressed size summary,
 * horizontally scrollable 320px thumbnail strip, and compact Add More buttons.
 */
export function ProductPhotoGallery({
  photos,
  activePreviewPhoto,
  onSelectPreview,
  onOpenViewer,
  onOpenActions,
  onCaptureCamera,
  onSelectGallery,
  onCameraError,
  onRetryPhoto,
  onRemovePhoto,
}: ProductPhotoGalleryProps) {
  const readyCount = photos.filter((p) => p.status === "ready").length;
  const countText = readyCount === 1 ? "1 photo" : `${readyCount} photos`;

  return (
    <div data-testid="product-photo-gallery" className="flex flex-col gap-3">
      {/* Main / active preview stage */}
      {activePreviewPhoto && activePreviewPhoto.processedUrl && (
        <div className="overflow-hidden rounded-lg border border-edge-default bg-surface-subtle">
          <div className="relative">
            <button
              type="button"
              aria-label={`Open full-screen preview of ${activePreviewPhoto.originalName}`}
              data-testid="photo-main-preview-button"
              onClick={(e) => onOpenViewer(activePreviewPhoto, e.currentTarget)}
              className="ds-focus-ring flex aspect-[4/3] max-h-[260px] w-full items-center justify-center overflow-hidden p-2 sm:max-h-[300px]"
            >
              <img
                src={activePreviewPhoto.processedUrl}
                alt={activePreviewPhoto.originalName}
                decoding="async"
                data-testid="photo-main-preview-img"
                className="h-full w-full object-contain"
              />
            </button>

            {/* Top badges */}
            <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-1.5">
              {activePreviewPhoto.isMain && <MainPhotoBadge />}
            </div>

            {/* Expand icon cue (inside image frame, clear of meta bar) */}
            <div className="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-[#142338]/70 px-2 py-1 text-[11px] font-medium text-white">
              <Expand size={12} strokeWidth={2.2} aria-hidden="true" />
              <span>View</span>
            </div>

            {/* Quick options trigger on preview */}
            <button
              type="button"
              aria-label="Manage active photo"
              data-testid="photo-main-actions-trigger"
              onClick={(e) =>
                onOpenActions(activePreviewPhoto, e.currentTarget)
              }
              className="ds-focus-ring absolute top-1 right-1 inline-flex h-touch w-touch items-center justify-center rounded-full"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#142338]/75 text-white shadow-xs">
                <MoreVertical size={16} strokeWidth={2.2} aria-hidden="true" />
              </span>
            </button>
          </div>

          {/* Subtle size/dimension meta bar */}
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 border-t border-edge-subtle bg-surface px-3 py-1.5 text-[12px] text-fg-secondary">
            <span
              data-testid="photo-count-label"
              className="font-semibold text-fg-primary"
            >
              {countText}
            </span>
            <span
              data-testid="photo-main-meta"
              className="ds-numeric text-fg-muted"
            >
              {activePreviewPhoto.processedWidth}×
              {activePreviewPhoto.processedHeight} ·{" "}
              {formatFileSize(activePreviewPhoto.processedSize)}
              {activePreviewPhoto.compressionPercent > 0
                ? ` (${activePreviewPhoto.compressionPercent}% smaller)`
                : ""}
            </span>
          </div>
        </div>
      )}

      {/* Horizontal thumbnail strip */}
      <div
        role="list"
        aria-label="Selected product photographs"
        className="flex items-stretch gap-2.5 overflow-x-auto pb-1"
      >
        {photos.map((photo) => (
          <div key={photo.id} role="listitem" className="shrink-0">
            <ProductPhotoThumbnail
              photo={photo}
              isSelected={activePreviewPhoto?.id === photo.id}
              onSelect={() => onSelectPreview(photo)}
              onOpenActions={(el) => onOpenActions(photo, el)}
              onRetry={() => onRetryPhoto(photo.id)}
              onRemove={() => onRemovePhoto(photo)}
            />
          </div>
        ))}
      </div>

      {/* Add more actions */}
      <div className="grid grid-cols-2 gap-2.5">
        <CameraCaptureButton
          label="Add Photo"
          compact
          testId="photo-add-camera"
          onCapture={onCaptureCamera}
          onError={onCameraError}
        />
        <GalleryPicker
          label="Add from Gallery"
          compact
          testId="photo-add-gallery"
          onSelect={onSelectGallery}
        />
      </div>
    </div>
  );
}
