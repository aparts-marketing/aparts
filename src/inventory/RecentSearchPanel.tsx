import { useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "../design-system/components";
import { BottomSheet } from "../layout/Overlay";
import { INITIAL_RECENT_SEARCHES_VISIBLE } from "./recentSearches";
import { RecentSearchItem } from "./RecentSearchItem";

export interface RecentSearchPanelProps {
  open: boolean;
  searches: readonly string[];
  onSelect: (query: string) => void;
  onRemove: (query: string) => void;
  onClearAll: () => void;
  onRequestConfirmChange?: (confirmOpen: boolean) => void;
}

/**
 * Compact mobile-first Recent Searches panel (Phase 06.2).
 *
 * - Visible only when the search input is focused, empty, and has saved entries
 * - Shows up to 5 entries initially with an optional "Show more" toggle
 * - Includes an independent remove button per entry and a confirmed "Clear all"
 *   dialog that only clears `aparts.inventory.recentSearches`
 */
export function RecentSearchPanel({
  open,
  searches,
  onSelect,
  onRemove,
  onClearAll,
  onRequestConfirmChange,
}: RecentSearchPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const setConfirm = (next: boolean) => {
    setConfirmOpen(next);
    onRequestConfirmChange?.(next);
  };

  const showPanel = open && searches.length > 0;
  const visibleSearches = expanded
    ? searches
    : searches.slice(0, INITIAL_RECENT_SEARCHES_VISIBLE);
  const hiddenCount = Math.max(0, searches.length - visibleSearches.length);

  return (
    <>
      {showPanel && (
        <div
          data-testid="recent-search-panel"
          role="region"
          aria-label="Recent Searches"
          className="absolute left-0 right-0 top-full z-[30] mt-1.5 overflow-hidden rounded-xl border border-edge-default bg-surface shadow-md"
        >
          <div className="flex min-h-[40px] items-center justify-between gap-2 border-b border-edge-subtle bg-surface-subtle px-3 py-1">
            <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-secondary">
              Recent Searches
            </span>
            <button
              type="button"
              data-testid="recent-search-clear-all"
              onMouseDown={(e) => e.preventDefault()}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => setConfirm(true)}
              className="ds-focus-ring inline-flex min-h-[36px] items-center rounded-md px-2 text-[12px] font-semibold text-fg-brand transition-colors duration-100 hover:bg-brand-primary-soft active:bg-brand-primary-soft"
            >
              Clear all
            </button>
          </div>

          <ul className="max-h-[320px] overflow-y-auto overscroll-contain">
            {visibleSearches.map((item) => (
              <RecentSearchItem
                key={item.toLowerCase()}
                query={item}
                onSelect={onSelect}
                onRemove={onRemove}
              />
            ))}
          </ul>

          {searches.length > INITIAL_RECENT_SEARCHES_VISIBLE && (
            <div className="border-t border-edge-subtle bg-surface px-2 py-1">
              <button
                type="button"
                data-testid="recent-search-toggle-more"
                onMouseDown={(e) => e.preventDefault()}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => setExpanded((prev) => !prev)}
                className="ds-focus-ring flex min-h-[40px] w-full items-center justify-center rounded-md text-[13px] font-medium text-fg-brand transition-colors duration-100 hover:bg-brand-primary-soft active:bg-brand-primary-soft"
              >
                {expanded ? "Show less" : `Show more (${hiddenCount})`}
              </button>
            </div>
          )}
        </div>
      )}

      {confirmOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <BottomSheet
            open={confirmOpen}
            title="Clear recent searches?"
            onClose={() => setConfirm(false)}
          >
            <div
              data-testid="clear-recent-searches-dialog"
              className="flex flex-col gap-4"
            >
              <p className="text-[14px] leading-5 text-fg-secondary">
                This will remove your recent product searches from this device.
              </p>

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button
                  variant="outline"
                  fullWidth
                  data-testid="clear-recent-searches-cancel"
                  onClick={() => setConfirm(false)}
                  className="sm:w-auto"
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  fullWidth
                  data-testid="clear-recent-searches-confirm"
                  onClick={() => {
                    onClearAll();
                    setExpanded(false);
                    setConfirm(false);
                  }}
                  className="sm:w-auto"
                >
                  Clear all
                </Button>
              </div>
            </div>
          </BottomSheet>,
          document.body,
        )}
    </>
  );
}
