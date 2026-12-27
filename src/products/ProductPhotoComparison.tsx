import { X, ZoomIn } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { ProductThumbnail } from "../home";
import type { ProductDuplicateCandidate } from "./DuplicateProductDetector";
import type { ProductPhotoRecord } from "./photoTypes";

export interface ProductPhotoComparisonProps<
  T extends ProductDuplicateCandidate = ProductDuplicateCandidate,
> {
  open: boolean;
  newPhoto: ProductPhotoRecord | null;
  newProductName: string;
  existingProduct: T | null;
  onZoomNewPhoto: () => void;
  onZoomExistingPhoto: () => void;
  onClose: () => void;
}

/**
 * Read-only side-by-side (desktop/tablet) or stacked (mobile) photo comparison
 * overlay helping the shop owner decide manually whether a new product matches
 * an existing similar product.
 *
 * - Never shows purchase costs or confidential financial information.
 * - No AI image recognition.
 * - Preserves aspect ratios and supports zooming either photo via ProductImageViewer.
 * - History-backed so Android / Browser Back closes comparison first.
 */
export function ProductPhotoComparison<
  T extends ProductDuplicateCandidate = ProductDuplicateCandidate,
>({
  open,
  newPhoto,
  newProductName,
  existingProduct,
  onZoomNewPhoto,
  onZoomExistingPhoto,
  onClose,
}: ProductPhotoComparisonProps<T>) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const pushedHistoryRef = useRef(false);
  const closedByPopStateRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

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

  useEffect(() => {
    if (!open) return;
    closedByPopStateRef.current = false;
    window.history.pushState(
      { ...(window.history.state ?? {}), __apartsComparePhotos: true },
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

  if (
    !open ||
    !existingProduct ||
    !newPhoto?.processedUrl ||
    typeof document === "undefined"
  ) {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Compare product photos"
      data-testid="photo-comparison-dialog"
      className="fixed inset-0 z-[65] flex h-[100dvh] w-screen flex-col bg-canvas"
    >
      <header className="flex min-h-[56px] shrink-0 items-center justify-between gap-2 border-b border-edge-subtle bg-surface px-4 pt-[env(safe-area-inset-top)]">
        <div className="min-w-0">
          <h2 className="truncate text-[16px] font-semibold leading-5 text-fg-primary">
            Compare Photos
          </h2>
          <p className="truncate text-[12px] leading-4 text-fg-muted">
            Tap either photo to zoom and inspect details.
          </p>
        </div>

        <button
          ref={closeRef}
          type="button"
          aria-label="Close photo comparison"
          data-testid="compare-photos-close"
          onClick={onClose}
          className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-primary hover:bg-bg-subtle"
        >
          <X size={21} strokeWidth={2} aria-hidden="true" />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto grid w-full max-w-4xl grid-cols-1 gap-4 sm:grid-cols-2">
          {/* New Product photo */}
          <div className="flex flex-col overflow-hidden rounded-xl border border-brand-primary-border bg-surface shadow-xs">
            <div className="border-b border-edge-subtle bg-brand-primary-soft/50 px-3 py-2">
              <p className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-brand">
                New Product
              </p>
              <p className="truncate text-[14px] font-semibold text-fg-primary">
                {newProductName.trim() || "Untitled product"}
              </p>
            </div>

            <button
              type="button"
              data-testid="compare-zoom-new"
              aria-label="Zoom new product photo"
              onClick={onZoomNewPhoto}
              className="ds-focus-ring relative flex aspect-square max-h-[340px] w-full items-center justify-center bg-surface-subtle p-3"
            >
              <img
                src={newPhoto.processedUrl}
                alt={newProductName.trim() || "New product photo"}
                className="h-full w-full object-contain"
              />
              <span
                aria-hidden="true"
                className="absolute right-2.5 bottom-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-surface/90 text-fg-secondary shadow-sm ring-1 ring-edge-subtle"
              >
                <ZoomIn size={16} strokeWidth={2} />
              </span>
            </button>
          </div>

          {/* Existing Product photo */}
          <div className="flex flex-col overflow-hidden rounded-xl border border-edge-default bg-surface shadow-xs">
            <div className="border-b border-edge-subtle bg-surface-subtle px-3 py-2">
              <p className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-secondary">
                Existing Product
              </p>
              <p className="truncate text-[14px] font-semibold text-fg-primary">
                {existingProduct.name}
              </p>
              <p className="ds-numeric font-mono text-[12px] font-medium text-fg-muted">
                {existingProduct.sku}
              </p>
            </div>

            <button
              type="button"
              data-testid="compare-zoom-existing"
              aria-label={`Zoom existing photo of ${existingProduct.name}`}
              onClick={onZoomExistingPhoto}
              className="ds-focus-ring relative flex aspect-square max-h-[340px] w-full items-center justify-center bg-surface-subtle p-3"
            >
              <ProductThumbnail
                photo={existingProduct.photo ?? null}
                alt={existingProduct.name}
                fluid
                priority
                className="h-full max-h-[310px] w-full border-0 bg-transparent"
              />
              <span
                aria-hidden="true"
                className="absolute right-2.5 bottom-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-surface/90 text-fg-secondary shadow-sm ring-1 ring-edge-subtle"
              >
                <ZoomIn size={16} strokeWidth={2} />
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
