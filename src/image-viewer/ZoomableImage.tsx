import { ImageOff, RefreshCw } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ImageLoadingState } from "./ImageLoadingState";
import {
  clampPan,
  clampZoom,
  classifySwipeGesture,
  DOUBLE_TAP_ZOOM,
  IDENTITY_TRANSFORM,
  MIN_ZOOM,
  zoomAroundPoint,
  type ImageTransform,
  type ProductPhotoItem,
} from "./photoViewer";

export interface ZoomableImageProps {
  photo: ProductPhotoItem;
  transform: ImageTransform;
  photoCount: number;
  onChangeTransform: (next: ImageTransform) => void;
  onToggleChrome: () => void;
  onNavigate: (delta: -1 | 1) => void;
  onDismiss: () => void;
  onErrorStateChange?: (hasError: boolean) => void;
}

interface ActivePointer {
  x: number;
  y: number;
}

const DOUBLE_TAP_WINDOW_MS = 260;
const DOUBLE_TAP_DISTANCE_PX = 28;
const TAP_MAX_MOVE_PX = 10;

function getDistance(a: ActivePointer, b: ActivePointer): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function getMidpoint(a: ActivePointer, b: ActivePointer): ActivePointer {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * Interactive dark-canvas photograph stage supporting:
 * - Pinch-to-zoom (1x–5x) toward gesture midpoint
 * - Double-tap zoom (1x ↔ 2.5x) toward tap position
 * - Single-tap immersive controls toggle (debounced against double-tap)
 * - One-finger & mouse click-drag panning when zoomed (> 1x)
 * - Horizontal swipe navigation & vertical swipe-down dismiss when at 1x
 * - Mouse wheel zoom toward pointer cursor on desktop
 * - Thumbnail preview while high-res loads + neutral error state with Retry
 */
export function ZoomableImage({
  photo,
  transform,
  photoCount,
  onChangeTransform,
  onToggleChrome,
  onNavigate,
  onDismiss,
  onErrorStateChange,
}: ZoomableImageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const pointersRef = useRef<Map<number, ActivePointer>>(new Map());
  const pinchStartRef = useRef<{
    distance: number;
    transform: ImageTransform;
  } | null>(null);
  const dragStartRef = useRef<{
    x: number;
    y: number;
    transform: ImageTransform;
    moved: boolean;
  } | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(
    null,
  );
  const singleTapTimerRef = useRef<number | null>(null);

  const [retryKey, setRetryKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [swipeOffset, setSwipeOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [isDragging, setIsDragging] = useState(false);

  const isSprite =
    typeof photo.src === "number" && photo.src >= 0 && photo.src <= 15;
  const isEmptyString =
    typeof photo.src === "string" && photo.src.trim().length === 0;
  const currentKey = `${photo.id}:${retryKey}`;
  const hasError = isEmptyString || failedKey === currentKey;
  const isLoading = !isSprite && !hasError && loadedKey !== currentKey;

  useEffect(() => {
    onErrorStateChange?.(hasError);
  }, [hasError, onErrorStateChange]);

  useEffect(() => {
    setSwipeOffset({ x: 0, y: 0 });
    setIsDragging(false);
    pointersRef.current.clear();
    pinchStartRef.current = null;
    dragStartRef.current = null;
  }, [photo.id]);

  useEffect(() => {
    return () => {
      if (singleTapTimerRef.current !== null) {
        window.clearTimeout(singleTapTimerRef.current);
      }
    };
  }, []);

  function getViewport() {
    const rect = stageRef.current?.getBoundingClientRect();
    return {
      rect,
      width: rect?.width ?? window.innerWidth,
      height: rect?.height ?? window.innerHeight,
      centerX: rect ? rect.left + rect.width / 2 : window.innerWidth / 2,
      centerY: rect ? rect.top + rect.height / 2 : window.innerHeight / 2,
    };
  }

  function handleRetry() {
    setFailedKey(null);
    setLoadedKey(null);
    setRetryKey((k) => k + 1);
  }

  function handlePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (hasError) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      if (singleTapTimerRef.current !== null) {
        window.clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      const [a, b] = Array.from(pointersRef.current.values());
      pinchStartRef.current = {
        distance: Math.max(1, getDistance(a, b)),
        transform,
      };
      dragStartRef.current = null;
      setSwipeOffset({ x: 0, y: 0 });
      setIsDragging(true);
      return;
    }

    if (pointersRef.current.size === 1) {
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        transform,
        moved: false,
      };
      setIsDragging(true);
    }
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const vp = getViewport();

    // Two-finger pinch-to-zoom toward midpoint
    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const [a, b] = Array.from(pointersRef.current.values());
      const dist = Math.max(1, getDistance(a, b));
      const mid = getMidpoint(a, b);
      const nextScale = clampZoom(
        pinchStartRef.current.transform.scale *
          (dist / pinchStartRef.current.distance),
      );
      onChangeTransform(
        zoomAroundPoint(
          pinchStartRef.current.transform,
          nextScale,
          mid,
          { x: vp.centerX, y: vp.centerY },
          { width: vp.width, height: vp.height },
        ),
      );
      return;
    }

    // Single pointer drag: pan if zoomed, otherwise subtle swipe feedback
    const start = dragStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    if (Math.hypot(dx, dy) > TAP_MAX_MOVE_PX) {
      start.moved = true;
    }

    if (start.transform.scale > MIN_ZOOM + 0.02) {
      const nextOffset = clampPan(
        { x: start.transform.x + dx, y: start.transform.y + dy },
        start.transform.scale,
        { width: vp.width, height: vp.height },
      );
      onChangeTransform({
        scale: start.transform.scale,
        x: nextOffset.x,
        y: nextOffset.y,
      });
    } else if (start.moved) {
      // Visual preview for horizontal swipe (multi-photo only) or pull-down dismiss
      const allowX = photoCount > 1 && Math.abs(dx) > Math.abs(dy);
      const allowY = dy > 0 && dy >= Math.abs(dx);
      setSwipeOffset({
        x: allowX ? dx * 0.45 : 0,
        y: allowY ? dy * 0.65 : 0,
      });
    }
  }

  function handlePointerUpOrCancel(e: ReactPointerEvent<HTMLDivElement>) {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.delete(e.pointerId);

    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }

    if (pointersRef.current.size > 0) return;

    const start = dragStartRef.current;
    dragStartRef.current = null;
    setIsDragging(false);

    if (!start) {
      setSwipeOffset({ x: 0, y: 0 });
      return;
    }

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    if (start.moved) {
      const action = classifySwipeGesture(
        dx,
        dy,
        start.transform.scale,
        photoCount,
      );
      setSwipeOffset({ x: 0, y: 0 });
      if (action === "next") {
        onNavigate(1);
      } else if (action === "prev") {
        onNavigate(-1);
      } else if (action === "dismiss") {
        onDismiss();
      }
      return;
    }

    setSwipeOffset({ x: 0, y: 0 });

    // Only treat genuine taps on the pointerup event (not pointercancel)
    if (e.type !== "pointerup") return;

    const now = Date.now();
    const lastTap = lastTapRef.current;
    const isDoubleTap =
      lastTap !== null &&
      now - lastTap.time <= DOUBLE_TAP_WINDOW_MS &&
      Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) <=
        DOUBLE_TAP_DISTANCE_PX;

    if (isDoubleTap) {
      lastTapRef.current = null;
      if (singleTapTimerRef.current !== null) {
        window.clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      const vp = getViewport();
      if (transform.scale > MIN_ZOOM + 0.05) {
        onChangeTransform(IDENTITY_TRANSFORM);
      } else {
        onChangeTransform(
          zoomAroundPoint(
            transform,
            DOUBLE_TAP_ZOOM,
            { x: e.clientX, y: e.clientY },
            { x: vp.centerX, y: vp.centerY },
            { width: vp.width, height: vp.height },
          ),
        );
      }
      return;
    }

    lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
    if (singleTapTimerRef.current !== null) {
      window.clearTimeout(singleTapTimerRef.current);
    }
    singleTapTimerRef.current = window.setTimeout(() => {
      singleTapTimerRef.current = null;
      onToggleChrome();
    }, DOUBLE_TAP_WINDOW_MS);
  }

  const wheelStateRef = useRef({ transform, hasError, onChangeTransform });
  wheelStateRef.current = { transform, hasError, onChangeTransform };

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const handleNativeWheel = (e: WheelEvent) => {
      const state = wheelStateRef.current;
      if (state.hasError) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      const targetScale = clampZoom(state.transform.scale * factor);
      state.onChangeTransform(
        zoomAroundPoint(
          state.transform,
          targetScale,
          { x: e.clientX, y: e.clientY },
          { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
          { width: rect.width, height: rect.height },
        ),
      );
    };

    el.addEventListener("wheel", handleNativeWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleNativeWheel);
  }, []);

  const dismissFade =
    swipeOffset.y > 0 ? Math.max(0.55, 1 - swipeOffset.y / 320) : 1;
  const imgSrc =
    typeof photo.src === "string"
      ? retryKey > 0
        ? `${photo.src}${photo.src.includes("?") ? "&" : "?"}retry=${retryKey}`
        : photo.src
      : "";

  const thumbFallback =
    typeof photo.thumbnailSrc === "number" &&
    photo.thumbnailSrc >= 0 &&
    photo.thumbnailSrc <= 15
      ? photo.thumbnailSrc
      : null;

  return (
    <div
      ref={stageRef}
      data-testid="image-viewer-stage"
      data-scale={transform.scale.toFixed(2)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      style={{ touchAction: "none" }}
      className={[
        "relative flex min-h-0 w-full flex-1 select-none items-center justify-center overflow-hidden px-3 py-2 sm:px-16",
        hasError
          ? "cursor-default"
          : transform.scale > 1.02
            ? isDragging
              ? "cursor-grabbing"
              : "cursor-grab"
            : "cursor-zoom-in",
      ].join(" ")}
    >
      {hasError ? (
        <div
          data-testid="image-viewer-error"
          className="flex flex-col items-center gap-3 rounded-xl bg-white/5 px-6 py-8 text-center backdrop-blur-sm"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-white/10 text-neutral-300"
          >
            <ImageOff size={28} strokeWidth={1.65} />
          </span>
          <p className="text-[15px] font-medium text-neutral-100">
            Unable to load photo
          </p>
          <button
            type="button"
            data-testid="image-viewer-retry"
            onClick={handleRetry}
            className="ds-focus-ring inline-flex min-h-touch items-center gap-2 rounded-lg bg-white px-4 text-[14px] font-semibold text-[#0b0f14] transition-colors duration-100 hover:bg-neutral-200 active:bg-neutral-300"
          >
            <RefreshCw size={16} strokeWidth={2.2} aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <div
          style={{
            transform: `translate3d(${transform.x + swipeOffset.x}px, ${transform.y + swipeOffset.y}px, 0) scale(${transform.scale})`,
            opacity: dismissFade,
            transformOrigin: "center center",
          }}
          className={[
            "relative flex h-full w-full items-center justify-center will-change-transform",
            isDragging
              ? "transition-none"
              : "transition-transform duration-150 ease-out motion-reduce:transition-none",
          ].join(" ")}
        >
          {/* Lightweight thumbnail shown immediately while higher-res image loads */}
          {isLoading && thumbFallback !== null && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 m-auto block aspect-square max-h-full max-w-full bg-white bg-no-repeat"
              style={{
                width: "min(85vw, 70dvh)",
                backgroundImage: "url('/parts.png')",
                backgroundSize: "400% 400%",
                backgroundPosition: `${((thumbFallback % 4) * 100) / 3}% ${(Math.floor(thumbFallback / 4) * 100) / 3}%`,
              }}
            />
          )}

          {isSprite ? (
            <span
              role="img"
              aria-label={photo.alt}
              data-testid="image-viewer-photo"
              className="pointer-events-none block aspect-square max-h-full max-w-full rounded-md bg-white bg-no-repeat"
              style={{
                width: "min(92vw, 76dvh)",
                backgroundImage: "url('/parts.png')",
                backgroundSize: "400% 400%",
                backgroundPosition: `${(((photo.src as number) % 4) * 100) / 3}% ${(Math.floor((photo.src as number) / 4) * 100) / 3}%`,
              }}
            />
          ) : (
            <img
              key={currentKey}
              src={imgSrc}
              alt={photo.alt}
              draggable={false}
              data-testid="image-viewer-photo"
              onLoad={() => setLoadedKey(currentKey)}
              onError={() => setFailedKey(currentKey)}
              className={[
                "pointer-events-none max-h-full max-w-full object-contain transition-opacity duration-150 motion-reduce:transition-none",
                isLoading ? "opacity-0" : "opacity-100",
              ].join(" ")}
            />
          )}
        </div>
      )}

      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center">
          <ImageLoadingState />
        </div>
      )}
    </div>
  );
}
