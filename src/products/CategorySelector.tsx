import { ChevronDown, X } from "lucide-react";
import { useId, useState } from "react";
import type { ProductCategory } from "./categoryData";
import { SearchableSelectionSheet } from "./SearchableSelectionSheet";

export interface CategorySelectorProps {
  categories: readonly ProductCategory[];
  selectedCategoryId: string | null;
  selectedCategory?: ProductCategory;
  onSelect: (categoryId: string) => void;
  onClear: () => void;
}

/**
 * Optional single-select Category picker using a searchable mobile bottom sheet.
 * Loads categories dynamically from props (never hardcoded inside the component).
 */
export function CategorySelector({
  categories,
  selectedCategoryId,
  selectedCategory,
  onSelect,
  onClear,
}: CategorySelectorProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const labelId = useId();
  const triggerId = useId();

  const displayName = selectedCategory?.name ?? null;

  return (
    <div className="flex w-full flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          id={labelId}
          htmlFor={triggerId}
          className="text-[14px] font-semibold leading-5 text-fg-primary"
        >
          Category
        </label>
        <span className="text-[12px] leading-4 text-fg-muted">Optional</span>
      </div>

      <div className="relative flex w-full items-center">
        <button
          id={triggerId}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={sheetOpen}
          aria-labelledby={`${labelId} ${triggerId}`}
          data-testid="category-selector-trigger"
          onClick={() => setSheetOpen(true)}
          className={[
            "ds-focus-ring flex min-h-touch w-full items-center justify-between gap-2 rounded-md border border-edge-default bg-surface py-2 pl-3 text-left transition-colors duration-150 hover:border-edge-strong active:bg-surface-subtle",
            displayName ? "pr-12" : "pr-3",
          ].join(" ")}
        >
          <span
            data-testid="category-selector-value"
            className={[
              "min-w-0 flex-1 truncate text-[16px] leading-[22px]",
              displayName ? "text-fg-primary" : "text-fg-muted",
            ].join(" ")}
          >
            {displayName ?? "Select category"}
          </span>

          {!displayName && (
            <ChevronDown
              size={18}
              strokeWidth={1.9}
              aria-hidden="true"
              className="shrink-0 text-fg-muted"
            />
          )}
        </button>

        {displayName && (
          <button
            type="button"
            aria-label="Clear category"
            data-testid="category-selector-clear"
            onClick={onClear}
            className="ds-focus-ring absolute right-0 inline-flex h-touch w-touch items-center justify-center rounded-r-md text-fg-muted transition-colors duration-100 hover:text-fg-primary active:bg-bg-subtle"
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
      </div>

      <SearchableSelectionSheet
        open={sheetOpen}
        title="Select Category"
        searchPlaceholder="Search categories"
        options={categories}
        selectedId={selectedCategoryId}
        emptyMessage="No categories available."
        noSearchMatchesMessage="No matching categories found."
        clearLabel="Clear category"
        testId="category-selector-sheet"
        onSelect={onSelect}
        onClear={onClear}
        onClose={() => setSheetOpen(false)}
      />
    </div>
  );
}
