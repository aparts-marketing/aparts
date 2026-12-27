import { RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";
import type { RefObject } from "react";
import { MAX_ZOOM, MIN_ZOOM } from "./photoViewer";

export interface ImageViewerToolbarProps {
  currentIndex: number;
  totalCount: number;
  scale: number;
  visible: boolean;
  showZoomControls?: boolean;
  closeButtonRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
}

/**
 * Minimal high-contrast top toolbar for the dark full-screen photo viewer.
 * - Top-left Close button (44×44px target)
 * - Top-right image position indicator (hidden for single-photo products)
 * - Subtle accessible zoom-in / zoom-out / reset controls on desktop & fine pointers
 */
export function ImageViewerToolbar({
  currentIndex,
  totalCount,
  scale,
  visible,
  showZoomControls = true,
  closeButtonRef,
  onClose,
  onZoomIn,
  onZoomOut,
  onResetZoom,
}: ImageViewerToolbarProps) {
  const isZoomed = scale > MIN_ZOOM + 0.01;
  const atMaxZoom = scale >= MAX_ZOOM - 0.01;

  return (
    <div
      data-testid="image-viewer-toolbar"
      aria-hidden={!visible}
      className={[
        "relative z-20 flex shrink-0 items-center justify-between gap-2 bg-[#0b0f14] px-3 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] transition-opacity duration-200 motion-reduce:transition-none sm:px-4",
        visible ? "opacity-100" : "pointer-events-none opacity-0",
      ].join(" ")}
    >
      {/* Top-left Close button (always reachable via keyboard focus) */}
      <button
        ref={closeButtonRef}
        type="button"
        data-testid="image-viewer-close"
        aria-label="Close photo viewer"
        onClick={onClose}
        className={[
          "ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition-colors duration-100 hover:bg-white/20 active:bg-white/30 motion-reduce:transition-none focus-visible:opacity-100",
          visible ? "pointer-events-auto" : "pointer-events-none",
        ].join(" ")}
      >
        <X size={22} strokeWidth={2.1} aria-hidden="true" />
      </button>

      <div className="flex items-center gap-2">
        {/* Minimal zoom button alternatives (desktop & accessibility) */}
        {showZoomControls && (
          <div
            className={[
              "hidden items-center gap-0.5 rounded-full bg-black/45 p-0.5 backdrop-blur-sm sm:flex",
              visible ? "pointer-events-auto" : "pointer-events-none",
            ].join(" ")}
          >
            <button
              type="button"
              data-testid="image-viewer-zoom-out"
              aria-label="Zoom out"
              disabled={!isZoomed}
              onClick={onZoomOut}
              className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-full text-white transition-colors duration-100 hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ZoomOut size={18} strokeWidth={1.9} aria-hidden="true" />
            </button>

            <button
              type="button"
              data-testid="image-viewer-zoom-reset"
              aria-label="Reset zoom"
              disabled={!isZoomed}
              onClick={onResetZoom}
              className="ds-focus-ring ds-numeric inline-flex h-touch min-w-touch items-center justify-center gap-1 rounded-full px-2 text-[12px] font-semibold text-white transition-colors duration-100 hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-55"
            >
              {isZoomed ? (
                <>
                  <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
                  <span>{scale.toFixed(1)}×</span>
                </>
              ) : (
                <span>1×</span>
              )}
            </button>

            <button
              type="button"
              data-testid="image-viewer-zoom-in"
              aria-label="Zoom in"
              disabled={atMaxZoom}
              onClick={onZoomIn}
              className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-full text-white transition-colors duration-100 hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ZoomIn size={18} strokeWidth={1.9} aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Top-right position indicator (hidden for single-photo products) */}
        {totalCount > 1 && (
          <div
            data-testid="image-viewer-counter"
            className="ds-numeric inline-flex min-h-[32px] items-center rounded-full bg-black/55 px-3 text-[13px] font-semibold text-white backdrop-blur-sm"
          >
            {currentIndex + 1} / {totalCount}
          </div>
        )}
      </div>
    </div>
  );
}
