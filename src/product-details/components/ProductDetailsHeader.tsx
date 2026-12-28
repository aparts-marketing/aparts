import { ArrowLeft, MoreVertical, Pencil } from "lucide-react";
import { StatusBadge } from "../../design-system";
import type { InventoryProduct } from "../../inventory/inventoryData";

export interface ProductDetailsHeaderProps {
  product: InventoryProduct;
  onBack: () => void;
  onEditClick: () => void;
  onOpenMoreMenu: () => void;
}

/**
 * Sticky mobile-first Product Details header.
 * Keeps Back, Edit Product (placeholder for editing), and More actions >= 44px.
 */
export function ProductDetailsHeader({
  product,
  onBack,
  onEditClick,
  onOpenMoreMenu,
}: ProductDetailsHeaderProps) {
  const categoryLine = [product.category, product.subcategory]
    .filter(Boolean)
    .join(" / ");

  return (
    <header
      data-testid="product-details-header"
      className="sticky top-0 z-20 -mx-4 border-b border-edge-subtle bg-surface/95 px-3 py-2.5 backdrop-blur-sm md:-mx-6 md:px-6 lg:static lg:mx-0 lg:rounded-xl lg:border lg:bg-surface lg:px-4 lg:py-3.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-1.5">
          <button
            type="button"
            data-testid="pd-back-button"
            aria-label="Back to inventory"
            onClick={onBack}
            className="ds-focus-ring -ml-1.5 inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-primary transition-colors hover:bg-bg-subtle active:bg-bg-subtle"
          >
            <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
          </button>

          <div className="min-w-0 flex-1 pt-0.5">
            <h1
              data-testid="pd-product-name"
              className="break-words text-[18px] font-bold leading-6 tracking-[-0.02em] text-fg-primary sm:text-[21px] sm:leading-7"
            >
              <span data-testid="product-detail-title">{product.name}</span>
            </h1>

            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-fg-secondary">
              <span
                data-testid="pd-product-sku"
                className="ds-numeric font-semibold text-fg-muted"
              >
                {product.sku}
              </span>

              {categoryLine && (
                <>
                  <span aria-hidden="true" className="text-edge-strong">
                    ·
                  </span>
                  <span data-testid="pd-product-category">{categoryLine}</span>
                </>
              )}

              {product.brand && (
                <>
                  <span aria-hidden="true" className="text-edge-strong">
                    ·
                  </span>
                  <span
                    data-testid="pd-product-brand"
                    className="font-medium text-fg-primary"
                  >
                    {product.brand}
                  </span>
                </>
              )}

              <span data-testid="pd-product-status" className="inline-flex">
                <StatusBadge
                  variant={product.archived ? "warning" : "success"}
                  dot
                >
                  {product.archived ? "Archived" : "Active"}
                </StatusBadge>
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 pt-0.5">
          <button
            type="button"
            data-testid="pd-edit-header-button"
            aria-label="Edit Product"
            onClick={onEditClick}
            className="ds-focus-ring inline-flex min-h-touch items-center gap-1.5 rounded-md border border-edge-default bg-surface px-2.5 text-[13px] font-semibold text-fg-primary transition-colors hover:bg-surface-subtle sm:px-3"
          >
            <Pencil size={16} strokeWidth={2} aria-hidden="true" />
            <span className="hidden sm:inline">Edit Product</span>
          </button>

          <button
            type="button"
            data-testid="pd-more-actions-button"
            aria-label="More actions"
            onClick={onOpenMoreMenu}
            className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-secondary transition-colors hover:bg-bg-subtle hover:text-fg-primary"
          >
            <MoreVertical size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
