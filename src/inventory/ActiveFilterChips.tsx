import { FilterChip } from "./FilterChip";
import type { ActiveFilterChip } from "./productFilterEngine";

export interface ActiveFilterChipsProps {
  chips: readonly ActiveFilterChip[];
  onRemoveChip: (chip: ActiveFilterChip) => void;
  onClearAll: () => void;
}

/**
 * Compact horizontally scrollable active filter chips bar rendered below the
 * Inventory search area (Phase 06.3). Allows removing individual filters
 * immediately or clearing all filters while preserving search query.
 */
export function ActiveFilterChips({
  chips,
  onRemoveChip,
  onClearAll,
}: ActiveFilterChipsProps) {
  if (chips.length === 0) return null;

  return (
    <div
      role="region"
      aria-label="Active filters"
      data-testid="active-filter-chips"
      className="-mx-4 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden"
    >
      {chips.map((chip) => (
        <FilterChip
          key={chip.id}
          label={chip.label}
          removable
          onClick={() => onRemoveChip(chip)}
          testId={`active-filter-chip-${chip.group}-${chip.value.replace(/[^a-z0-9]+/gi, "-")}`}
          ariaLabel={`Remove ${chip.label} filter`}
        />
      ))}

      <button
        type="button"
        data-testid="active-filters-clear-all"
        onClick={onClearAll}
        className="ds-focus-ring inline-flex min-h-[34px] shrink-0 items-center whitespace-nowrap rounded-full px-2.5 text-[12px] font-semibold text-fg-brand transition-colors duration-100 hover:bg-brand-primary-soft active:bg-brand-primary-soft"
      >
        Clear Filters
      </button>
    </div>
  );
}
