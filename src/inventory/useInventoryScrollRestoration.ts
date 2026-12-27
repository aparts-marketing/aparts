import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type MutableRefObject,
} from "react";
import type { InventoryCategory } from "./inventoryData";
import {
  resolveScrollAnchorSku,
  type InventoryViewMode,
} from "./InventoryPreferences";
import type { InventoryFilterState } from "./productFilterEngine";
import type { VirtualListScrollHandle } from "./VirtualProductList";

interface ScrollAnchorSnapshot {
  sku: string;
  /** Element top relative to the bottom edge of sticky headers/search bar. */
  offsetFromStickyTop: number;
  /** Nearby SKUs in document order for fallback if the anchor disappears. */
  nearbySkus: string[];
  /** Scroll offset when the snapshot was captured (used to detect rapid toggles). */
  capturedScrollY: number;
}

export interface SavedInventorySessionState {
  category: InventoryCategory;
  searchQuery: string;
  /** Full applied advanced filter state restored on POP/Back navigation. */
  filters?: InventoryFilterState;
}

const inventorySessionState = new Map<string, SavedInventorySessionState>();

/**
 * Saves category and search query in memory for the current session so
 * returning from Product Details restores full Inventory context without
 * polluting fresh page loads.
 */
export function saveInventorySessionState(
  key: string,
  state: SavedInventorySessionState,
): void {
  inventorySessionState.set(key, state);
}

export function readInventorySessionState(
  key: string,
): SavedInventorySessionState | null {
  return inventorySessionState.get(key) ?? null;
}

function getStickyContentTop(): number {
  const stickyEl = document.querySelector<HTMLElement>(
    "[data-testid='inventory-sticky-search']",
  );
  if (stickyEl) {
    return Math.max(0, stickyEl.getBoundingClientRect().bottom);
  }
  const headerEl = document.querySelector<HTMLElement>("header");
  return headerEl ? Math.max(0, headerEl.getBoundingClientRect().bottom) : 0;
}

function getAnchorElements(): HTMLElement[] {
  const container = document.querySelector(
    "[data-testid='inventory-product-content']",
  );
  if (!container) return [];
  return Array.from(
    container.querySelectorAll<HTMLElement>("[data-product-sku]"),
  );
}

function captureFirstVisibleAnchor(): ScrollAnchorSnapshot | null {
  if (typeof window === "undefined") return null;
  // Near top of page, stay cleanly at top rather than pinning a card under header.
  if (window.scrollY <= 4) return null;

  const elements = getAnchorElements();
  if (elements.length === 0) return null;

  const stickyTop = getStickyContentTop();
  let anchorIndex = -1;

  for (let i = 0; i < elements.length; i++) {
    const rect = elements[i]!.getBoundingClientRect();
    if (rect.bottom > stickyTop + 4) {
      anchorIndex = i;
      break;
    }
  }

  if (anchorIndex === -1) {
    anchorIndex = elements.length - 1;
  }

  const anchorEl = elements[anchorIndex]!;
  const sku = anchorEl.getAttribute("data-product-sku");
  if (!sku) return null;

  const rect = anchorEl.getBoundingClientRect();
  const nearbySkus: string[] = [];
  for (
    let i = Math.max(0, anchorIndex - 2);
    i <= Math.min(elements.length - 1, anchorIndex + 3);
    i++
  ) {
    if (i === anchorIndex) continue;
    const candidate = elements[i]?.getAttribute("data-product-sku");
    if (candidate) nearbySkus.push(candidate);
  }

  return {
    sku,
    offsetFromStickyTop: rect.top - stickyTop,
    nearbySkus,
    capturedScrollY: window.scrollY,
  };
}

function applyAnchorSnapshot(snapshot: ScrollAnchorSnapshot): boolean {
  const elements = getAnchorElements();
  if (elements.length === 0) return false;

  const availableSkus = elements
    .map((el) => el.getAttribute("data-product-sku") ?? "")
    .filter(Boolean);
  const resolvedSku = resolveScrollAnchorSku(
    availableSkus,
    snapshot.sku,
    snapshot.nearbySkus,
  );
  if (!resolvedSku) return false;

  const targetEl = elements.find(
    (el) => el.getAttribute("data-product-sku") === resolvedSku,
  );
  if (!targetEl) return false;

  const stickyTop = getStickyContentTop();
  const rect = targetEl.getBoundingClientRect();
  const delta = rect.top - stickyTop - snapshot.offsetFromStickyTop;

  if (Math.abs(delta) > 1) {
    const nextTop = Math.max(0, window.scrollY + delta);
    window.scrollTo({ top: nextTop, behavior: "instant" });
  }
  return true;
}

export interface UseInventoryScrollRestorationOptions {
  viewMode: InventoryViewMode;
  productCount: number;
  /** Optional handle registered by VirtualProductList / VirtualProductGrid. */
  virtualScrollHandleRef?: MutableRefObject<VirtualListScrollHandle | null>;
}

function captureAnchorWithFallback(
  virtualScrollHandleRef?: MutableRefObject<VirtualListScrollHandle | null>,
): ScrollAnchorSnapshot | null {
  if (typeof window === "undefined") return null;
  if (window.scrollY <= 4) return null;

  const stickyTop = getStickyContentTop();
  const virtualSnap =
    virtualScrollHandleRef?.current?.getAnchorSnapshot(stickyTop) ?? null;
  if (virtualSnap) return virtualSnap;

  return captureFirstVisibleAnchor();
}

