import { ChevronDown, X } from "lucide-react";
import { useId, useState } from "react";
import type { ProductSubcategory } from "./categoryData";
import { SearchableSelectionSheet } from "./SearchableSelectionSheet";

export interface SubcategorySelectorProps {
  subcategories: readonly ProductSubcategory[];
  selectedSubcategoryId: string | null;
  selectedSubcategory?: ProductSubcategory;
  disabled: boolean;
  /** Optional inline "+ Add Subcategory" callback for authorized users. */
  onAddSubcategory?: () => void;
  onSelect: (subcategoryId: string) => void;
  onClear: () => void;
}

/**
 * Optional dependent Subcategory picker.
 *
 * - Disabled until a parent category is selected.
 * - Shows "No subcategories available." when the selected category has none.
 * - Never allows invalid parent-child combinations.
 */
export function SubcategorySelector({
  subcategories,
  selectedSubcategoryId,
  selectedSubcategory,
  disabled,
  onAddSubcategory,
  onSelect,
  onClear,
}: SubcategorySelectorProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const labelId = useId();
  const triggerId = useId();

  const displayName = selectedSubcategory?.name ?? null;
  const noSubcategories = !disabled && subcategories.length === 0;

  return (
    <div className="flex w-full flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          id={labelId}
          htmlFor={triggerId}
          className={[
            "text-[14px] font-semibold leading-5",
            disabled ? "text-fg-muted" : "text-fg-primary",
          ].join(" ")}
        >
          Subcategory
        </label>
        <span className="text-[12px] leading-4 text-fg-muted">Optional</span>
      </div>

      <div className="relative flex w-full items-center">
        <button
          id={triggerId}
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={sheetOpen}
          aria-labelledby={`${labelId} ${triggerId}`}
          data-testid="subcategory-selector-trigger"
          onClick={() => setSheetOpen(true)}
          className={[
            "ds-focus-ring flex min-h-touch w-full items-center justify-between gap-2 rounded-md border py-2 pl-3 text-left transition-colors duration-150",
            disabled
              ? "cursor-not-allowed border-edge-subtle bg-surface-disabled pr-3 text-fg-disabled"
              : [
                  "border-edge-default bg-surface hover:border-edge-strong active:bg-surface-subtle",
                  displayName ? "pr-12" : "pr-3",
                ].join(" "),
          ].join(" ")}
        >
          <span
            data-testid="subcategory-selector-value"
            className={[
              "min-w-0 flex-1 truncate text-[16px] leading-[22px]",
              disabled
                ? "text-fg-disabled"
                : displayName
                  ? "text-fg-primary"
                  : "text-fg-muted",
            ].join(" ")}
          >
            {displayName ?? "Select subcategory"}
          </span>

          {!displayName && (
            <ChevronDown
              size={18}
              strokeWidth={1.9}
              aria-hidden="true"
              className={[
                "shrink-0",
                disabled ? "text-fg-disabled" : "text-fg-muted",
              ].join(" ")}
            />
          )}
        </button>

        {!disabled && displayName && (
          <button
            type="button"
            aria-label="Clear subcategory"
            data-testid="subcategory-selector-clear"
            onClick={onClear}
            className="ds-focus-ring absolute right-0 inline-flex h-touch w-touch items-center justify-center rounded-r-md text-fg-muted transition-colors duration-100 hover:text-fg-primary active:bg-bg-subtle"
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
      </div>

      {disabled ? (
        <p
          data-testid="subcategory-helper"
          className="text-[12px] leading-[17px] text-fg-muted"
        >
          Select a category first to view subcategories.
        </p>
      ) : (
        noSubcategories && (
          <p
            data-testid="subcategory-empty-message"
            className="text-[12px] leading-[17px] text-fg-secondary"
          >
            No subcategories available.
          </p>
        )
      )}

      <SearchableSelectionSheet
        open={sheetOpen && !disabled}
        title="Select Subcategory"
        searchPlaceholder="Search subcategories"
        options={subcategories}
        selectedId={selectedSubcategoryId}
        emptyMessage="No subcategories available."
        noSearchMatchesMessage="No matching subcategories found."
        clearLabel="Clear subcategory"
        testId="subcategory-selector-sheet"
        footerAction={
          onAddSubcategory
            ? {
                label: "Add Subcategory",
                testId: "subcategory-selector-add-btn",
                onClick: onAddSubcategory,
              }
            : undefined
        }
        onSelect={onSelect}
        onClear={onClear}
        onClose={() => setSheetOpen(false)}
      />
    </div>
  );
}
