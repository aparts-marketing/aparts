import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ImageThumbnailStrip } from "./ImageThumbnailStrip";
import { ImageViewerToolbar } from "./ImageViewerToolbar";
import {
  getNextPhotoIndex,
  IDENTITY_TRANSFORM,
  isBlobObjectUrl,
  stepZoom,
  ZOOM_STEP,
  type ImageTransform,
  type ProductPhotoItem,
} from "./photoViewer";
import { ZoomableImage } from "./ZoomableImage";

export interface ProductImageViewerProps {
  open: boolean;
  productName: string;
  sku: string;
  photos: readonly ProductPhotoItem[];
  initialIndex?: number;
  onClose: () => void;
  /** Optional ref or callback returning the trigger element to restore focus on close. */
  returnFocusTo?: HTMLElement | null;
  /**
   * When false, the caller (e.g. useProductPhotos inside Add Product) owns
   * blob: object URL lifecycles and prevents premature revocation on close.
   */
  revokeBlobUrlsOnUnmount?: boolean;
}

/**
 * Reusable customer-safe full-screen product photo viewer (Phase 05.4).
 *
 * - Dark near-black 100dvh overlay with mobile safe areas
 * - Shows ONLY product photo, product name, and SKU (no prices, stock,
 *   supplier, profit, or edit/delete actions)
 * - Supports pinch-to-zoom, double-tap zoom, pan, swipe left/right,
 *   swipe-down dismiss, single-tap immersive mode, mouse wheel zoom,
 *   keyboard arrows, Escape, and accessible button alternatives
 * - Locks background scrolling and restores focus on close
 */
