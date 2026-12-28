import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Button } from "../design-system/components";
import type { ManualStockLevel } from "../home/stockAlerts";
import { DynamicAttributeFilter } from "./DynamicAttributeFilter";
import { FilterChip } from "./FilterChip";
import { FilterOption } from "./FilterOption";
import { FilterSection } from "./FilterSection";
import {
  formatFilterApplyLabel,
  hasAnyActiveFilters,
  STOCK_STATUS_FILTER_LABELS,
  type ExtractedFilterOptions,
  type FilterOptionItem,
  type InventoryFilterState,
  type NumericRangeFilter,
  type StockStatusFilterValue,
  type StockTrackingFilterValue,
} from "./productFilterEngine";
import { SearchableFilterList } from "./SearchableFilterList";
import { StockStatusFilter } from "./StockStatusFilter";

export interface InventoryFilterSheetProps {
  open: boolean;
  draft: InventoryFilterState;
  options: ExtractedFilterOptions;
  previewCount: number;
  onCancel: () => void;
  onApply: () => void;
  onResetDraft: () => void;
  onToggleCategory: (category: string) => void;
  onToggleSubcategory: (value: string) => void;
  onToggleBrand: (value: string) => void;
  onToggleModel: (value: string) => void;
  onToggleCapacity: (value: string) => void;
  onToggleSize: (value: string) => void;
  onToggleMaterial: (value: string) => void;
  onToggleCustomAttribute: (attrKey: string, value: string) => void;
  onChangeNumericRange?: (attrKey: string, range: NumericRangeFilter) => void;
  onToggleStockStatus: (status: StockStatusFilterValue) => void;
  onClearStockStatuses: () => void;
  onChangeTrackingType: (tracking: StockTrackingFilterValue) => void;
  onToggleManualLevel: (level: ManualStockLevel) => void;
}

function summarizeSelected(
  selected: readonly string[],
  options: readonly FilterOptionItem[],
): string | undefined {
  if (selected.length === 0) return undefined;
  return selected
    .map((v) => options.find((o) => o.value === v)?.label ?? v)
    .join(", ");
}

/**
 * Responsive Advanced Product Filter overlay (Phase 06.3):
 * - Mobile (< 768px): Bottom sheet up to 90dvh with drag handle & safe-area footer
 * - Tablet/Desktop (>= 768px): Accessible right-hand side drawer preserving left sidebar
 * - Separate draft state: Reset All requires Apply; Close/Cancel/Escape/Back/backdrop
 *   all discard unconfirmed changes.
 */
