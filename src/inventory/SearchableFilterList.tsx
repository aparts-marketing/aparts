import { Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { FilterOption } from "./FilterOption";
import type { FilterOptionItem } from "./productFilterEngine";

export interface SearchableFilterListProps {
  options: readonly FilterOptionItem[];
  selectedValues: readonly string[];
  onToggle: (value: string) => void;
  searchPlaceholder?: string;
  /** Show inline search input only when option count meets or exceeds this threshold. */
  searchThreshold?: number;
  emptyText?: string;
  testIdPrefix?: string;
}

/**
 * Reusable multi-select filter list (Phase 06.3) used for Brands, Models &
 * Compatibility, and any long attribute list. Displays selected items first and
 * adds a lightweight local search input when the list is long.
 */
export function SearchableFilterList({
  options,
  selectedValues,
  onToggle,
  searchPlaceholder = "Search options...",
  searchThreshold = 6,
  emptyText = "No matching options",
  testIdPrefix = "filter-option",
}: SearchableFilterListProps) {
  const [query, setQuery] = useState("");
  const showSearch = options.length >= searchThreshold;
  const selectedSet = useMemo(() => new Set(selectedValues), [selectedValues]);

  const displayed = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = needle
      ? options.filter((o) => o.label.toLowerCase().includes(needle))
      : options;

    // Display selected items first while keeping stable alphabetical order within each group.
    const picked: FilterOptionItem[] = [];
    const rest: FilterOptionItem[] = [];
    for (let i = 0; i < filtered.length; i++) {
      const item = filtered[i]!;
      if (selectedSet.has(item.value)) picked.push(item);
      else rest.push(item);
    }
    return [...picked, ...rest];
  }, [options, query, selectedSet]);

  return (
    <div className="flex flex-col gap-2">
      {showSearch && (
        <div className="flex min-h-[40px] items-center gap-2 rounded-lg border border-edge-default bg-surface-subtle px-2.5 focus-within:border-edge-focus focus-within:bg-surface">
          <Search
            size={15}
            strokeWidth={2}
            aria-hidden="true"
            className="shrink-0 text-fg-muted"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="min-h-[38px] w-full min-w-0 bg-transparent text-[14px] text-fg-primary placeholder:text-fg-muted focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear filter search"
              onClick={() => setQuery("")}
              className="ds-focus-ring inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-fg-muted hover:text-fg-primary"
            >
              <X size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {displayed.length === 0 ? (
        <p className="px-2 py-3 text-[13px] text-fg-muted">{emptyText}</p>
      ) : (
        <div className="flex max-h-[240px] flex-col gap-0.5 overflow-y-auto overscroll-contain">
          {displayed.map((option) => (
            <FilterOption
              key={option.value}
              label={option.label}
              count={option.count}
              selected={selectedSet.has(option.value)}
              onToggle={() => onToggle(option.value)}
              testId={`${testIdPrefix}-${option.value.replace(/[^a-z0-9]+/gi, "-")}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
