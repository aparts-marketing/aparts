import { FilterChip } from "./FilterChip";
import { FilterSection } from "./FilterSection";
import { SearchableFilterList } from "./SearchableFilterList";
import type {
  DynamicAttributeOptionGroup,
  NumericRangeFilter,
} from "./productFilterEngine";

export interface DynamicAttributeFilterProps {
  groups: readonly DynamicAttributeOptionGroup[];
  selected: Readonly<Record<string, readonly string[]>>;
  numericRanges?: Readonly<Record<string, NumericRangeFilter>>;
  onToggleValue: (attrKey: string, value: string) => void;
  onChangeNumericRange?: (attrKey: string, next: NumericRangeFilter) => void;
}

/**
 * Data-driven custom attribute filter renderer (Phase 06.3 & Phase 08.3).
 *
 * - Renders collapsible sections strictly for filterable attribute groups present
 *   in the active dataset (zero hardcoded per-category React components).
 * - Adds compact Min / Max numeric range inputs for numeric & measurement fields.
 */
export function DynamicAttributeFilter({
  groups,
  selected,
  numericRanges,
  onToggleValue,
  onChangeNumericRange,
}: DynamicAttributeFilterProps) {
  if (groups.length === 0) return null;

  return (
    <>
      {groups.map((group) => {
        const picked = selected[group.key] ?? [];
        const range = numericRanges?.[group.key];
        const hasRange = Boolean(range?.min?.trim() || range?.max?.trim());
        const summaryParts: string[] = [];
        if (picked.length > 0) {
          summaryParts.push(
            picked
              .map((v) => group.options.find((o) => o.value === v)?.label ?? v)
              .join(", "),
          );
        }
        if (hasRange) {
          const unit = group.unit ? ` ${group.unit}` : "";
          if (range?.min?.trim() && range?.max?.trim()) {
            summaryParts.push(`${range.min.trim()}–${range.max.trim()}${unit}`);
          } else if (range?.min?.trim()) {
            summaryParts.push(`≥ ${range.min.trim()}${unit}`);
          } else if (range?.max?.trim()) {
            summaryParts.push(`≤ ${range.max.trim()}${unit}`);
          }
        }
        const safeKey = group.key.replace(/[^a-z0-9]+/gi, "-");

        return (
          <FilterSection
            key={group.key}
            title={group.unit ? `${group.label} (${group.unit})` : group.label}
            selectedCount={picked.length + (hasRange ? 1 : 0)}
            summary={summaryParts.join(", ") || undefined}
            defaultOpen={picked.length > 0 || hasRange}
            testId={`filter-section-custom-${safeKey}`}
          >
            <div className="flex flex-col gap-3">
              {group.isNumeric && onChangeNumericRange && (
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor={`filter-min-${safeKey}`}
                      className="text-[11px] font-medium text-fg-muted"
                    >
                      Min{group.unit ? ` (${group.unit})` : ""}
                    </label>
                    <input
                      id={`filter-min-${safeKey}`}
                      type="text"
                      inputMode="decimal"
                      value={range?.min ?? ""}
                      placeholder="Any"
                      data-testid={`filter-range-min-${safeKey}`}
                      onChange={(e) =>
                        onChangeNumericRange(group.key, {
                          ...range,
                          min: e.target.value,
                        })
                      }
                      className="ds-focus-ring ds-numeric min-h-[40px] w-full rounded-md border border-edge-default bg-surface px-2.5 text-[14px] text-fg-primary placeholder:text-fg-muted"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor={`filter-max-${safeKey}`}
                      className="text-[11px] font-medium text-fg-muted"
                    >
                      Max{group.unit ? ` (${group.unit})` : ""}
                    </label>
                    <input
                      id={`filter-max-${safeKey}`}
                      type="text"
                      inputMode="decimal"
                      value={range?.max ?? ""}
                      placeholder="Any"
                      data-testid={`filter-range-max-${safeKey}`}
                      onChange={(e) =>
                        onChangeNumericRange(group.key, {
                          ...range,
                          max: e.target.value,
                        })
                      }
                      className="ds-focus-ring ds-numeric min-h-[40px] w-full rounded-md border border-edge-default bg-surface px-2.5 text-[14px] text-fg-primary placeholder:text-fg-muted"
                    />
                  </div>
                </div>
              )}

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
            </div>
          </FilterSection>
        );
      })}
    </>
  );
}
