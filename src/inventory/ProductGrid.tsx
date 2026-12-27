import type { StockAlertProduct } from "../home/stockAlerts";
import type { InventoryProduct } from "./inventoryData";
import { ProductGridCard } from "./ProductGridCard";

export interface ProductGridProps {
  products: readonly InventoryProduct[];
  onSelectProduct: (product: InventoryProduct) => void;
  /** Opens full-screen photo preview independently from card navigation. */
  onImageClick?: (
    product: InventoryProduct,
    triggerEl?: HTMLElement | null,
  ) => void;
  /** Opens read-only Stock Information sheet independently from card navigation. */
  onStockClick?: (
    product: StockAlertProduct,
    triggerEl?: HTMLElement | null,
  ) => void;
  /** Opens Phase 05.7 quick-action menu/sheet passed through to each card. */
  onActionsClick?: (
    product: InventoryProduct,
    triggerEl?: HTMLElement | null,
  ) => void;
  /** SKU whose quick-action menu/sheet is currently open. */
  activeActionsSku?: string | null;
  /** Optional active search query for subtle safe text highlighting. */
  highlightQuery?: string;
}

/**
 * Responsive photo-focused CSS Grid for Inventory products (Phase 05.3).
 *
 * - Mobile (320px+): 2 equal columns, 10px–12px gap
 * - Tablet (768px+): 3 columns
 * - Desktop (1024px+ accounting for sidebar): 4–6 columns depending on width
 */
export function ProductGrid({
  products,
  onSelectProduct,
  onImageClick,
  onStockClick,
  onActionsClick,
  activeActionsSku,
  highlightQuery,
}: ProductGridProps) {
  return (
    <div
      data-testid="inventory-product-content"
      data-view-mode="grid"
      data-virtualized="false"
      className="grid grid-cols-2 items-stretch gap-2.5 sm:gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"
    >
      {products.map((product, index) => (
        <ProductGridCard
          key={product.sku}
          product={product}
          onSelect={onSelectProduct}
          onImageClick={onImageClick}
          onStockClick={onStockClick}
          onActionsClick={onActionsClick}
          actionsExpanded={activeActionsSku === product.sku}
          priority={index < 6}
          highlightQuery={highlightQuery}
        />
      ))}
    </div>
  );
}
