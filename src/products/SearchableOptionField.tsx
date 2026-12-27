import { Check, ChevronDown, Plus, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SearchInput } from "../design-system/components";
import { normalizeSearchText } from "../inventory/productSearch";

export interface SearchableOptionFieldProps {
  label: string;
  placeholder: string;
  searchPlaceholder: string;
  options: readonly string[];
  value: string;
  allowCustom?: boolean;
  customLabelPrefix?: string;
  testId?: string;
  onChange: (value: string) => void;
}

/**
 * Reusable searchable bottom-sheet selector supporting optional temporary
 * custom value entry (preventing case/whitespace duplicates).
 * History-backed so Android / Browser Back closes the sheet first.
 */
export function SearchableOptionField({
  label,
  placeholder,
  searchPlaceholder,
  options,
  value,
  allowCustom = false,
  customLabelPrefix = "Use",
  testId,
  onChange,
}: SearchableOptionFieldProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const labelId = useId();
  const triggerId = useId();
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const pushedHistoryRef = useRef(false);
  const closedByPopStateRef = useRef(false);

  const normalizedQuery = normalizeSearchText(query);
  const filteredOptions = useMemo(() => {
    if (!normalizedQuery) return [...options];
    return options.filter((opt) =>
      normalizeSearchText(opt).includes(normalizedQuery),
    );
  }, [normalizedQuery, options]);

  const trimmedQuery = query.trim();
  const exactExisting = useMemo(() => {
    if (!normalizedQuery) return false;
    return options.some((opt) => normalizeSearchText(opt) === normalizedQuery);
  }, [normalizedQuery, options]);

  const canAddCustom = allowCustom && trimmedQuery.length > 0 && !exactExisting;

  useEffect(() => {
    if (open) {
      setQuery("");
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      closeRef.current?.focus({ preventScroll: true });
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open]);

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
      setOpen(false);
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

  return (
    <div className="flex w-full flex-col gap-1.5">
      <label
        id={labelId}
        htmlFor={triggerId}
        className="text-[13px] font-semibold leading-[18px] text-fg-primary"
      >
        {label}
      </label>

      <div className="relative flex w-full items-center">
        <button
          id={triggerId}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-labelledby={`${labelId} ${triggerId}`}
          data-testid={testId ? `${testId}-trigger` : undefined}
          onClick={() => setOpen(true)}
          className={[
            "ds-focus-ring flex min-h-touch w-full items-center justify-between gap-2 rounded-md border border-edge-default bg-surface py-2 pl-3 text-left transition-colors duration-150 hover:border-edge-strong active:bg-surface-subtle",
            value ? "pr-12" : "pr-3",
          ].join(" ")}
        >
          <span
            data-testid={testId ? `${testId}-value` : undefined}
            className={[
              "min-w-0 flex-1 truncate text-[16px] leading-[22px]",
              value ? "text-fg-primary" : "text-fg-muted",
            ].join(" ")}
          >
            {value || placeholder}
          </span>

          {!value && (
            <ChevronDown
              size={18}
              strokeWidth={1.9}
              aria-hidden="true"
              className="shrink-0 text-fg-muted"
            />
          )}
        </button>

        {value && (
          <button
            type="button"
            aria-label={`Clear ${label}`}
            data-testid={testId ? `${testId}-clear` : undefined}
            onClick={() => onChange("")}
            className="ds-focus-ring absolute right-0 inline-flex h-touch w-touch items-center justify-center rounded-r-md text-fg-muted hover:text-fg-primary"
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
      </div>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/40 md:items-center md:p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Select ${label}`}
              data-testid={testId ? `${testId}-sheet` : undefined}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-md md:rounded-2xl"
            >
              <div
                aria-hidden="true"
                className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-bg-muted md:hidden"
              />

              <div className="flex min-h-[52px] shrink-0 items-center justify-between gap-2 border-b border-edge-subtle px-4 py-2">
                <h2 className="truncate text-[16px] font-semibold leading-[22px] text-fg-primary">
                  Select {label}
                </h2>
                <button
                  ref={closeRef}
                  type="button"
                  aria-label={`Close ${label} selector`}
                  onClick={() => setOpen(false)}
                  className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
                >
                  <X size={20} strokeWidth={1.9} aria-hidden="true" />
                </button>
              </div>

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

              <div
                role="listbox"
                aria-label={label}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-2"
              >
                {canAddCustom && (
                  <button
                    type="button"
                    data-testid={testId ? `${testId}-add-custom` : undefined}
                    onClick={() => {
                      onChange(trimmedQuery);
                      setOpen(false);
                    }}
                    className="ds-focus-ring mb-1.5 flex min-h-touch w-full items-center gap-2 rounded-lg border border-dashed border-brand-primary-border bg-brand-primary-soft/50 px-3 py-2 text-left text-[14px] font-semibold text-fg-brand hover:bg-brand-primary-soft"
                  >
                    <Plus size={17} strokeWidth={2.2} aria-hidden="true" />
                    <span className="min-w-0 truncate">
                      {customLabelPrefix} “{trimmedQuery}”
                    </span>
                  </button>
                )}

                {filteredOptions.length === 0 ? (
                  <p className="px-4 py-6 text-center text-[14px] text-fg-secondary">
                    No matching options found.
                  </p>
                ) : (
                  <div className="flex flex-col gap-0.5">
                    {filteredOptions.map((option) => {
                      const selected =
                        normalizeSearchText(option) ===
                        normalizeSearchText(value);
                      return (
                        <button
                          key={option}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          onClick={() => {
                            onChange(option);
                            setOpen(false);
                          }}
                          className={[
                            "ds-focus-ring flex min-h-touch w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-[15px]",
                            selected
                              ? "bg-brand-primary-soft font-semibold text-fg-brand"
                              : "text-fg-primary hover:bg-surface-subtle",
                          ].join(" ")}
                        >
                          <span className="min-w-0 flex-1 break-words">
                            {option}
                          </span>
                          {selected && (
                            <Check
                              size={17}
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

              {value && (
                <div className="shrink-0 border-t border-edge-subtle px-4 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:pb-3">
                  <button
                    type="button"
                    onClick={() => {
                      onChange("");
                      setOpen(false);
                    }}
                    className="ds-focus-ring inline-flex min-h-touch w-full items-center justify-center rounded-md border border-edge-default bg-surface px-4 text-[14px] font-semibold text-fg-secondary hover:bg-surface-subtle"
                  >
                    Clear {label}
                  </button>
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
