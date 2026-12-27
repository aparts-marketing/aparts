import { ArrowLeft, Search } from "lucide-react";

export interface ProductFormHeaderProps {
  title: string;
  onBack: () => void;
  /** Optional single Global Search trigger so search stays available while entering details. */
  onOpenSearch?: () => void;
}

/**
 * Compact sticky page header for Add Product (and future Edit Product).
 *
 * Replaces the standard AppHeader on the form route so there are zero
 * duplicate headers and maximum vertical space remains on mobile Chrome.
 * Keeps touch targets >= 44x44px and respects top safe-area insets.
 */
export function ProductFormHeader({
  title,
  onBack,
  onOpenSearch,
}: ProductFormHeaderProps) {
  return (
    <header
      data-testid="product-form-header"
      className="sticky top-0 z-20 border-b border-edge-subtle bg-surface pt-[env(safe-area-inset-top)]"
    >
      <div className="flex min-h-[56px] w-full items-center justify-between gap-2 px-2 sm:px-4 md:px-6 lg:min-h-[60px] lg:px-8">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            aria-label="Back"
            data-testid="product-form-back"
            onClick={onBack}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-primary transition-colors duration-100 hover:bg-bg-subtle active:bg-bg-muted"
          >
            <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
          </button>

          <h1
            data-testid="product-form-title"
            className="truncate text-[18px] font-semibold leading-6 tracking-[-0.015em] text-fg-primary sm:text-[20px]"
          >
            {title}
          </h1>
        </div>

        {onOpenSearch && (
          <button
            type="button"
            aria-label="Search products or SKU"
            data-testid="product-form-search-trigger"
            onClick={onOpenSearch}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-secondary transition-colors duration-100 hover:bg-bg-subtle hover:text-fg-primary active:bg-bg-muted"
          >
            <Search size={20} strokeWidth={1.9} aria-hidden="true" />
          </button>
        )}
      </div>
    </header>
  );
}
