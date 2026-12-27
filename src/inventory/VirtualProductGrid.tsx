import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { StockAlertProduct } from "../home/stockAlerts";
import type { InventoryProduct } from "./inventoryData";
import { ProductGridCard } from "./ProductGridCard";
import {
  chunkProductsIntoRows,
  useResponsiveGridColumns,
} from "./useInventoryVirtualizer";
import type { VirtualListScrollHandle } from "./VirtualProductList";

export interface VirtualProductGridProps {
  products: readonly InventoryProduct[];
  onSelectProduct: (product: InventoryProduct) => void;
  onImageClick?: (
    product: InventoryProduct,
    triggerEl?: HTMLElement | null,
  ) => void;
  onStockClick?: (
    product: StockAlertProduct,
    triggerEl?: HTMLElement | null,
  ) => void;
  onActionsClick?: (
    product: InventoryProduct,
    triggerEl?: HTMLElement | null,
  ) => void;
  activeActionsSku?: string | null;
  scrollHandleRef?: React.MutableRefObject<VirtualListScrollHandle | null>;
  highlightQuery?: string;
}

const GRID_ROW_ESTIMATE_PX = 315;
const GRID_OVERSCAN_ROWS = 4;
const PRIORITY_VISIBLE_ROWS = 2;

/**
 * Window-virtualized row-based Product Grid View (Phase 05.9).
 *
 * - Virtualizes complete responsive rows (2 cols mobile, 3 tablet, 4–6 desktop).
 * - Handles incomplete final rows and dynamic heights without clipping or layout shift.
 * - Uses stable SKU keys and recalculates measurements on resize / orientation change.
 * - Exposes row-indexed scrollToSku / getAnchorSnapshot for Phase 05.8 restoration.
 */
export function VirtualProductGrid({
  products,
  onSelectProduct,
  onImageClick,
  onStockClick,
  onActionsClick,
  activeActionsSku,
  scrollHandleRef,
  highlightQuery,
}: VirtualProductGridProps) {
  const columns = useResponsiveGridColumns();
  const gridRef = useRef<HTMLDivElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);

  const rows = useMemo(
    () => chunkProductsIntoRows(products, columns),
    [products, columns],
  );

  const skuToIndex = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < products.length; i++) {
      map.set(products[i]!.sku, i);
    }
    return map;
  }, [products]);

  useLayoutEffect(() => {
    const update = () => {
      if (!gridRef.current) return;
      const top = gridRef.current.getBoundingClientRect().top + window.scrollY;
      setScrollMargin(Math.max(0, Math.round(top)));
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [products.length, columns]);

  const rowGapPx = columns >= 3 ? 12 : 10;

  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize: () => GRID_ROW_ESTIMATE_PX,
    gap: rowGapPx,
    overscan: GRID_OVERSCAN_ROWS,
    scrollMargin,
    getItemKey: (rowIndex) => {
      const first = rows[rowIndex]?.[0];
      return first
        ? `row-${columns}-${first.sku}`
        : `row-${columns}-${rowIndex}`;
    },
  });

  // Remeasure rows cleanly when responsive column count changes.
  useEffect(() => {
    virtualizer.measure();
  }, [columns, virtualizer]);

  useEffect(() => {
    if (!scrollHandleRef) return;
    scrollHandleRef.current = {
      scrollToSku(sku, offsetFromStickyTop, stickyTop) {
        const productIndex = skuToIndex.get(sku);
        if (productIndex === undefined) return false;

        const rowIndex = Math.floor(productIndex / columns);
        const item = virtualizer.measurementsCache[rowIndex];
        const targetStart = item
          ? item.start + scrollMargin
          : scrollMargin + rowIndex * (GRID_ROW_ESTIMATE_PX + rowGapPx);
        const nextTop = Math.max(
          0,
          targetStart - stickyTop - offsetFromStickyTop,
        );
        window.scrollTo({ top: nextTop, behavior: "instant" });

        const el = gridRef.current?.querySelector<HTMLElement>(
          `[data-product-sku="${sku}"]`,
        );
        if (el) {
          const rect = el.getBoundingClientRect();
          const delta = rect.top - stickyTop - offsetFromStickyTop;
          if (Math.abs(delta) > 1) {
            window.scrollTo({
              top: Math.max(0, window.scrollY + delta),
              behavior: "instant",
            });
          }
        }
        return true;
      },
      getAnchorSnapshot(stickyTop) {
        const items = virtualizer.getVirtualItems();
        if (items.length === 0) return null;

        const targetOffset = window.scrollY + stickyTop - scrollMargin + 4;
        let anchorItem = items.find((item) => item.end > targetOffset);
        if (!anchorItem) {
          anchorItem = items[items.length - 1]!;
        }
        const row = rows[anchorItem.index];
        const firstProduct = row?.[0];
        if (!firstProduct) return null;

        const firstIdx = anchorItem.index * columns;
        const nearbySkus: string[] = [];
        for (
          let i = Math.max(0, firstIdx - 2);
          i <= Math.min(products.length - 1, firstIdx + columns + 2);
          i++
        ) {
          if (i === firstIdx) continue;
          const neighbor = products[i];
          if (neighbor) nearbySkus.push(neighbor.sku);
        }

        const itemTopViewport =
          anchorItem.start + scrollMargin - window.scrollY;
        return {
          sku: firstProduct.sku,
          offsetFromStickyTop: itemTopViewport - stickyTop,
          nearbySkus,
          capturedScrollY: window.scrollY,
        };
      },
    };
    return () => {
      scrollHandleRef.current = null;
    };
  }, [
    scrollHandleRef,
    skuToIndex,
    columns,
    virtualizer,
    scrollMargin,
    rowGapPx,
    rows,
    products,
  ]);

  const virtualRows = virtualizer.getVirtualItems();

  return (
    <div
      ref={gridRef}
      data-testid="inventory-product-content"
      data-view-mode="grid"
      data-virtualized="true"
      className="relative"
      style={{ height: `${virtualizer.getTotalSize()}px` }}
    >
      {virtualRows.map((virtualRow) => {
        const rowProducts = rows[virtualRow.index];
        if (!rowProducts) return null;

        return (
          <div
            key={virtualRow.key}
            data-index={virtualRow.index}
            ref={virtualizer.measureElement}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              transform: `translateY(${virtualRow.start - virtualizer.options.scrollMargin}px)`,
            }}
            className="grid grid-cols-2 items-stretch gap-2.5 sm:gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"
          >
            {rowProducts.map((product) => (
              <ProductGridCard
                key={product.sku}
                product={product}
                onSelect={onSelectProduct}
                onImageClick={onImageClick}
                onStockClick={onStockClick}
                onActionsClick={onActionsClick}
                actionsExpanded={activeActionsSku === product.sku}
                priority={virtualRow.index < PRIORITY_VISIBLE_ROWS}
                highlightQuery={highlightQuery}
              />
            ))}
          </div>
        );
      })}
    </div>
  );
}
