import { Archive, Columns2, Eye, Pencil } from "lucide-react";
import { ProductThumbnail, StockStatusBadge } from "../home";
import { formatProductStockStatus } from "../inventory/StockStatusFormatter";
import type { ProductDuplicateCandidate } from "./DuplicateProductDetector";

export interface SimilarProductRowProps<
  T extends ProductDuplicateCandidate = ProductDuplicateCandidate,
> {
  product: T;
  /** Shown only when a new product photo has already been selected. */
  canComparePhotos: boolean;
  onOpenPhoto: (product: T, triggerEl?: HTMLElement | null) => void;
  onView: (product: T) => void;
  onEdit: (product: T) => void;
  onComparePhotos: (product: T) => void;
}

/**
 * Compact row representing one similar existing product inside
 * SimilarProductsPanel or SimilarProductsSheet.
 * Never shows purchase costs or invented AI similarity percentages.
 */
export function SimilarProductRow<
  T extends ProductDuplicateCandidate = ProductDuplicateCandidate,
>({
  product,
  canComparePhotos,
  onOpenPhoto,
  onView,
  onEdit,
  onComparePhotos,
}: SimilarProductRowProps<T>) {
  const stock = product.stock
    ? formatProductStockStatus({
        sku: product.sku,
        name: product.name,
        photo: product.photo ?? null,
        stock: product.stock,
        archived: product.archived,
      })
    : null;

  return (
    <div
      data-testid={`similar-product-row-${product.sku}`}
      className="flex flex-col gap-2 rounded-md border border-warning-border/70 bg-surface p-2.5"
    >
      <div className="flex items-start gap-2.5">
        <button
          type="button"
          aria-label={`View photo of ${product.name}`}
          onClick={(e) => onOpenPhoto(product, e.currentTarget)}
          className="ds-focus-ring shrink-0 rounded-lg"
        >
          <ProductThumbnail
            photo={product.photo ?? null}
            alt={product.name}
            size={48}
          />
        </button>

        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="break-words text-[14px] font-semibold leading-[19px] text-fg-primary">
            {product.name}
          </p>

          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] text-fg-muted">
            <span className="ds-numeric font-mono font-medium text-fg-secondary">
              {product.sku}
            </span>
            {product.category && (
              <>
                <span aria-hidden="true">·</span>
                <span>{product.category}</span>
              </>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {product.archived && (
              <span className="inline-flex items-center gap-1 rounded-full border border-neutral-border bg-neutral-soft px-2 py-0.5 text-[11px] font-semibold leading-4 text-neutral-text">
                <Archive size={11} strokeWidth={2.2} aria-hidden="true" />
                <span>Archived</span>
              </span>
            )}
            {stock && !product.archived && (
              <StockStatusBadge
                severity={stock.severity}
                label={stock.label}
                manualIndicator={
                  stock.trackingMode === "manual" && stock.isConfigured
                }
              />
            )}
          </div>
        </div>
      </div>

      {/* Action buttons (>= 44px touch target) */}
      <div className="flex flex-wrap items-center gap-1.5 border-t border-edge-subtle pt-2">
        <button
          type="button"
          data-testid={`similar-view-${product.sku}`}
          onClick={() => onView(product)}
          className="ds-focus-ring inline-flex min-h-touch flex-1 items-center justify-center gap-1.5 rounded-md border border-edge-default bg-surface px-2.5 text-[13px] font-semibold text-fg-primary transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle"
        >
          <Eye size={15} strokeWidth={2} aria-hidden="true" />
          <span>View</span>
        </button>

        <button
          type="button"
          data-testid={`similar-edit-${product.sku}`}
          onClick={() => onEdit(product)}
          className="ds-focus-ring inline-flex min-h-touch flex-1 items-center justify-center gap-1.5 rounded-md border border-edge-default bg-surface px-2.5 text-[13px] font-semibold text-fg-secondary transition-colors duration-100 hover:bg-surface-subtle hover:text-fg-primary active:bg-bg-subtle"
        >
          <Pencil size={14} strokeWidth={2} aria-hidden="true" />
          <span>Edit</span>
        </button>

        {canComparePhotos && (
          <button
            type="button"
            data-testid={`similar-compare-${product.sku}`}
            onClick={() => onComparePhotos(product)}
            className="ds-focus-ring inline-flex min-h-touch w-full items-center justify-center gap-1.5 rounded-md border border-brand-primary-border bg-brand-primary-soft/60 px-2.5 text-[13px] font-semibold text-fg-brand transition-colors duration-100 hover:bg-brand-primary-soft sm:w-auto sm:flex-1"
          >
            <Columns2 size={15} strokeWidth={2} aria-hidden="true" />
            <span>Compare Photos</span>
          </button>
        )}
      </div>
    </div>
  );
}
