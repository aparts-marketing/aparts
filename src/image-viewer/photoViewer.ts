export const MIN_ZOOM = 1;
export const MAX_ZOOM = 5;
export const DOUBLE_TAP_ZOOM = 2.5;
export const ZOOM_STEP = 0.5;
export const SWIPE_NAV_THRESHOLD = 56;
export const SWIPE_DISMISS_THRESHOLD = 110;

export interface ProductPhotoItem {
  id: string;
  /** High-resolution image URL or /parts.png sprite sheet index (0–15). */
  src: string | number;
  /** Optional lightweight thumbnail shown while high-res image loads and in strip. */
  thumbnailSrc?: string | number;
  /** Descriptive alternative text for screen readers. */
  alt: string;
  /** Optional concise view label (e.g. "Full view", "Close-up"). */
  label?: string;
}

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface ImageTransform {
  scale: number;
  x: number;
  y: number;
}

export const IDENTITY_TRANSFORM: ImageTransform = { scale: 1, x: 0, y: 0 };

export function clampZoom(scale: number): number {
  if (!Number.isFinite(scale)) return MIN_ZOOM;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, scale));
}

export function stepZoom(scale: number, delta: number): number {
  const next = Math.round((clampZoom(scale) + delta) * 100) / 100;
  return clampZoom(next);
}

/**
 * Keeps panning within sensible viewport bounds so a zoomed photograph
 * never disappears outside the viewer. Always resets to (0, 0) at 1x zoom.
 */
export function clampPan(offset: Point, scale: number, viewport: Size): Point {
  const safeScale = clampZoom(scale);
  if (safeScale <= 1.001) {
    return { x: 0, y: 0 };
  }
  const maxX = Math.max(0, ((safeScale - 1) * viewport.width) / 2);
  const maxY = Math.max(0, ((safeScale - 1) * viewport.height) / 2);
  return {
    x: Math.min(maxX, Math.max(-maxX, offset.x)),
    y: Math.min(maxY, Math.max(-maxY, offset.y)),
  };
}

/**
 * Zooms toward a gesture origin (tap location, pinch midpoint, or mouse cursor)
 * relative to the viewport center, returning a safely clamped transform.
 */
export function zoomAroundPoint(
  current: ImageTransform,
  targetScale: number,
  origin: Point,
  center: Point,
  viewport: Size,
): ImageTransform {
  const nextScale = clampZoom(targetScale);
  if (nextScale <= 1.001) {
    return IDENTITY_TRANSFORM;
  }

  const ratio = nextScale / clampZoom(current.scale);
  const dx = origin.x - center.x;
  const dy = origin.y - center.y;
  const nextOffset = clampPan(
    {
      x: dx - ratio * (dx - current.x),
      y: dy - ratio * (dy - current.y),
    },
    nextScale,
    viewport,
  );

  return { scale: nextScale, x: nextOffset.x, y: nextOffset.y };
}

export type SwipeAction = "next" | "prev" | "dismiss" | null;

/**
 * Classifies a completed single-finger drag gesture.
 * Prioritizes image panning whenever zoomed (> 1x), disables gallery swiping
 * for single-photo products, and requires clear directional intent.
 */
export function classifySwipeGesture(
  dx: number,
  dy: number,
  scale: number,
  photoCount: number,
): SwipeAction {
  if (clampZoom(scale) > 1.02) return null;

  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  if (photoCount > 1 && absX >= SWIPE_NAV_THRESHOLD && absX > absY * 1.3) {
    return dx < 0 ? "next" : "prev";
  }

  if (dy >= SWIPE_DISMISS_THRESHOLD && dy > absX * 1.4) {
    return "dismiss";
  }

  return null;
}

export function getNextPhotoIndex(
  currentIndex: number,
  totalCount: number,
  delta: -1 | 1,
): number {
  if (totalCount <= 0) return 0;
  return Math.min(totalCount - 1, Math.max(0, currentIndex + delta));
}

export function isBlobObjectUrl(src: string | number): src is string {
  return typeof src === "string" && src.startsWith("blob:");
}
