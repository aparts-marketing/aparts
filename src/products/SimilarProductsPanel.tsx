import { AlertTriangle, ChevronRight } from "lucide-react";
import type { ProductDuplicateCandidate } from "./DuplicateProductDetector";
import type { SimilarProductMatch } from "./SimilarProductEngine";
import { SimilarProductRow } from "./SimilarProductRow";

export const INITIAL_SIMILAR_LIMIT = 3;

export interface SimilarProductsPanelProps<
  T extends ProductDuplicateCandidate = ProductDuplicateCandidate,
> {
  matches: readonly SimilarProductMatch<T>[];
  canComparePhotos: boolean;
  onOpenPhoto: (product: T, triggerEl?: HTMLElement | null) => void;
  onView: (product: T) => void;
  onEdit: (product: T) => void;
  onComparePhotos: (product: T) => void;
  onViewAll: () => void;
  onContinueAsNew: () => void;
}

/**
 * Inline soft-amber warning panel showing up to 3 similar existing products.
 * Never blocks product creation; provides "Continue as New Product" dismissal.
 */
export function SimilarProductsPanel<
  T extends ProductDuplicateCandidate = ProductDuplicateCandidate,
>({
  matches,
  canComparePhotos,
  onOpenPhoto,
  onView,
  onEdit,
  onComparePhotos,
  onViewAll,
  onContinueAsNew,
}: SimilarProductsPanelProps<T>) {
  if (matches.length === 0) return null;

  const visibleMatches = matches.slice(0, INITIAL_SIMILAR_LIMIT);
  const hasMore = matches.length > INITIAL_SIMILAR_LIMIT;

  return (
    <div
      role="region"
      aria-label={`Similar Products Found (${matches.length})`}
      data-testid="similar-products-panel"
      className="flex flex-col gap-2.5 rounded-lg border border-warning-border bg-warning-soft/75 p-3"
    >
      <div className="flex items-start gap-2 text-warning-text">
        <AlertTriangle
          size={17}
          strokeWidth={2.1}
          aria-hidden="true"
          className="mt-0.5 shrink-0"
        />
        <div className="min-w-0">
          <h3
            data-testid="similar-products-heading"
            className="text-[13px] font-semibold leading-[18px]"
          >
            Similar Products Found ({matches.length})
          </h3>
          <p className="mt-0.5 text-[12px] leading-4 text-warning-text/90">
            Check these products before adding a new one.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {visibleMatches.map((match) => (
          <SimilarProductRow
            key={match.product.sku}
            product={match.product}
            canComparePhotos={canComparePhotos}
            onOpenPhoto={onOpenPhoto}
            onView={onView}
            onEdit={onEdit}
            onComparePhotos={onComparePhotos}
          />
        ))}
      </div>

      <div className="flex flex-col gap-2 pt-0.5 sm:flex-row sm:items-center sm:justify-between">
        {hasMore ? (
          <button
            type="button"
            data-testid="similar-view-all"
            onClick={onViewAll}
            className="ds-focus-ring inline-flex min-h-touch items-center justify-center gap-1 rounded-md border border-warning-border bg-surface px-3 text-[13px] font-semibold text-warning-text transition-colors duration-100 hover:bg-warning-soft"
          >
            <span>View all similar products</span>
            <ChevronRight size={15} strokeWidth={2.2} aria-hidden="true" />
          </button>
        ) : (
          <span className="hidden sm:block" />
        )}

        <button
          type="button"
          data-testid="similar-continue-new"
          onClick={onContinueAsNew}
          className="ds-focus-ring inline-flex min-h-touch items-center justify-center rounded-md border border-edge-default bg-surface px-3.5 text-[13px] font-semibold text-fg-primary transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle"
        >
          Continue as New Product
        </button>
      </div>
    </div>
  );
}