function applyAnchorWithFallback(
  snapshot: ScrollAnchorSnapshot,
  virtualScrollHandleRef?: MutableRefObject<VirtualListScrollHandle | null>,
): boolean {
  const stickyTop = getStickyContentTop();
  const handle = virtualScrollHandleRef?.current;
  if (handle) {
    if (
      handle.scrollToSku(snapshot.sku, snapshot.offsetFromStickyTop, stickyTop)
    ) {
      return true;
    }
    for (const fallbackSku of snapshot.nearbySkus) {
      if (
        handle.scrollToSku(fallbackSku, snapshot.offsetFromStickyTop, stickyTop)
      ) {
        return true;
      }
    }
  }
  return applyAnchorSnapshot(snapshot);
}

/**
 * Smart product-anchor scroll restoration for Inventory (Phase 05.8–05.9).
 *
 * - Captures the first visible product beneath sticky headers before switching
 *   between List View and Grid View and restores that same product in the new
 *   layout (accounting for live sticky header height).
 * - Uses VirtualListScrollHandle (scrollToSku) when virtualized so restoration
 *   works accurately even when off-screen items are unmounted.
 * - Handles rapid repeated view switches without anchor drift.
 * - Preserves the visible anchor product across viewport orientation/resize changes.
 */
export function useInventoryScrollRestoration({
  viewMode,
  productCount,
  virtualScrollHandleRef,
}: UseInventoryScrollRestorationOptions) {
  const pendingAnchorRef = useRef<ScrollAnchorSnapshot | null>(null);
  const lastLiveAnchorRef = useRef<ScrollAnchorSnapshot | null>(null);
  const lastRestoredScrollYRef = useRef<number | null>(null);
  const restoringRef = useRef(false);
  const lastViewportWidthRef = useRef<number>(
    typeof window !== "undefined" ? window.innerWidth : 0,
  );

  // Track the currently visible anchor product during scrolling (for resize/orientation).
  useEffect(() => {
    let frame = 0;
    const handleScroll = () => {
      if (frame || restoringRef.current) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (restoringRef.current) return;
        if (document.body.style.overflow === "hidden") return;
        lastLiveAnchorRef.current = captureAnchorWithFallback(
          virtualScrollHandleRef,
        );
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [viewMode, productCount, virtualScrollHandleRef]);

  /**
   * Call immediately before toggling viewMode so the exact visible product
   * anchor is captured from the outgoing layout.
   */
  const captureBeforeViewChange = useCallback(() => {
    const currentScrollY = window.scrollY;
    // If toggling rapidly before user scrolled manually, keep original anchor to avoid drift.
    if (
      lastLiveAnchorRef.current &&
      lastRestoredScrollYRef.current !== null &&
      Math.abs(currentScrollY - lastRestoredScrollYRef.current) <= 2
    ) {
      pendingAnchorRef.current = lastLiveAnchorRef.current;
      return;
    }

    const captured = captureAnchorWithFallback(virtualScrollHandleRef);
    pendingAnchorRef.current = captured;
    if (captured) {
      lastLiveAnchorRef.current = captured;
    }
  }, [virtualScrollHandleRef]);

  // Restore anchor synchronously after React commits the new List/Grid layout.
  useLayoutEffect(() => {
    const pending = pendingAnchorRef.current;
    if (!pending) return;
    pendingAnchorRef.current = null;

    restoringRef.current = true;
    applyAnchorWithFallback(pending, virtualScrollHandleRef);
    lastRestoredScrollYRef.current = window.scrollY;

    // One follow-up pass after paint in case sticky search wrapping changed height.
    let innerFrame = 0;
    const outerFrame = requestAnimationFrame(() => {
      applyAnchorWithFallback(pending, virtualScrollHandleRef);
      lastRestoredScrollYRef.current = window.scrollY;
      innerFrame = requestAnimationFrame(() => {
        restoringRef.current = false;
      });
    });
    return () => {
      cancelAnimationFrame(outerFrame);
      if (innerFrame) cancelAnimationFrame(innerFrame);
      restoringRef.current = false;
    };
  }, [viewMode, productCount, virtualScrollHandleRef]);

  // Preserve visible product on orientation change / significant width resize.
  useEffect(() => {
    let resizeFrame = 0;
    let releaseFrame = 0;
    const handleResize = () => {
      const nextWidth = window.innerWidth;
      if (nextWidth === lastViewportWidthRef.current) return;
      lastViewportWidthRef.current = nextWidth;

      const anchor = lastLiveAnchorRef.current;
      if (!anchor || window.scrollY <= 4) return;

      if (resizeFrame) cancelAnimationFrame(resizeFrame);
      if (releaseFrame) cancelAnimationFrame(releaseFrame);
      restoringRef.current = true;
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0;
        applyAnchorWithFallback(anchor, virtualScrollHandleRef);
        lastRestoredScrollYRef.current = window.scrollY;
        releaseFrame = requestAnimationFrame(() => {
          releaseFrame = 0;
          restoringRef.current = false;
        });
      });
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("orientationchange", handleResize);
    return () => {
      if (resizeFrame) cancelAnimationFrame(resizeFrame);
      if (releaseFrame) cancelAnimationFrame(releaseFrame);
      restoringRef.current = false;
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("orientationchange", handleResize);
    };
  }, [virtualScrollHandleRef]);

  return {
    captureBeforeViewChange,
  };
}