export function ProductImageViewer({
  open,
  productName,
  sku,
  photos,
  initialIndex = 0,
  onClose,
  returnFocusTo,
  revokeBlobUrlsOnUnmount = true,
}: ProductImageViewerProps) {
  const safeInitial =
    photos.length > 0
      ? Math.min(photos.length - 1, Math.max(0, initialIndex))
      : 0;

  const [activeIndex, setActiveIndex] = useState(safeInitial);
  const [transform, setTransform] =
    useState<ImageTransform>(IDENTITY_TRANSFORM);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [activeHasError, setActiveHasError] = useState(false);

  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const prevFocusedRef = useRef<HTMLElement | null>(null);

  // Reset state cleanly whenever the viewer opens on a product/photo.
  useEffect(() => {
    if (!open) return;
    setActiveIndex(safeInitial);
    setTransform(IDENTITY_TRANSFORM);
    setChromeVisible(true);
    setActiveHasError(false);
  }, [open, safeInitial, sku]);

  // Reset zoom whenever switching photographs.
  useEffect(() => {
    setTransform(IDENTITY_TRANSFORM);
  }, [activeIndex]);

  // Release temporary blob: object URLs when owned by the viewer.
  useEffect(() => {
    if (!revokeBlobUrlsOnUnmount) return;
    const activePhotos = photos;
    return () => {
      for (const item of activePhotos) {
        if (isBlobObjectUrl(item.src)) {
          URL.revokeObjectURL(item.src);
        }
        if (item.thumbnailSrc && isBlobObjectUrl(item.thumbnailSrc)) {
          URL.revokeObjectURL(item.thumbnailSrc);
        }
      }
    };
  }, [photos, revokeBlobUrlsOnUnmount]);

  // Lock background scroll & manage focus entry/restoration.
  useEffect(() => {
    if (!open) return;

    prevFocusedRef.current =
      returnFocusTo ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = prevOverflow;
      const target = prevFocusedRef.current;
      prevFocusedRef.current = null;
      if (target && target.isConnected) {
        requestAnimationFrame(() => target.focus());
      }
    };
  }, [open, returnFocusTo]);

  const handleNavigate = useCallback(
    (delta: -1 | 1) => {
      setActiveIndex((idx) => getNextPhotoIndex(idx, photos.length, delta));
    },
    [photos.length],
  );

  const handleSelectIndex = useCallback(
    (index: number) => {
      if (index < 0 || index >= photos.length) return;
      setActiveIndex(index);
    },
    [photos.length],
  );

  const handleZoomIn = useCallback(() => {
    setTransform((prev) => ({
      ...prev,
      scale: stepZoom(prev.scale, ZOOM_STEP),
    }));
  }, []);

  const handleZoomOut = useCallback(() => {
    setTransform((prev) => {
      const nextScale = stepZoom(prev.scale, -ZOOM_STEP);
      return nextScale <= 1.001
        ? IDENTITY_TRANSFORM
        : { ...prev, scale: nextScale };
    });
  }, []);

  const handleResetZoom = useCallback(() => {
    setTransform(IDENTITY_TRANSFORM);
  }, []);

  const handleToggleChrome = useCallback(() => {
    setChromeVisible((v) => !v);
  }, []);

  // Desktop keyboard controls (Escape, Left/Right arrows, +/-, 0).
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowRight" && photos.length > 1) {
        e.preventDefault();
        handleNavigate(1);
      } else if (e.key === "ArrowLeft" && photos.length > 1) {
        e.preventDefault();
        handleNavigate(-1);
      } else if ((e.key === "+" || e.key === "=") && !activeHasError) {
        e.preventDefault();
        handleZoomIn();
      } else if (e.key === "-" && !activeHasError) {
        e.preventDefault();
        handleZoomOut();
      } else if (e.key === "0") {
        e.preventDefault();
        handleResetZoom();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    open,
    onClose,
    photos.length,
    handleNavigate,
    handleZoomIn,
    handleZoomOut,
    handleResetZoom,
    activeHasError,
  ]);

  if (!open || photos.length === 0) return null;

  const activePhoto = photos[activeIndex] ?? photos[0];
  const hasMultiple = photos.length > 1;
  const canPrev = activeIndex > 0;
  const canNext = activeIndex < photos.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Photo preview for ${productName}`}
      data-testid="product-image-viewer"
      data-chrome-visible={chromeVisible ? "true" : "false"}
      className="fixed inset-0 z-[70] flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#0b0f14] text-white"
    >
      {/* Top toolbar */}
      <ImageViewerToolbar
        currentIndex={activeIndex}
        totalCount={photos.length}
        scale={transform.scale}
        visible={chromeVisible}
        showZoomControls={!activeHasError}
        closeButtonRef={closeButtonRef}
        onClose={onClose}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onResetZoom={handleResetZoom}
      />

      {/* Previous / Next accessible side buttons on tablet/desktop (mobile uses swipe + thumbnail strip) */}
      {hasMultiple && (
        <>
          <button
            type="button"
            data-testid="image-viewer-prev"
            aria-label="Previous photo"
            disabled={!canPrev}
            onClick={() => handleNavigate(-1)}
            className={[
              "ds-focus-ring absolute left-3 top-1/2 z-20 hidden h-touch w-touch -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-sm transition-opacity duration-200 hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-25 motion-reduce:transition-none sm:inline-flex",
              chromeVisible
                ? "pointer-events-auto opacity-100"
                : "pointer-events-none opacity-0",
            ].join(" ")}
          >
            <ChevronLeft size={24} strokeWidth={2} aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="image-viewer-next"
            aria-label="Next photo"
            disabled={!canNext}
            onClick={() => handleNavigate(1)}
            className={[
              "ds-focus-ring absolute right-3 top-1/2 z-20 hidden h-touch w-touch -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-sm transition-opacity duration-200 hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-25 motion-reduce:transition-none sm:inline-flex",
              chromeVisible
                ? "pointer-events-auto opacity-100"
                : "pointer-events-none opacity-0",
            ].join(" ")}
          >
            <ChevronRight size={24} strokeWidth={2} aria-hidden="true" />
          </button>
        </>
      )}

      {/* Main photograph stage */}
      <ZoomableImage
        photo={activePhoto}
        transform={transform}
        photoCount={photos.length}
        onChangeTransform={setTransform}
        onToggleChrome={handleToggleChrome}
        onNavigate={handleNavigate}
        onDismiss={onClose}
        onErrorStateChange={setActiveHasError}
      />

      {/* Bottom customer-safe info (name + SKU only) and thumbnail strip */}
      <div
        data-testid="image-viewer-footer"
        aria-hidden={!chromeVisible}
        className={[
          "relative z-20 flex shrink-0 flex-col items-center gap-2 bg-[#0b0f14] px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2.5 transition-opacity duration-200 motion-reduce:transition-none",
          chromeVisible
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0",
        ].join(" ")}
      >
        <div className="flex w-full max-w-2xl flex-col items-center gap-0.5 text-center">
          <h2
            data-testid="image-viewer-product-name"
            className="line-clamp-2 text-[15px] font-semibold leading-5 text-white sm:text-[17px] sm:leading-[22px]"
          >
            {productName}
          </h2>
          <p
            data-testid="image-viewer-sku"
            className="ds-numeric text-[12px] font-medium leading-4 text-neutral-300 sm:text-[13px]"
          >
            {sku}
          </p>
        </div>

        <ImageThumbnailStrip
          photos={photos}
          activeIndex={activeIndex}
          onSelect={handleSelectIndex}
        />
      </div>
    </div>
  );
}
