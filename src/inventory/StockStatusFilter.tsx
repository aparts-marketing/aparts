import {
  MANUAL_STOCK_LEVELS,
  type ManualStockLevel,
} from "../home/stockAlerts";
import { FilterChip } from "./FilterChip";
import { FilterOption } from "./FilterOption";
import {
  STOCK_STATUS_FILTER_LABELS,
  STOCK_STATUS_FILTER_VALUES,
  type StockStatusFilterValue,
  type StockTrackingFilterValue,
} from "./productFilterEngine";

export interface StockStatusFilterProps {
  selectedStatuses: readonly StockStatusFilterValue[];
  statusCounts: Readonly<Record<StockStatusFilterValue, number>>;
  stockAlertsOnly: boolean;
  trackingType: StockTrackingFilterValue;
  trackingCounts: Readonly<Record<StockTrackingFilterValue, number>>;
  selectedManualLevels: readonly ManualStockLevel[];
  manualLevelCounts: Readonly<Record<ManualStockLevel, number>>;
  onToggleStatus: (status: StockStatusFilterValue) => void;
  onClearStatuses: () => void;
  onChangeTrackingType: (tracking: StockTrackingFilterValue) => void;
  onToggleManualLevel: (level: ManualStockLevel) => void;
}

/**
 * Reusable Stock Status & Stock Tracking Type filter controls (Phase 06.3).
 *
 * - Supports overlapping Available and Low Stock statuses
 * - Supports Stock Not Set and Review Required (negative stock safeguard)
 * - Supports All / Counted Stock / Manual Stock, plus exact Manual Levels
 *   when Manual Stock is selected (never estimates quantities)
 */
export function StockStatusFilter({
  selectedStatuses,
  statusCounts,
  stockAlertsOnly,
  trackingType,
  trackingCounts,
  selectedManualLevels,
  manualLevelCounts,
  onToggleStatus,
  onClearStatuses,
  onChangeTrackingType,
  onToggleManualLevel,
}: StockStatusFilterProps) {
  const isAllStatuses = selectedStatuses.length === 0 && !stockAlertsOnly;

  return (
    <div className="flex flex-col gap-3">
      {/* Primary Stock Statuses */}
      <div className="flex flex-col gap-0.5">
        <FilterOption
          type="checkbox"
          label="All Products"
          count={trackingCounts.all}
          selected={isAllStatuses}
          onToggle={onClearStatuses}
          testId="filter-stock-all"
        />

        {STOCK_STATUS_FILTER_VALUES.map((status) => (
          <FilterOption
            key={status}
            type="checkbox"
            label={STOCK_STATUS_FILTER_LABELS[status]}
            count={statusCounts[status]}
            selected={selectedStatuses.includes(status)}
            onToggle={() => onToggleStatus(status)}
            testId={`filter-stock-${status}`}
          />
        ))}
      </div>

      {/* Stock Tracking Type */}
      <div className="border-t border-edge-subtle pt-3">
        <p className="mb-1.5 px-1 text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-secondary">
          Stock Tracking Type
        </p>
        <div className="flex flex-col gap-0.5">
          {(
            [
              ["all", "All Tracking Types"],
              ["counted", "Counted Stock"],
              ["manual", "Manual Stock"],
            ] as const
          ).map(([value, label]) => (
            <FilterOption
              key={value}
              type="radio"
              label={label}
              count={trackingCounts[value]}
              selected={trackingType === value}
              onToggle={() => onChangeTrackingType(value)}
              testId={`filter-tracking-${value}`}
            />
          ))}
        </div>

        {/* Exact manual levels shown when Manual Stock is selected */}
        {trackingType === "manual" && (
          <div
            data-testid="filter-manual-levels"
            className="mt-2.5 flex flex-col gap-1.5 rounded-lg border border-edge-subtle bg-surface-subtle p-2.5"
          >
            <span className="text-[12px] font-medium text-fg-secondary">
              Manual stock level
            </span>
            <div className="flex flex-wrap gap-2">
              {MANUAL_STOCK_LEVELS.map((level) => (
                <FilterChip
                  key={level}
                  label={`${level} (${manualLevelCounts[level]})`}
                  selected={selectedManualLevels.includes(level)}
                  onClick={() => onToggleManualLevel(level)}
                  testId={`filter-manual-level-${level.toLowerCase().replace(/\s+/g, "-")}`}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
