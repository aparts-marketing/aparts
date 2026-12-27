import { Plus } from "lucide-react";
import { Button } from "../design-system/components";

export interface InventoryHeaderProps {
  /** Actual count of active (non-archived) products. */
  activeProductCount: number;
  onAddProduct: () => void;
}

/**
 * Compact Inventory page title area showing active product count on the left
 * and the primary "+ Add Product" action on the right. Scrolls away naturally
 * so the sticky search row maximizes screen space for products.
 */
export function InventoryHeader({
  activeProductCount,
  onAddProduct,
}: InventoryHeaderProps) {
  const countLabel = activeProductCount === 1 ? "Product" : "Products";

  return (
    <div
      data-testid="inventory-header"
      className="flex items-center justify-between gap-3"
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <h1
          data-testid="inventory-title"
          className="text-[22px] font-bold leading-7 tracking-[-0.025em] text-fg-primary sm:text-[24px] sm:leading-[30px]"
        >
          Inventory
        </h1>
        <p
          data-testid="inventory-total-count"
          className="ds-numeric text-[13px] font-medium leading-[18px] text-fg-secondary"
        >
          {activeProductCount} {countLabel}
        </p>
      </div>

      <Button
        variant="primary"
        data-testid="inventory-add-product"
        leadingIcon={<Plus aria-hidden="true" />}
        onClick={onAddProduct}
        className="shrink-0 px-3.5 sm:px-4"
      >
        Add Product
      </Button>
    </div>
  );
}
