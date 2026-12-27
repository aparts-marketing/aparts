import type { MutableRefObject } from "react";
import type { StockAlertProduct } from "../home/stockAlerts";
import type { InventoryProduct } from "./inventoryData";
import type { InventoryViewMode } from "./InventoryPreferences";
import { ProductGrid } from "./ProductGrid";
import { ProductListCard } from "./ProductListCard";
import { shouldVirtualizeInventory } from "./useInventoryVirtualizer";
import { VirtualProductGrid } from "./VirtualProductGrid";
import {
  VirtualProductList,
  type VirtualListScrollHandle,
} from "./VirtualProductList";

export interface ProductContentAreaProps {
  products: readonly InventoryProduct[];
  viewMode: InventoryViewMode;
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
  /** Forces virtualization on/off (used by dev performance benchmarks). */
  forceVirtual?: boolean;
  /** Shared handle registered by virtualized list/grid for Phase 05.8 anchor restoration. */
  scrollHandleRef?: MutableRefObject<VirtualListScrollHandle | null>;
  /** Optional active search query for subtle safe text highlighting. */
  highlightQuery?: string;
}

/**
 * Responsive product listing container supporting List and Grid layout modes.
 * - Below VIRTUALIZATION_THRESHOLD (48 items): plain DOM rendering (zero overhead).
 * - At/above VIRTUALIZATION_THRESHOLD: TanStack Virtual window virtualization.
 * Never exposes purchase prices or supplier costs.
 */
export function ProductContentArea({
  products,
  viewMode,
  onSelectProduct,
  onImageClick,
  onStockClick,
  onActionsClick,
  activeActionsSku,
  forceVirtual,
  scrollHandleRef,
  highlightQuery,
}: ProductContentAreaProps) {
  const virtualize = shouldVirtualizeInventory(products.length, forceVirtual);

  if (viewMode === "grid") {
    if (virtualize) {
      return (
        <VirtualProductGrid
          products={products}
          onSelectProduct={onSelectProduct}
          onImageClick={onImageClick}
          onStockClick={onStockClick}
          onActionsClick={onActionsClick}
          activeActionsSku={activeActionsSku}
          scrollHandleRef={scrollHandleRef}
          highlightQuery={highlightQuery}
        />
      );
    }

    return (
      <ProductGrid
        products={products}
        onSelectProduct={onSelectProduct}
        onImageClick={onImageClick}
        onStockClick={onStockClick}
        onActionsClick={onActionsClick}
        activeActionsSku={activeActionsSku}
        highlightQuery={highlightQuery}
      />
    );
  }

  if (virtualize) {
    return (
      <VirtualProductList
        products={products}
        onSelectProduct={onSelectProduct}
        onImageClick={onImageClick}
        onStockClick={onStockClick}
        onActionsClick={onActionsClick}
        activeActionsSku={activeActionsSku}
        scrollHandleRef={scrollHandleRef}
        highlightQuery={highlightQuery}
      />
    );
  }

  return (
    <div
      data-testid="inventory-product-content"
      data-view-mode="list"
      data-virtualized="false"
      className="flex flex-col gap-2.5 lg:max-w-3xl"
    >
      {products.map((product, index) => (
        <ProductListCard
          key={product.sku}
          product={product}
          onSelect={onSelectProduct}
          onImageClick={onImageClick}
          onStockClick={onStockClick}
          onActionsClick={onActionsClick}
          actionsExpanded={activeActionsSku === product.sku}
          priority={index < 4}
          highlightQuery={highlightQuery}
        />
      ))}
    </div>
  );
}
