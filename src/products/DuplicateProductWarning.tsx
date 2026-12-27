import { AlertCircle, Archive, Eye, Pencil } from "lucide-react";
import { ProductThumbnail, StockStatusBadge } from "../home";
import { formatProductStockStatus } from "../inventory/StockStatusFormatter";
import type {
  ExactDuplicateMatch,
  ProductDuplicateCandidate,
} from "./DuplicateProductDetector";

export interface DuplicateProductWarningProps<
  T extends ProductDuplicateCandidate = ProductDuplicateCandidate,
> {
  duplicate: ExactDuplicateMatch<T>;
  onOpenPhoto: (product: T, triggerEl?: HTMLElement | null) => void;
  onViewProduct: (product: T) => void;
  onEditProduct: (product: T) => void;
}

/**
 * High-priority red inline warning displayed when an exact normalized duplicate
 * product name exists (active or archived).
 *
 * - Never provides a "Continue Anyway" button.
 * - Shows existing photo, full name, SKU, category, stock badge (or Archived badge).
 */
export function DuplicateProductWarning<
  T extends ProductDuplicateCandidate = ProductDuplicateCandidate,
>({
  duplicate,
  onOpenPhoto,
  onViewProduct,
  onEditProduct,
}: DuplicateProductWarningProps<T>) {
  const { product, isArchived, message } = duplicate;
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
      role="alert"
      data-testid="duplicate-product-warning"
      data-archived={isArchived ? "true" : "false"}
      className="flex flex-col gap-3 rounded-lg border border-error-border bg-error-soft p-3"
    >
      <div className="flex items-start gap-2 text-error-text">
        <AlertCircle
          size={17}
          strokeWidth={2.2}
          aria-hidden="true"
          className="mt-0.5 shrink-0"
        />
        <div className="min-w-0">
          <p
            data-testid="duplicate-product-message"
            className="text-[13px] font-semibold leading-[18px]"
          >
            {message}
          </p>
          <p className="mt-0.5 text-[12px] leading-4 text-error-text/85">
            Change the product name or open the existing record below.
          </p>
        </div>
      </div>

      {/* Matching product card */}
      <div className="flex items-start gap-3 rounded-md border border-error-border/70 bg-surface p-2.5">
        <button
          type="button"
          aria-label={`View photo of ${product.name}`}
          data-testid="duplicate-product-photo-btn"
          onClick={(e) => onOpenPhoto(product, e.currentTarget)}
          className="ds-focus-ring shrink-0 rounded-lg"
        >
          <ProductThumbnail
            photo={product.photo ?? null}
            alt={product.name}
            size={56}
          />
        </button>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="break-words text-[14px] font-semibold leading-[19px] text-fg-primary">
            {product.name}
          </p>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-fg-muted">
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

          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
            {isArchived && (
              <span
                data-testid="duplicate-archived-badge"
                className="inline-flex items-center gap-1 rounded-full border border-neutral-border bg-neutral-soft px-2 py-0.5 text-[11px] font-semibold leading-4 text-neutral-text"
              >
                <Archive size={11} strokeWidth={2.2} aria-hidden="true" />
                <span>Archived</span>
              </span>
            )}
            {stock && !isArchived && (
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

      {/* Actions (NO "Continue Anyway" button for exact duplicates) */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          data-testid="duplicate-view-product"
          onClick={() => onViewProduct(product)}
          className="ds-focus-ring inline-flex min-h-touch w-full items-center justify-center gap-1.5 rounded-md border border-edge-default bg-surface px-3 text-[13px] font-semibold text-fg-primary transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle"
        >
          <Eye size={16} strokeWidth={2} aria-hidden="true" />
          <span>View Product</span>
        </button>

        <button
          type="button"
          data-testid="duplicate-edit-product"
          onClick={() => onEditProduct(product)}
          className="ds-focus-ring inline-flex min-h-touch w-full items-center justify-center gap-1.5 rounded-md border border-error-solid bg-surface px-3 text-[13px] font-semibold text-error-text transition-colors duration-100 hover:bg-error-soft active:bg-error-border/40"
        >
          <Pencil size={15} strokeWidth={2} aria-hidden="true" />
          <span>Edit Existing Product</span>
        </button>
      </div>
    </div>
  );
}
