import { ChevronLeft, ChevronRight, Maximize2 } from "lucide-react";
import { useRef, useState, type PointerEvent } from "react";
import {
  getNextPhotoIndex,
  ProductImageViewer,
  SWIPE_NAV_THRESHOLD,
  type ProductPhotoItem,
} from "../../image-viewer";
import { OptimizedProductImage } from "../../inventory/OptimizedProductImage";

export interface ProductImageGalleryProps {
  productName: string;
  sku: string;
  photos: readonly ProductPhotoItem[];
}

/**
 * Mobile-first product photograph gallery.
 * - Large primary photo container with zero unintended cropping (object-contain)
 * - Touch/pointer swipe left & right on multi-photo products
 * - Image counter pill ("1 / 5") and horizontal thumbnail selector
 * - Reuses existing ProductImageViewer for fullscreen pinch-to-zoom preview
 * - Never displays prices, stock, or sensitive information inside viewer
 */
export function ProductImageGallery({
  productName,
  sku,
  photos,
}: ProductImageGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipedRef = useRef(false);

  const safeIndex =
    photos.length > 0
      ? Math.min(photos.length - 1, Math.max(0, activeIndex))
      : 0;
  const activePhoto = photos[safeIndex] ?? null;
  const hasMultiple = photos.length > 1;

  function go(delta: -1 | 1) {
    if (!hasMultiple) return;
    setActiveIndex((idx) => getNextPhotoIndex(idx, photos.length, delta));
  }

  function handlePointerDown(e: PointerEvent<HTMLButtonElement>) {
    if (!hasMultiple) return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
    swipedRef.current = false;
  }

  function handlePointerUp(e: PointerEvent<HTMLButtonElement>) {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || !hasMultiple) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (
      Math.abs(dx) >= SWIPE_NAV_THRESHOLD &&
      Math.abs(dx) > Math.abs(dy) * 1.25
    ) {
      swipedRef.current = true;
      go(dx < 0 ? 1 : -1);
    }
  }

  return (
    <section
      aria-label="Product photographs"
      data-testid="product-image-gallery"
      className="flex flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-3 shadow-xs sm:p-4"
    >
      {/* Primary Image Stage */}
      <div className="relative overflow-hidden rounded-lg border border-edge-subtle bg-surface-subtle">
        <button
          ref={triggerRef}
          type="button"
          data-testid="pd-primary-image-button"
          aria-label={
            activePhoto
              ? `Open fullscreen preview of ${productName} (${safeIndex + 1} of ${photos.length})`
              : `No photo available for ${productName}`
          }
          disabled={!activePhoto}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onClick={() => {
            if (swipedRef.current) {
              swipedRef.current = false;
              return;
            }
            if (activePhoto) setViewerOpen(true);
          }}
          className="ds-focus-ring group relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-surface-subtle p-2 sm:aspect-square lg:aspect-[4/3] touch-pan-y"
        >
          <OptimizedProductImage
            source={activePhoto ? activePhoto.src : null}
            alt={activePhoto?.alt ?? productName}
            fluid
            priority
            cacheKey={activePhoto ? `${sku}-${activePhoto.id}` : sku}
            className="h-full w-full"
          />

          {activePhoto && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-secondary/85 px-2.5 py-1 text-[11px] font-semibold text-fg-inverse shadow-xs"
            >
              <Maximize2 size={12} strokeWidth={2.2} />
              <span>Zoom</span>
            </span>
          )}
        </button>

        {/* Image Counter */}
        {photos.length > 0 && (
          <span
            data-testid="pd-image-counter"
            aria-live="polite"
            className="ds-numeric pointer-events-none absolute top-2.5 right-2.5 rounded-full bg-secondary/80 px-2.5 py-0.5 text-[11px] font-semibold text-fg-inverse"
          >
            {safeIndex + 1} / {photos.length}
          </span>
        )}

        {/* Desktop / Tap Prev-Next Arrows */}
        {hasMultiple && (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              data-testid="pd-gallery-prev"
              onClick={() => go(-1)}
              className="ds-focus-ring absolute top-1/2 left-2 inline-flex h-touch w-touch -translate-y-1/2 items-center justify-center rounded-full border border-edge-subtle bg-surface/90 text-fg-primary shadow-xs hover:bg-surface"
            >
              <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              data-testid="pd-gallery-next"
              onClick={() => go(1)}
              className="ds-focus-ring absolute top-1/2 right-2 inline-flex h-touch w-touch -translate-y-1/2 items-center justify-center rounded-full border border-edge-subtle bg-surface/90 text-fg-primary shadow-xs hover:bg-surface"
            >
              <ChevronRight size={20} strokeWidth={2} aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {/* Caption */}
      {activePhoto?.label && (
        <p className="text-center text-[12px] font-medium text-fg-secondary">
          {activePhoto.label}
        </p>
      )}

      {/* Horizontal Thumbnail Strip */}
      {hasMultiple && (
        <div
          role="tablist"
          aria-label="Product photo thumbnails"
          className="flex gap-2 overflow-x-auto pb-0.5"
        >
          {photos.map((photo, idx) => {
            const selected = idx === safeIndex;
            return (
              <button
                key={photo.id}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-label={`View photo ${idx + 1}: ${photo.label ?? photo.alt}`}
                data-testid={`pd-thumb-${idx}`}
                onClick={() => setActiveIndex(idx)}
                className={[
                  "ds-focus-ring flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 bg-surface-subtle p-0.5 transition-colors",
                  selected
                    ? "border-brand-primary"
                    : "border-edge-subtle hover:border-edge-default",
                ].join(" ")}
              >
                <OptimizedProductImage
                  source={photo.thumbnailSrc ?? photo.src}
                  alt={photo.alt}
                  size={48}
                  cacheKey={`${sku}-thumb-${photo.id}`}
                />
              </button>
            );
          })}
        </div>
      )}

      {/* Missing Photo Hint */}
      {!activePhoto && (
        <p
          data-testid="pd-missing-photo-fallback"
          className="text-center text-[12px] text-fg-muted"
        >
          No product photograph available.
        </p>
      )}

      {/* Reused Fullscreen Pinch-to-Zoom Viewer (never exposes financial data) */}
      <ProductImageViewer
        open={viewerOpen}
        productName={productName}
        sku={sku}
        photos={photos}
        initialIndex={safeIndex}
        returnFocusTo={triggerRef.current}
        revokeBlobUrlsOnUnmount={false}
        onClose={() => setViewerOpen(false)}
      />
    </section>
  );
}
