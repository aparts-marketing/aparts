import { useEffect, useState } from "react";

/**
 * Product count threshold at which Inventory switches from plain DOM rendering
 * to TanStack Virtual window virtualization.
 *
 * Below 48 products, plain rendering has zero measurement overhead and instant
 * initial paint (e.g., the 14-item sample catalog). At 48+ products, bounding
 * mounted DOM nodes dramatically reduces layout, paint, and RAM usage on
 * 2GB–4GB Android devices.
 */
export const VIRTUALIZATION_THRESHOLD = 48;

export function shouldVirtualizeInventory(
  productCount: number,
  forceVirtual?: boolean,
): boolean {
  if (forceVirtual === true) return true;
  if (forceVirtual === false) return false;
  return productCount >= VIRTUALIZATION_THRESHOLD;
}

/**
 * Splits a flat ordered product list into fixed-column rows for Grid View
 * virtualization while preserving exact product order and incomplete final rows.
 */
export function chunkProductsIntoRows<T>(
  items: readonly T[],
  columns: number,
): T[][] {
  const safeCols = Math.max(1, Math.trunc(columns));
  if (items.length === 0) return [];
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += safeCols) {
    rows.push(items.slice(i, i + safeCols));
  }
  return rows;
}

/**
 * Returns the exact Grid column count matching ProductGrid Tailwind breakpoints:
 * - <768px (mobile): 2 columns
 * - 768–1023px (tablet): 3 columns
 * - 1024–1279px (desktop lg): 4 columns
 * - 1280–1535px (desktop xl): 5 columns
 * - >=1536px (wide 2xl): 6 columns
 */
export function getGridColumnCountForWidth(width: number): number {
  if (width >= 1536) return 6;
  if (width >= 1280) return 5;
  if (width >= 1024) return 4;
  if (width >= 768) return 3;
  return 2;
}

/**
 * Tracks the active responsive Grid column count cleanly via resize events
 * (zero continuous polling) so VirtualProductGrid matches CSS breakpoints.
 */
export function useResponsiveGridColumns(): number {
  const [columns, setColumns] = useState<number>(() =>
    typeof window !== "undefined"
      ? getGridColumnCountForWidth(window.innerWidth)
      : 2,
  );

  useEffect(() => {
    const update = () => {
      const next = getGridColumnCountForWidth(window.innerWidth);
      setColumns((prev) => (prev === next ? prev : next));
    };

    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  return columns;
}
