import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { ProductDuplicateCandidate } from "./DuplicateProductDetector";
import type { SimilarProductMatch } from "./SimilarProductEngine";
import { SimilarProductRow } from "./SimilarProductRow";

export interface SimilarProductsSheetProps<
  T extends ProductDuplicateCandidate = ProductDuplicateCandidate,
> {
  open: boolean;
  matches: readonly SimilarProductMatch<T>[];
  canComparePhotos: boolean;
  onClose: () => void;
  onOpenPhoto: (product: T, triggerEl?: HTMLElement | null) => void;
  onView: (product: T) => void;
  onEdit: (product: T) => void;
  onComparePhotos: (product: T) => void;
}

/**
 * Scrollable bottom sheet listing all similar products when > 3 exist.
 * History-backed so Android / Browser Back closes this sheet before touching
 * the unfinished Add Product form.
 */
export function SimilarProductsSheet<
  T extends ProductDuplicateCandidate = ProductDuplicateCandidate,
>({
  open,
  matches,
  canComparePhotos,
  onClose,
  onOpenPhoto,
  onView,
  onEdit,
  onComparePhotos,
}: SimilarProductsSheetProps<T>) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const pushedHistoryRef = useRef(false);
  const closedByPopStateRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    closedByPopStateRef.current = false;
    window.history.pushState(
      { ...(window.history.state ?? {}), __apartsSimilarSheet: true },
      "",
    );
    pushedHistoryRef.current = true;

    const handlePop = () => {
      if (!pushedHistoryRef.current) return;
      pushedHistoryRef.current = false;
      closedByPopStateRef.current = true;
      onCloseRef.current();
    };
    window.addEventListener("popstate", handlePop);
    return () => {
      window.removeEventListener("popstate", handlePop);
      if (pushedHistoryRef.current && !closedByPopStateRef.current) {
        pushedHistoryRef.current = false;
        window.history.back();
      }
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-[54] flex items-end justify-center bg-[#142338]/40 md:items-center md:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`All Similar Products (${matches.length})`}
        data-testid="similar-products-sheet"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-md md:rounded-2xl"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-bg-muted md:hidden"
        />

        <div className="flex min-h-[52px] shrink-0 items-center justify-between gap-2 border-b border-edge-subtle px-4 py-2">
          <div>
            <h2 className="text-[16px] font-semibold leading-[22px] text-fg-primary">
              Similar Products Found ({matches.length})
            </h2>
            <p className="text-[12px] leading-4 text-fg-muted">
              Check these products before adding a new one.
            </p>
          </div>

          <button
            ref={closeRef}
            type="button"
            aria-label="Close similar products"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
          >
            <X size={20} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="flex flex-col gap-2">
            {matches.map((match) => (
              <SimilarProductRow
                key={match.product.sku}
                product={match.product}
                canComparePhotos={canComparePhotos}
                onOpenPhoto={(prod, el) => {
                  onOpenPhoto(prod, el);
                }}
                onView={(prod) => {
                  onClose();
                  setTimeout(() => onView(prod), 20);
                }}
                onEdit={(prod) => {
                  onClose();
                  setTimeout(() => onEdit(prod), 20);
                }}
                onComparePhotos={(prod) => {
                  onClose();
                  setTimeout(() => onComparePhotos(prod), 20);
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