export function InventoryFilterSheet({
  open,
  draft,
  options,
  previewCount,
  onCancel,
  onApply,
  onResetDraft,
  onToggleCategory,
  onToggleSubcategory,
  onToggleBrand,
  onToggleModel,
  onToggleCapacity,
  onToggleSize,
  onToggleMaterial,
  onToggleCustomAttribute,
  onChangeNumericRange,
  onToggleStockStatus,
  onClearStockStatuses,
  onChangeTrackingType,
  onToggleManualLevel,
}: InventoryFilterSheetProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const pushedHistoryRef = useRef(false);
  const closedByPopStateRef = useRef(false);

  // Body scroll lock while filter sheet/drawer is open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Escape key behaves like Cancel
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onCancel]);

  // Android/Browser Back button behaves like Cancel
  useEffect(() => {
    if (!open) return;
    closedByPopStateRef.current = false;
    window.history.pushState(
      { ...(window.history.state ?? {}), __apartsFilterSheet: true },
      "",
    );
    pushedHistoryRef.current = true;

    const handlePop = () => {
      if (!pushedHistoryRef.current) return;
      pushedHistoryRef.current = false;
      closedByPopStateRef.current = true;
      onCancel();
    };
    window.addEventListener("popstate", handlePop);

    return () => {
      window.removeEventListener("popstate", handlePop);
      if (pushedHistoryRef.current && !closedByPopStateRef.current) {
        pushedHistoryRef.current = false;
        window.history.back();
      }
    };
  }, [open, onCancel]);

  if (!open || typeof document === "undefined") return null;

  const draftHasFilters = hasAnyActiveFilters(draft);
  const stockSummaryParts: string[] = [];
  if (draft.stockAlertsOnly) stockSummaryParts.push("Stock Alerts");
  for (const s of draft.stockStatuses) {
    stockSummaryParts.push(STOCK_STATUS_FILTER_LABELS[s]);
  }
  if (draft.trackingType === "counted") {
    stockSummaryParts.push("Counted Stock");
  } else if (draft.trackingType === "manual") {
    stockSummaryParts.push(
      draft.manualLevels.length > 0
        ? `Manual: ${draft.manualLevels.join(", ")}`
        : "Manual Stock",
    );
  }
  const stockSummary =
    stockSummaryParts.length > 0 ? stockSummaryParts.join(", ") : undefined;
  const stockCountBadge =
    draft.stockStatuses.length +
    (draft.stockAlertsOnly ? 1 : 0) +
    (draft.trackingType !== "all" ? 1 : 0) +
    draft.manualLevels.length;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/40 md:items-stretch md:justify-end"
      onClick={onCancel}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Filters"
        data-testid="inventory-filter-sheet"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg md:h-full md:max-h-none md:w-[400px] md:max-w-[92vw] md:rounded-l-2xl md:rounded-tr-none md:border-y-0 md:border-r-0"
      >
        {/* Mobile drag handle */}
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-bg-muted md:hidden"
        />

        {/* Fixed Header */}
        <div className="flex min-h-[54px] shrink-0 items-center justify-between gap-2 border-b border-edge-subtle px-4 py-2">
          <div className="flex min-w-0 items-center gap-3">
            <h2 className="text-[17px] font-semibold leading-6 text-fg-primary">
              Filters
            </h2>
            <button
              type="button"
              data-testid="filter-reset-all"
              disabled={!draftHasFilters}
              onClick={onResetDraft}
              className="ds-focus-ring inline-flex min-h-[36px] items-center rounded-md px-2 text-[13px] font-semibold text-fg-brand transition-colors duration-100 hover:bg-brand-primary-soft active:bg-brand-primary-soft disabled:cursor-not-allowed disabled:text-fg-disabled disabled:hover:bg-transparent"
            >
              Reset All
            </button>
          </div>

          <button
            ref={closeRef}
            type="button"
            data-testid="filter-sheet-close"
            aria-label="Close Filters"
            onClick={onCancel}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted transition-colors duration-100 hover:bg-bg-subtle hover:text-fg-primary active:bg-bg-muted"
          >
            <X size={20} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Filter Sections */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {/* Category Filter (always present when categories exist) */}
          {options.categories.length > 0 && (
            <FilterSection
              title="Category"
              selectedCount={draft.categories.length}
              summary={summarizeSelected(draft.categories, options.categories)}
              defaultOpen
              testId="filter-section-category"
            >
              <div className="flex flex-col gap-0.5">
                {options.categories.map((cat) => (
                  <FilterOption
                    key={cat.value}
                    label={cat.label}
                    count={cat.count}
                    selected={draft.categories.includes(cat.value)}
                    onToggle={() => onToggleCategory(cat.value)}
                    testId={`filter-category-${cat.value.toLowerCase().replace(/\s+/g, "-")}`}
                  />
                ))}
              </div>
            </FilterSection>
          )}

          {/* Subcategory Filter (data-driven, scoped to selected categories) */}
          {options.subcategories.length > 0 && (
            <FilterSection
              title="Subcategory"
              selectedCount={draft.subcategories.length}
              summary={summarizeSelected(
                draft.subcategories,
                options.subcategories,
              )}
              defaultOpen={draft.subcategories.length > 0}
              testId="filter-section-subcategory"
            >
              <SearchableFilterList
                options={options.subcategories}
                selectedValues={draft.subcategories}
                onToggle={onToggleSubcategory}
                searchPlaceholder="Search subcategories..."
                testIdPrefix="filter-subcategory"
              />
            </FilterSection>
          )}

          {/* Brand Filter (data-driven) */}
          {options.brands.length > 0 && (
            <FilterSection
              title="Brand"
              selectedCount={draft.brands.length}
              summary={summarizeSelected(draft.brands, options.brands)}
              defaultOpen={draft.brands.length > 0}
              testId="filter-section-brand"
            >
              <SearchableFilterList
                options={options.brands}
                selectedValues={draft.brands}
                onToggle={onToggleBrand}
                searchPlaceholder="Search brands..."
                testIdPrefix="filter-brand"
              />
            </FilterSection>
          )}

          {/* Model & Compatibility Filter (data-driven) */}
          {options.models.length > 0 && (
            <FilterSection
              title="Model & Compatibility"
              selectedCount={draft.models.length}
              summary={summarizeSelected(draft.models, options.models)}
              defaultOpen={draft.models.length > 0}
              testId="filter-section-model"
            >
              <SearchableFilterList
                options={options.models}
                selectedValues={draft.models}
                onToggle={onToggleModel}
                searchPlaceholder="Search model number..."
                searchThreshold={1}
                testIdPrefix="filter-model"
              />
            </FilterSection>
          )}

          {/* Capacity Filter (measurement-normalized, data-driven) */}
          {options.capacities.length > 0 && (
            <FilterSection
              title="Capacity"
              selectedCount={draft.capacities.length}
              summary={summarizeSelected(draft.capacities, options.capacities)}
              defaultOpen={draft.capacities.length > 0}
              testId="filter-section-capacity"
            >
              <div className="flex flex-wrap gap-2">
                {options.capacities.map((cap) => (
                  <FilterChip
                    key={cap.value}
                    label={`${cap.label} (${cap.count})`}
                    selected={draft.capacities.includes(cap.value)}
                    onClick={() => onToggleCapacity(cap.value)}
                    testId={`filter-capacity-${cap.value.replace(/[^a-z0-9.]+/gi, "-")}`}
                  />
                ))}
              </div>
            </FilterSection>
          )}

          {/* Size Filter (data-driven) */}
          {options.sizes.length > 0 && (
            <FilterSection
              title="Size"
              selectedCount={draft.sizes.length}
              summary={summarizeSelected(draft.sizes, options.sizes)}
              defaultOpen={draft.sizes.length > 0}
              testId="filter-section-size"
            >
              <div className="flex flex-wrap gap-2">
                {options.sizes.map((size) => (
                  <FilterChip
                    key={size.value}
                    label={`${size.label} (${size.count})`}
                    selected={draft.sizes.includes(size.value)}
                    onClick={() => onToggleSize(size.value)}
                    testId={`filter-size-${size.value.replace(/[^a-z0-9.]+/gi, "-")}`}
                  />
                ))}
              </div>
            </FilterSection>
          )}

          {/* Material Filter (data-driven) */}
          {options.materials.length > 0 && (
            <FilterSection
              title="Material"
              selectedCount={draft.materials.length}
              summary={summarizeSelected(draft.materials, options.materials)}
              defaultOpen={draft.materials.length > 0}
              testId="filter-section-material"
            >
              <div className="flex flex-wrap gap-2">
                {options.materials.map((mat) => (
                  <FilterChip
                    key={mat.value}
                    label={`${mat.label} (${mat.count})`}
                    selected={draft.materials.includes(mat.value)}
                    onClick={() => onToggleMaterial(mat.value)}
                    testId={`filter-material-${mat.value.replace(/[^a-z0-9]+/gi, "-")}`}
                  />
                ))}
              </div>
            </FilterSection>
          )}

          {/* Dynamic Custom Attributes (only renders groups present in data) */}
          <DynamicAttributeFilter
            groups={options.customAttributes}
            selected={draft.customAttributes}
            numericRanges={draft.customNumericRanges}
            onToggleValue={onToggleCustomAttribute}
            onChangeNumericRange={onChangeNumericRange}
          />

          {/* Stock Status & Tracking Type */}
          <FilterSection
            title="Stock Status & Tracking"
            selectedCount={stockCountBadge}
            summary={stockSummary}
            defaultOpen
            testId="filter-section-stock"
          >
            <StockStatusFilter
              selectedStatuses={draft.stockStatuses}
              statusCounts={options.stockStatuses}
              stockAlertsOnly={draft.stockAlertsOnly}
              trackingType={draft.trackingType}
              trackingCounts={options.trackingTypes}
              selectedManualLevels={draft.manualLevels}
              manualLevelCounts={options.manualLevels}
              onToggleStatus={onToggleStockStatus}
              onClearStatuses={onClearStockStatuses}
              onChangeTrackingType={onChangeTrackingType}
              onToggleManualLevel={onToggleManualLevel}
            />
          </FilterSection>
        </div>

        {/* Fixed Bottom Action Area */}
        <div className="flex shrink-0 items-center gap-2.5 border-t border-edge-subtle bg-surface px-4 pb-[calc(0.875rem+env(safe-area-inset-bottom))] pt-3 md:pb-4">
          <Button
            variant="outline"
            data-testid="filter-cancel-button"
            onClick={onCancel}
            className="min-w-[96px]"
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            fullWidth
            data-testid="filter-apply-button"
            onClick={onApply}
          >
            {formatFilterApplyLabel(previewCount)}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
