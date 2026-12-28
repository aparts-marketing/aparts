import { Check, Plus, SearchX, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SearchInput } from "../design-system/components";
import { filterSelectableItems } from "./categoryData";

export interface SelectionSheetOption {
  id: string;
  name: string;
}

export interface SelectionSheetFooterAction {
  label: string;
  onClick: () => void;
  testId?: string;
}

export interface SearchableSelectionSheetProps {
  open: boolean;
  title: string;
  searchPlaceholder: string;
  options: readonly SelectionSheetOption[];
  selectedId: string | null;
  emptyMessage?: string;
  noSearchMatchesMessage?: string;
  clearLabel?: string;
  testId?: string;
  /** Optional inline creation CTA shown inside the sheet footer (e.g. "+ Add Subcategory"). */
  footerAction?: SelectionSheetFooterAction;
  onSelect: (id: string) => void;
  onClear: () => void;
  onClose: () => void;
}

/**
 * Reusable mobile-friendly searchable bottom sheet (centered dialog on
 * tablet/desktop) for single-selection fields (Category, Subcategory).
 *
 * - Renders via portal into document.body to stay above sticky headers & action bars.
 * - Pushes a lightweight history entry so Android / Browser Back closes the
 *   sheet first without triggering the form's Discard Changes warning.
 * - Preserves `window.history.state` (including React Router's `usr` guard token).
 * - Does not auto-focus the search input on narrow mobile screens so the
 *   virtual keyboard doesn't obscure options prematurely.
 */
export function SearchableSelectionSheet({
  open,
  title,
  searchPlaceholder,
  options,
  selectedId,
  emptyMessage = "No options available.",
  noSearchMatchesMessage = "No matching options found.",
  clearLabel = "Clear selection",
  testId,
  footerAction,
  onSelect,
  onClear,
  onClose,
}: SearchableSelectionSheetProps) {
  const [query, setQuery] = useState("");
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const pushedHistoryRef = useRef(false);
  const closedByPopStateRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const filteredOptions = useMemo(
    () => filterSelectableItems(options, query),
    [options, query],
  );

  // Reset search query each time the sheet opens.
  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  // Body scroll lock & initial focus on close button (avoids forcing mobile keyboard).
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Escape key closes sheet.
  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open]);

  // Android / Browser Back closes this sheet before touching the underlying form.
  useEffect(() => {
    if (!open) return;
    closedByPopStateRef.current = false;
    window.history.pushState(
      { ...(window.history.state ?? {}), __apartsSelectionSheet: true },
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/40 md:items-center md:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid={testId}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-md md:rounded-2xl"
      >
        {/* Mobile drag handle */}
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-bg-muted md:hidden"
        />

        {/* Sheet header */}
        <div className="flex min-h-[52px] shrink-0 items-center justify-between gap-2 border-b border-edge-subtle px-4 py-2">
          <h2 className="truncate text-[16px] font-semibold leading-[22px] text-fg-primary">
            {title}
          </h2>

          <button
            ref={closeButtonRef}
            type="button"
            aria-label={`Close ${title}`}
            data-testid={testId ? `${testId}-close` : undefined}
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted transition-colors duration-100 hover:bg-bg-subtle hover:text-fg-primary active:bg-bg-muted"
          >
            <X size={20} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>

        {/* Search input (shown when options exist) */}
        {options.length > 0 && (
          <div className="shrink-0 border-b border-edge-subtle px-4 py-3">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              data-testid={testId ? `${testId}-search` : undefined}
              inputClassName="text-[16px]"
            />
          </div>
        )}

        {/* Option list */}
        <div
          role="listbox"
          aria-label={title}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-2"
        >
          {options.length === 0 ? (
            <div
              data-testid={testId ? `${testId}-empty` : undefined}
              className="flex flex-col items-center gap-2 px-4 py-8 text-center"
            >
              <p className="text-[14px] leading-5 text-fg-secondary">
                {emptyMessage}
              </p>
            </div>
          ) : filteredOptions.length === 0 ? (
            <div
              data-testid={testId ? `${testId}-no-matches` : undefined}
              className="flex flex-col items-center gap-2 px-4 py-8 text-center"
            >
              <SearchX
                size={22}
                strokeWidth={1.75}
                aria-hidden="true"
                className="text-fg-muted"
              />
              <p className="text-[14px] leading-5 text-fg-secondary">
                {noSearchMatchesMessage}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-0.5">
              {filteredOptions.map((option) => {
                const isSelected = option.id === selectedId;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-testid={
                      testId ? `${testId}-option-${option.id}` : undefined
                    }
                    onClick={() => {
                      onSelect(option.id);
                      onClose();
                    }}
                    className={[
                      "ds-focus-ring flex min-h-touch w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors duration-100",
                      isSelected
                        ? "bg-brand-primary-soft font-semibold text-fg-brand"
                        : "text-fg-primary hover:bg-surface-subtle active:bg-bg-subtle",
                    ].join(" ")}
                  >
                    <span className="min-w-0 flex-1 break-words text-[15px] leading-5">
                      {option.name}
                    </span>
                    {isSelected && (
                      <Check
                        size={18}
                        strokeWidth={2.5}
                        aria-hidden="true"
                        className="shrink-0 text-fg-brand"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer clear & optional inline add action */}
        <div className="flex shrink-0 flex-col gap-2 border-t border-edge-subtle bg-surface px-4 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:pb-3">
          {footerAction && (
            <button
              type="button"
              data-testid={footerAction.testId}
              onClick={() => {
                onClose();
                footerAction.onClick();
              }}
              className="ds-focus-ring inline-flex min-h-touch w-full items-center justify-center gap-1.5 rounded-md border border-brand-primary bg-brand-primary-soft/60 px-4 text-[14px] font-semibold text-brand-primary transition-colors duration-100 hover:bg-brand-primary-soft active:bg-brand-primary-soft"
            >
              <Plus size={17} strokeWidth={2.2} aria-hidden="true" />
              <span>{footerAction.label}</span>
            </button>
          )}
          {selectedId ? (
            <button
              type="button"
              data-testid={testId ? `${testId}-clear` : undefined}
              onClick={() => {
                onClear();
                onClose();
              }}
              className="ds-focus-ring inline-flex min-h-touch w-full items-center justify-center rounded-md border border-edge-default bg-surface px-4 text-[14px] font-semibold text-fg-secondary transition-colors duration-100 hover:bg-surface-subtle hover:text-fg-primary active:bg-bg-subtle"
            >
              {clearLabel}
            </button>
          ) : (
            !footerAction && (
              <p className="py-1 text-center text-[12px] leading-4 text-fg-muted">
                Optional — you can also leave this unselected.
              </p>
            )
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
