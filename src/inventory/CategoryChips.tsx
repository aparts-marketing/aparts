import type { InventoryCategory } from "./inventoryData";

export interface CategoryChipsProps {
  categories: readonly InventoryCategory[];
  selected?: InventoryCategory;
  /** Optional multi-selected category values synchronized with InventoryFilterSheet. */
  selectedCategories?: readonly string[];
  counts?: Partial<Record<InventoryCategory, number>>;
  onSelect: (category: InventoryCategory) => void;
}

/**
 * Horizontally scrollable single-line category filter chips.
 * Uses negative horizontal margin bleed on mobile so chips scroll smoothly
 * edge-to-edge without causing horizontal overflow on the whole page.
 */
export function CategoryChips({
  categories,
  selected = "All",
  selectedCategories,
  onSelect,
}: CategoryChipsProps) {
  return (
    <div
      role="group"
      aria-label="Filter by category"
      data-testid="inventory-category-chips"
      className="-mx-4 flex flex-nowrap items-center gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden"
    >
      {categories.map((category) => {
        const isSelected = selectedCategories
          ? category === "All"
            ? selectedCategories.length === 0
            : selectedCategories.includes(category)
          : category === selected;
        return (
          <button
            key={category}
            type="button"
            data-testid={`category-chip-${category.toLowerCase().replace(/\s+/g, "-")}`}
            aria-pressed={isSelected}
            onClick={() => onSelect(category)}
            className={[
              "ds-focus-ring inline-flex min-h-touch shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-[13px] font-semibold leading-none transition-colors duration-100 motion-reduce:transition-none",
              isSelected
                ? "border-brand-primary bg-brand-primary text-fg-inverse shadow-xs"
                : "border-edge-default bg-surface text-fg-secondary hover:border-edge-strong hover:bg-surface-subtle hover:text-fg-primary active:bg-bg-subtle",
            ].join(" ")}
          >
            {category}
          </button>
        );
      })}
    </div>
  );
}
