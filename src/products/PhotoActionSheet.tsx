import {
  Camera,
  Crop,
  Eye,
  ImagePlus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { PhotoSourceType, ProductPhotoRecord } from "./photoTypes";

export interface PhotoActionSheetProps {
  open: boolean;
  photo: ProductPhotoRecord | null;
  onClose: () => void;
  onViewPhoto: (photo: ProductPhotoRecord) => void;
  onSetMainPhoto: (photoId: string) => void;
  onReplaceFile: (
    photoId: string,
    file: File,
    sourceType: PhotoSourceType,
  ) => void;
  onRotate: (photoId: string, delta: 90 | -90) => void;
  onCropPhoto: (photo: ProductPhotoRecord) => void;
  onRemovePhoto: (photo: ProductPhotoRecord) => void;
}

const ACCEPTED_REPLACE_TYPES =
  "image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif";

/**
 * Mobile-friendly photo action bottom sheet (centered dialog on tablet/desktop).
 *
 * - Hides "Set as Main Photo" when the selected photo is already the main photo.
 * - Supports Android / Browser Back closing this sheet before leaving the form.
 * - Replace Photo lets the user pick Camera or Gallery while keeping the
 *   existing photo untouched until replacement succeeds.
 */
export function PhotoActionSheet({
  open,
  photo,
  onClose,
  onViewPhoto,
  onSetMainPhoto,
  onReplaceFile,
  onRotate,
  onCropPhoto,
  onRemovePhoto,
}: PhotoActionSheetProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const pushedHistoryRef = useRef(false);
  const closedByPopStateRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [showReplaceChoices, setShowReplaceChoices] = useState(false);

  useEffect(() => {
    if (open) setShowReplaceChoices(false);
  }, [open, photo?.id]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open]);

  // History-backed so Android / Browser Back closes this sheet first.
  useEffect(() => {
    if (!open) return;
    closedByPopStateRef.current = false;
    window.history.pushState(
      { ...(window.history.state ?? {}), __apartsPhotoActionSheet: true },
      "",
    );
    pushedHistoryRef.current = true;

    const handlePop = () => {
      if (!pushedHistoryRef.current) return;
      pushedHistoryRef.current = false;
      closedByPopStateRef.current = true;
      onCloseRef.current();
    };
    window.addEventListener("popstate", handlePop);
    return () => {
      window.removeEventListener("popstate", handlePop);
      if (pushedHistoryRef.current && !closedByPopStateRef.current) {
        pushedHistoryRef.current = false;
        window.history.back();
      }
    };
  }, [open]);

  if (!open || !photo || typeof document === "undefined") return null;

  const handleReplacePicked = (
    event: React.ChangeEvent<HTMLInputElement>,
    sourceType: PhotoSourceType,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    onReplaceFile(photo.id, file, sourceType);
    onClose();
  };

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-[55] flex items-end justify-center bg-[#142338]/40 md:items-center md:p-4"
    >
      {/* Hidden native inputs for Replace Photo */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="photo-replace-camera-input"
        className="sr-only"
        onChange={(e) => handleReplacePicked(e, "camera")}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept={ACCEPTED_REPLACE_TYPES}
        tabIndex={-1}
        aria-hidden="true"
        data-testid="photo-replace-gallery-input"
        className="sr-only"
        onChange={(e) => handleReplacePicked(e, "gallery")}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Photo actions"
        data-testid="photo-action-sheet"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-md md:rounded-2xl"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-bg-muted md:hidden"
        />

        <div className="flex min-h-[52px] shrink-0 items-center justify-between gap-2 border-b border-edge-subtle px-4 py-2">
          <div className="flex min-w-0 items-center gap-2.5">
            {photo.thumbnailUrl && (
              <img
                src={photo.thumbnailUrl}
                alt=""
                className="h-9 w-9 shrink-0 rounded border border-edge-subtle bg-surface-subtle object-contain"
              />
            )}
            <div className="min-w-0">
              <h2 className="truncate text-[15px] font-semibold leading-5 text-fg-primary">
                Photo Options
              </h2>
              <p className="truncate text-[12px] leading-4 text-fg-muted">
                {photo.isMain ? "Main Photo" : photo.originalName}
              </p>
            </div>
          </div>

          <button
            ref={closeRef}
            type="button"
            aria-label="Close photo actions"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted transition-colors duration-100 hover:bg-bg-subtle hover:text-fg-primary active:bg-bg-muted"
          >
            <X size={20} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto px-2 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:pb-3">
          <div className="flex flex-col gap-0.5">
            <button
              type="button"
              data-testid="photo-action-view"
              onClick={() => {
                const current = photo;
                onClose();
                // Allow sheet popstate cleanup before pushing viewer history entry.
                setTimeout(() => onViewPhoto(current), 20);
              }}
              className="ds-focus-ring flex min-h-touch w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] font-medium text-fg-primary transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle"
            >
              <Eye size={19} strokeWidth={1.9} className="text-fg-secondary" />
              <span>View Photo</span>
            </button>

            {!photo.isMain && (
              <button
                type="button"
                data-testid="photo-action-set-main"
                onClick={() => {
                  onSetMainPhoto(photo.id);
                  onClose();
                }}
                className="ds-focus-ring flex min-h-touch w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] font-medium text-fg-brand transition-colors duration-100 hover:bg-brand-primary-soft/60 active:bg-brand-primary-soft"
              >
                <Star size={19} strokeWidth={1.9} />
                <span>Set as Main Photo</span>
              </button>
            )}

            <button
              type="button"
              data-testid="photo-action-replace"
              aria-expanded={showReplaceChoices}
              onClick={() => setShowReplaceChoices((v) => !v)}
              className="ds-focus-ring flex min-h-touch w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] font-medium text-fg-primary transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle"
            >
              <RefreshCw
                size={19}
                strokeWidth={1.9}
                className="text-fg-secondary"
              />
              <span>Replace Photo</span>
            </button>

            {showReplaceChoices && (
              <div className="mx-3 mb-1.5 grid grid-cols-2 gap-2 rounded-lg border border-edge-subtle bg-surface-subtle p-2">
                <button
                  type="button"
                  data-testid="photo-replace-camera"
                  onClick={() => cameraInputRef.current?.click()}
                  className="ds-focus-ring inline-flex min-h-touch items-center justify-center gap-1.5 rounded-md border border-edge-default bg-surface px-2 text-[13px] font-semibold text-fg-primary hover:bg-bg-subtle"
                >
                  <Camera size={16} strokeWidth={1.9} aria-hidden="true" />
                  <span>Camera</span>
                </button>
                <button
                  type="button"
                  data-testid="photo-replace-gallery"
                  onClick={() => galleryInputRef.current?.click()}
                  className="ds-focus-ring inline-flex min-h-touch items-center justify-center gap-1.5 rounded-md border border-edge-default bg-surface px-2 text-[13px] font-semibold text-fg-primary hover:bg-bg-subtle"
                >
                  <ImagePlus size={16} strokeWidth={1.9} aria-hidden="true" />
                  <span>Gallery</span>
                </button>
              </div>
            )}

            <button
              type="button"
              data-testid="photo-action-rotate-left"
              onClick={() => {
                onRotate(photo.id, -90);
                onClose();
              }}
              className="ds-focus-ring flex min-h-touch w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] font-medium text-fg-primary transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle"
            >
              <RotateCcw
                size={19}
                strokeWidth={1.9}
                className="text-fg-secondary"
              />
              <span>Rotate Left</span>
            </button>

            <button
              type="button"
              data-testid="photo-action-rotate-right"
              onClick={() => {
                onRotate(photo.id, 90);
                onClose();
              }}
              className="ds-focus-ring flex min-h-touch w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] font-medium text-fg-primary transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle"
            >
              <RotateCw
                size={19}
                strokeWidth={1.9}
                className="text-fg-secondary"
              />
              <span>Rotate Right</span>
            </button>

            <button
              type="button"
              data-testid="photo-action-crop"
              onClick={() => {
                const current = photo;
                onClose();
                setTimeout(() => onCropPhoto(current), 20);
              }}
              className="ds-focus-ring flex min-h-touch w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] font-medium text-fg-primary transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle"
            >
              <Crop size={19} strokeWidth={1.9} className="text-fg-secondary" />
              <span>Crop Photo</span>
            </button>

            <div className="my-1 border-t border-edge-subtle" />

            <button
              type="button"
              data-testid="photo-action-remove"
              onClick={() => {
                const current = photo;
                onClose();
                setTimeout(() => onRemovePhoto(current), 20);
              }}
              className="ds-focus-ring flex min-h-touch w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] font-medium text-error-text transition-colors duration-100 hover:bg-error-soft active:bg-error-border/40"
            >
              <Trash2 size={19} strokeWidth={1.9} />
              <span>Remove Photo</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
