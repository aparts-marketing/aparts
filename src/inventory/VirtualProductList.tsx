import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { StockAlertProduct } from "../home/stockAlerts";
import type { InventoryProduct } from "./inventoryData";
import { ProductListCard } from "./ProductListCard";

export interface VirtualListScrollHandle {
  scrollToSku: (
    sku: string,
    offsetFromStickyTop: number,
    stickyTop: number,
  ) => boolean;
  getAnchorSnapshot: (stickyTop: number) => {
    sku: string;
    offsetFromStickyTop: number;
    nearbySkus: string[];
    capturedScrollY: number;
  } | null;
}

export interface VirtualProductListProps {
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

const LIST_ITEM_ESTIMATE_PX = 162;
const LIST_GAP_PX = 10;
const LIST_OVERSCAN = 6;
const PRIORITY_VISIBLE_COUNT = 4;

/**
 * Window-virtualized Product List View (Phase 05.9).
 *
 * - Renders only visible cards plus a small overscan buffer (~16–20 cards even for 5,000 items).
 * - Measures actual dynamic card heights for long names and all 4 price modes.
 * - Uses stable product SKU keys so focus and state never scramble.
 * - Exposes index-based scrollToSku / getAnchorSnapshot so Phase 05.8 smart
 *   scroll restoration works accurately even for unmounted off-screen products.
 */
export function VirtualProductList({
  products,
  onSelectProduct,
  onImageClick,
  onStockClick,
  onActionsClick,
  activeActionsSku,
  scrollHandleRef,
  highlightQuery,
}: VirtualProductListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);

  useLayoutEffect(() => {
    const update = () => {
      if (!listRef.current) return;
      const top = listRef.current.getBoundingClientRect().top + window.scrollY;
      setScrollMargin(Math.max(0, Math.round(top)));
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [products.length]);

  const skuToIndex = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < products.length; i++) {
      map.set(products[i]!.sku, i);
    }
    return map;
  }, [products]);

  const virtualizer = useWindowVirtualizer({
    count: products.length,
    estimateSize: () => LIST_ITEM_ESTIMATE_PX,
    gap: LIST_GAP_PX,
    overscan: LIST_OVERSCAN,
    scrollMargin,
    getItemKey: (index) => products[index]?.sku ?? index,
  });

  useEffect(() => {
    if (!scrollHandleRef) return;
    scrollHandleRef.current = {
      scrollToSku(sku, offsetFromStickyTop, stickyTop) {
        const index = skuToIndex.get(sku);
        if (index === undefined) return false;

        // First jump via virtualizer item geometry so target mounts accurately.
        const item = virtualizer.measurementsCache[index];
        const targetStart = item
          ? item.start + scrollMargin
          : scrollMargin + index * (LIST_ITEM_ESTIMATE_PX + LIST_GAP_PX);
        const nextTop = Math.max(
          0,
          targetStart - stickyTop - offsetFromStickyTop,
        );
        window.scrollTo({ top: nextTop, behavior: "instant" });

        // Follow up using actual measured DOM box if mounted.
        const el = listRef.current?.querySelector<HTMLElement>(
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
        const product = products[anchorItem.index];
        if (!product) return null;

        const nearbySkus: string[] = [];
        for (
          let i = Math.max(0, anchorItem.index - 2);
          i <= Math.min(products.length - 1, anchorItem.index + 3);
          i++
        ) {
          if (i === anchorItem.index) continue;
          const neighbor = products[i];
          if (neighbor) nearbySkus.push(neighbor.sku);
        }

        const itemTopViewport =
          anchorItem.start + scrollMargin - window.scrollY;
        return {
          sku: product.sku,
          offsetFromStickyTop: itemTopViewport - stickyTop,
          nearbySkus,
          capturedScrollY: window.scrollY,
        };
      },
    };
    return () => {
      scrollHandleRef.current = null;
    };
  }, [scrollHandleRef, skuToIndex, virtualizer, scrollMargin, products]);

  const virtualItems = virtualizer.getVirtualItems();

  return (
    <div
      ref={listRef}
      data-testid="inventory-product-content"
      data-view-mode="list"
      data-virtualized="true"
      className="relative lg:max-w-3xl"
      style={{ height: `${virtualizer.getTotalSize()}px` }}
    >
      {virtualItems.map((virtualRow) => {
        const product = products[virtualRow.index];
        if (!product) return null;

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
          >
            <ProductListCard
              product={product}
              onSelect={onSelectProduct}
              onImageClick={onImageClick}
              onStockClick={onStockClick}
              onActionsClick={onActionsClick}
              actionsExpanded={activeActionsSku === product.sku}
              priority={virtualRow.index < PRIORITY_VISIBLE_COUNT}
              highlightQuery={highlightQuery}
            />
          </div>
        );
      })}
    </div>
  );
}
