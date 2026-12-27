import { ArrowLeft, ArrowRight, Search, SearchX, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button, SearchInput } from "../design-system/components";
import { BottomSheet } from "../layout/Overlay";
import { GlobalSearchResultRow } from "./GlobalSearchResultRow";
import type { InventoryProduct } from "./inventoryData";
import { RecentSearchItem } from "./RecentSearchItem";
import { SearchSuggestion } from "./SearchSuggestion";
import { useGlobalProductSearch } from "./useGlobalProductSearch";

export interface GlobalSearchOverlayProps {
  open: boolean;
  query: string;
  onQueryChange: (value: string) => void;
  onSelectProduct: (
    product: InventoryProduct,
    triggerEl?: HTMLElement | null,
  ) => void;
  onViewAllResults: (query: string) => void;
  onClose: () => void;
  /** True when a nested Product Preview or Photo Viewer is open above this overlay. */
  suspendDismiss?: boolean;
  products?: readonly InventoryProduct[];
}

/**
 * Full-screen mobile / centered wide desktop Global Product Search overlay (Phase 06.4).
 *
 * - Auto-focuses input when opened explicitly
 * - Placeholder: "Search products by name, SKU or keyword"
 * - Reuses ProductSearchEngine (fuzzy + suggestions + normalization) and useRecentSearches
 * - Shows up to 8 compact matching rows + total count + "View all X results"
 * - Desktop keyboard: ArrowDown/ArrowUp navigate results, Enter opens active row or submits, Escape closes
 */
