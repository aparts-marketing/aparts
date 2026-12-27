import { FilterChip } from "./FilterChip";
import { FilterSection } from "./FilterSection";
import { SearchableFilterList } from "./SearchableFilterList";
import type { DynamicAttributeOptionGroup } from "./productFilterEngine";

export interface DynamicAttributeFilterProps {
  groups: readonly DynamicAttributeOptionGroup[];
  selected: Readonly<Record<string, readonly string[]>>;
  onToggleValue: (attrKey: string, value: string) => void;
}

/**
 * Data-driven custom attribute filter renderer (Phase 06.3).
 *
 * Renders collapsible sections strictly for attribute groups that actually
 * exist in the active dataset — zero hardcoded per-category React components
 * and zero empty sections.
 */
export function DynamicAttributeFilter({
  groups,
  selected,
  onToggleValue,
}: DynamicAttributeFilterProps) {
  if (groups.length === 0) return null;

  return (
    <>
      {groups.map((group) => {
        const picked = selected[group.key] ?? [];
        const pickedLabels = picked
          .map((v) => group.options.find((o) => o.value === v)?.label ?? v)
          .join(", ");

        return (
          <FilterSection
            key={group.key}
            title={group.label}
            selectedCount={picked.length}
            summary={pickedLabels || undefined}
            defaultOpen={picked.length > 0}
            testId={`filter-section-custom-${group.key.replace(/[^a-z0-9]+/gi, "-")}`}
          >
            {group.options.length >= 6 ? (
              <SearchableFilterList
                options={group.options}
                selectedValues={picked}
                onToggle={(val) => onToggleValue(group.key, val)}
                searchPlaceholder={`Search ${group.label.toLowerCase()}...`}
                testIdPrefix={`filter-custom-${group.key}`}
              />
            ) : (
              <div className="flex flex-wrap gap-2">
                {group.options.map((opt) => (
                  <FilterChip
                    key={opt.value}
                    label={`${opt.label} (${opt.count})`}
                    selected={picked.includes(opt.value)}
                    onClick={() => onToggleValue(group.key, opt.value)}
                    testId={`filter-custom-${group.key}-${opt.value.replace(/[^a-z0-9]+/gi, "-")}`}
                  />
                ))}
              </div>
            )}
          </FilterSection>
        );
      })}
    </>
  );
}