export function GlobalSearchOverlay({
  open,
  query,
  onQueryChange,
  onSelectProduct,
  onViewAllResults,
  onClose,
  suspendDismiss = false,
  products,
}: GlobalSearchOverlayProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const effectiveSuspend = suspendDismiss || confirmClearOpen;

  const {
    visibleResults,
    totalCount,
    isSearching,
    matchMode,
    suggestion,
    highlightQuery,
    resultCountLabel,
    recentSearches,
    saveRecentSearch,
    removeRecentSearch,
    clearAllRecentSearches,
  } = useGlobalProductSearch(query, products);

  // Lock background scrolling while Global Search is open.
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Auto-focus search input when Global Search is opened explicitly.
  useEffect(() => {
    if (!open || effectiveSuspend) return;
    const id = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [open, effectiveSuspend]);

  // Reset keyboard selection when query changes.
  useEffect(() => {
    setActiveIndex(-1);
  }, [query]);

  // Escape closes ONLY this overlay (skipped when nested preview/viewer/confirm dialog is open).
  useEffect(() => {
    if (!open || effectiveSuspend) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose, effectiveSuspend]);

  if (!open || typeof document === "undefined") return null;

  const handleAcceptSuggestion = (suggested: string) => {
    onQueryChange(suggested);
    saveRecentSearch(suggested);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleSelectRecent = (term: string) => {
    onQueryChange(term);
    saveRecentSearch(term);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleRowSelect = (
    product: InventoryProduct,
    triggerEl?: HTMLElement | null,
  ) => {
    if (query.trim().length > 0 && totalCount > 0) {
      saveRecentSearch(query);
    }
    onSelectProduct(product, triggerEl);
  };

  const handleSubmitViewAll = () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    if (totalCount > 0) saveRecentSearch(trimmed);
    onViewAllResults(trimmed);
  };

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-40 flex items-start justify-center bg-[#142338]/45 md:items-start md:px-4 md:pt-[8vh]"
        onClick={() => {
          if (!suspendDismiss) onClose();
        }}
        role="presentation"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Global product search"
          data-testid="global-search-overlay"
          onClick={(e) => e.stopPropagation()}
          className="flex h-[100dvh] w-full flex-col bg-surface pt-[env(safe-area-inset-top)] md:h-auto md:max-h-[82dvh] md:max-w-2xl md:overflow-hidden md:rounded-2xl md:border md:border-edge-subtle md:pt-0 md:shadow-xl"
        >
          {/* Top search bar header */}
          <div className="flex shrink-0 flex-col border-b border-edge-subtle bg-surface px-3 py-2.5 md:px-4 md:py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="global-search-close"
                aria-label="Close global search"
                onClick={onClose}
                className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-secondary transition-colors duration-100 hover:bg-bg-subtle hover:text-fg-primary active:bg-bg-muted"
              >
                <ArrowLeft
                  size={20}
                  strokeWidth={2}
                  aria-hidden="true"
                  className="md:hidden"
                />
                <X
                  size={20}
                  strokeWidth={2}
                  aria-hidden="true"
                  className="hidden md:block"
                />
              </button>

              <SearchInput
                inputRef={inputRef}
                value={query}
                onChange={onQueryChange}
                onClear={() =>
                  requestAnimationFrame(() => inputRef.current?.focus())
                }
                placeholder="Search products by name, SKU or keyword"
                aria-label="Search products by name, SKU or keyword"
                data-testid="global-search-input"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="search"
                inputClassName="text-[16px]"
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    if (visibleResults.length > 0) {
                      e.preventDefault();
                      setActiveIndex((prev) =>
                        prev < visibleResults.length - 1 ? prev + 1 : 0,
                      );
                    }
                  } else if (e.key === "ArrowUp") {
                    if (visibleResults.length > 0) {
                      e.preventDefault();
                      setActiveIndex((prev) =>
                        prev > 0 ? prev - 1 : visibleResults.length - 1,
                      );
                    }
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    if (activeIndex >= 0 && visibleResults[activeIndex]) {
                      handleRowSelect(visibleResults[activeIndex]!);
                    } else if (query.trim().length > 0 && totalCount > 0) {
                      saveRecentSearch(query);
                      e.currentTarget.blur();
                    }
                  }
                }}
                className="min-w-0 flex-1"
              />
            </div>

            {isSearching && (
              <div className="pl-[52px]">
                <SearchSuggestion
                  query={query}
                  matchMode={matchMode}
                  suggestion={suggestion}
                  onAcceptSuggestion={handleAcceptSuggestion}
                />
              </div>
            )}
          </div>

          {/* Body: Recent Searches / Results / Empty */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {!isSearching ? (
              recentSearches.length > 0 ? (
                <div data-testid="global-search-recent">
                  <div className="flex min-h-[40px] items-center justify-between border-b border-edge-subtle bg-surface-subtle px-4 py-1">
                    <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-secondary">
                      Recent Searches
                    </span>
                    <button
                      type="button"
                      data-testid="global-search-clear-recent"
                      onClick={() => setConfirmClearOpen(true)}
                      className="ds-focus-ring inline-flex min-h-[34px] items-center rounded-md px-2 text-[12px] font-semibold text-fg-brand hover:bg-brand-primary-soft"
                    >
                      Clear all
                    </button>
                  </div>
                  <ul>
                    {recentSearches.slice(0, 5).map((term) => (
                      <RecentSearchItem
                        key={term.toLowerCase()}
                        query={term}
                        onSelect={handleSelectRecent}
                        onRemove={removeRecentSearch}
                      />
                    ))}
                  </ul>
                </div>
              ) : (
                <div
                  data-testid="global-search-idle"
                  className="flex flex-col items-center gap-2 px-6 py-12 text-center"
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-bg-subtle text-fg-muted"
                  >
                    <Search size={20} strokeWidth={1.8} />
                  </span>
                  <p className="text-[15px] font-semibold text-fg-primary">
                    Search any product
                  </p>
                  <p className="max-w-xs text-[13px] leading-5 text-fg-secondary">
                    Type a product name, SKU, measurement, or keyword to check
                    stock and prices without losing your current work.
                  </p>
                </div>
              )
            ) : totalCount === 0 ? (
              <div
                data-testid="global-search-empty"
                className="flex flex-col items-center gap-3 px-6 py-12 text-center"
              >
                <span
                  aria-hidden="true"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-bg-subtle text-fg-muted"
                >
                  <SearchX size={20} strokeWidth={1.8} />
                </span>
                <div className="flex flex-col gap-1">
                  <p className="text-[15px] font-semibold text-fg-primary">
                    No products found
                  </p>
                  <p className="text-[13px] leading-5 text-fg-secondary">
                    Try another name, SKU or keyword.
                  </p>
                </div>
                <Button
                  variant="outline"
                  data-testid="global-search-clear-button"
                  onClick={() => {
                    onQueryChange("");
                    requestAnimationFrame(() => inputRef.current?.focus());
                  }}
                >
                  Clear Search
                </Button>
              </div>
            ) : (
              <div className="flex flex-col">
                <div className="flex items-center justify-between border-b border-edge-subtle bg-surface-subtle px-4 py-1.5 text-[12px]">
                  <span
                    data-testid="global-search-count"
                    className="ds-numeric font-medium text-fg-secondary"
                  >
                    {resultCountLabel}
                  </span>
                  <span className="hidden text-fg-muted sm:inline">
                    ↑↓ to navigate · Enter to preview
                  </span>
                </div>

                <div role="listbox" aria-label="Search results">
                  {visibleResults.map((product, idx) => (
                    <GlobalSearchResultRow
                      key={product.sku}
                      id={`global-search-opt-${idx}`}
                      product={product}
                      highlightQuery={highlightQuery}
                      isActive={activeIndex === idx}
                      onSelect={handleRowSelect}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sticky footer: View all X results */}
          {isSearching && totalCount > 0 && (
            <div className="shrink-0 border-t border-edge-subtle bg-surface px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2.5 md:pb-3">
              <Button
                variant="primary"
                fullWidth
                data-testid="global-search-view-all"
                trailingIcon={<ArrowRight aria-hidden="true" />}
                onClick={handleSubmitViewAll}
              >
                {`View all ${totalCount.toLocaleString("en-IN")} ${totalCount === 1 ? "result" : "results"}`}
              </Button>
            </div>
          )}
        </div>
      </div>
      {confirmClearOpen && (
        <BottomSheet
          open={confirmClearOpen}
          title="Clear recent searches?"
          onClose={() => setConfirmClearOpen(false)}
        >
          <div
            data-testid="global-clear-recent-dialog"
            className="flex flex-col gap-4"
          >
            <p className="text-[14px] leading-5 text-fg-secondary">
              This will remove your recent product searches from this device.
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                variant="outline"
                fullWidth
                data-testid="global-clear-recent-cancel"
                onClick={() => setConfirmClearOpen(false)}
                className="sm:w-auto"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                fullWidth
                data-testid="global-clear-recent-confirm"
                onClick={() => {
                  clearAllRecentSearches();
                  setConfirmClearOpen(false);
                }}
                className="sm:w-auto"
              >
                Clear all
              </Button>
            </div>
          </div>
        </BottomSheet>
      )}
    </>,
    document.body,
  );
}
