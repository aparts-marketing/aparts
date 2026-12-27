import {
  AlertCircle,
  Boxes,
  ChevronDown,
  Info,
  SlidersHorizontal,
} from "lucide-react";
import { useId, useState } from "react";
import { MANUAL_STOCK_LEVELS } from "../home/stockAlerts";
import type { UseProductStockTrackingResult } from "./useProductStockTracking";

export interface ProductStockTrackingSectionProps {
  stockTracking: UseProductStockTrackingResult;
  /** Externally controlled open state (used to auto-expand on validation error). */
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
  defaultOpen?: boolean;
}

/**
 * Collapsible Stock Tracking section inside Add Product (Phase 07.5 Part A).
 *
 * - Counted Stock: exact pieces + non-negative whole-number Low Stock Alert Level (`pcs`).
 * - Manual Stock: availability levels only (no exact quantity, no numeric limit).
 * - Never creates an opening stock quantity or level automatically.
 */
export function ProductStockTrackingSection({
  stockTracking,
  open: controlledOpen,
  onOpenChange,
  defaultOpen = false,
}: ProductStockTrackingSectionProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean) => {
    if (onOpenChange) onOpenChange(next);
    if (controlledOpen === undefined) setInternalOpen(next);
  };

  const panelId = useId();
  const thresholdId = useId();
  const noteId = `${thresholdId}-note`;
  const { config, thresholdError } = stockTracking;

  const summaryText =
    config.mode === "counted"
      ? `Counted Stock · Alert at ${config.lowStockThreshold.trim() || "—"} pcs · Opening stock unset`
      : "Manual Stock · Opening level unset";

  return (
    <section
      data-testid="section-stock-tracking"
      className="border-t border-edge-subtle"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        data-testid="section-stock-tracking-toggle"
        onClick={() => setOpen(!open)}
        className="ds-focus-ring flex min-h-[56px] w-full items-center justify-between gap-3 py-3 text-left transition-colors duration-100 hover:text-fg-brand active:bg-surface-subtle"
      >
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-[15px] font-semibold leading-5 text-fg-primary">
              Stock Tracking
            </h2>
            <span className="shrink-0 rounded-full bg-bg-subtle px-2 py-0.5 text-[11px] font-medium leading-4 text-fg-muted">
              Optional
            </span>
          </div>

          {!open && (
            <p
              data-testid="stock-tracking-collapsed-summary"
              className="truncate text-[12px] leading-4 text-fg-muted"
            >
              {summaryText}
            </p>
          )}
        </div>

        <ChevronDown
          size={18}
          strokeWidth={2}
          aria-hidden="true"
          className={[
            "shrink-0 text-fg-muted transition-transform duration-150 motion-reduce:transition-none",
            open ? "rotate-180" : "",
          ].join(" ")}
        />
      </button>

      {open && (
        <div
          id={panelId}
          data-testid="section-stock-tracking-content"
          className="flex flex-col gap-4 pb-5 pt-1"
        >
          {/* Two selectable radio cards */}
          <div
            role="radiogroup"
            aria-label="Stock tracking method"
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
          >
            {[
              {
                mode: "counted" as const,
                title: "Counted Stock",
                description: "Track the exact quantity in pieces.",
                Icon: Boxes,
                testId: "stock-mode-counted",
              },
              {
                mode: "manual" as const,
                title: "Manual Stock",
                description: "Track availability using stock levels.",
                Icon: SlidersHorizontal,
                testId: "stock-mode-manual",
              },
            ].map(({ mode, title, description, Icon, testId }) => {
              const selected = config.mode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  data-testid={testId}
                  onClick={() => stockTracking.setMode(mode)}
                  className={[
                    "ds-focus-ring flex min-h-[76px] w-full items-start gap-3 rounded-lg border p-3.5 text-left transition-colors duration-150",
                    selected
                      ? "border-brand-primary bg-brand-primary-soft/60"
                      : "border-edge-default bg-surface hover:border-edge-strong hover:bg-surface-subtle",
                  ].join(" ")}
                >
                  <span
                    aria-hidden="true"
                    className={[
                      "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                      selected
                        ? "border-brand-primary bg-surface"
                        : "border-edge-strong bg-surface",
                    ].join(" ")}
                  >
                    {selected && (
                      <span className="h-2.5 w-2.5 rounded-full bg-brand-primary" />
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <Icon
                        size={16}
                        strokeWidth={2}
                        aria-hidden="true"
                        className={
                          selected ? "text-fg-brand" : "text-fg-secondary"
                        }
                      />
                      <span className="text-[14px] font-semibold leading-5 text-fg-primary">
                        {title}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[12px] leading-4 text-fg-secondary">
                      {description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {config.mode === "counted" ? (
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={thresholdId}
                className="text-[13px] font-semibold leading-[18px] text-fg-primary"
              >
                Low Stock Alert Level
              </label>

              <div
                className={[
                  "flex min-h-touch w-full max-w-[240px] items-center rounded-md border bg-surface transition-colors duration-150",
                  thresholdError
                    ? "border-error-solid focus-within:border-error-solid focus-within:shadow-[var(--ds-focus-ring-error)]"
                    : "border-edge-default focus-within:border-edge-focus focus-within:shadow-[var(--ds-focus-ring)]",
                ].join(" ")}
              >
                <input
                  id={thresholdId}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={config.lowStockThreshold}
                  aria-invalid={thresholdError ? true : undefined}
                  aria-describedby={noteId}
                  data-testid="low-stock-threshold-input"
                  onChange={(e) =>
                    stockTracking.setLowStockThreshold(e.target.value)
                  }
                  onBlur={stockTracking.markThresholdTouched}
                  className="ds-numeric min-h-touch w-full min-w-0 bg-transparent pl-3 pr-2 text-[16px] leading-[22px] text-fg-primary placeholder:text-fg-muted focus:outline-none"
                />
                <span className="inline-flex min-h-touch shrink-0 self-stretch items-center rounded-r-md border-l border-edge-subtle bg-surface-subtle px-3 text-[13px] font-semibold text-fg-secondary">
                  pcs
                </span>
              </div>

              {thresholdError ? (
                <p
                  id={noteId}
                  role="alert"
                  data-testid="low-stock-threshold-error"
                  className="flex items-start gap-1 text-[12px] font-medium leading-4 text-error-text"
                >
                  <AlertCircle
                    size={14}
                    strokeWidth={2}
                    aria-hidden="true"
                    className="mt-0.5 shrink-0"
                  />
                  <span>{thresholdError}</span>
                </p>
              ) : (
                <p id={noteId} className="text-[12px] leading-4 text-fg-muted">
                  Alert when stock reaches this quantity or falls below it.
                </p>
              )}
            </div>
          ) : (
            <div
              data-testid="manual-stock-info"
              className="flex flex-col gap-2.5 rounded-lg border border-edge-subtle bg-surface-subtle p-3"
            >
              <p className="text-[12px] leading-[18px] text-fg-secondary">
                Stock levels are updated manually. Sales will not automatically
                reduce this level.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {MANUAL_STOCK_LEVELS.map((level) => (
                  <span
                    key={level}
                    className="rounded-full border border-edge-default bg-surface px-2.5 py-0.5 text-[11px] font-medium text-fg-primary"
                  >
                    {level}
                  </span>
                ))}
              </div>
            </div>
          )}

          <p className="flex items-start gap-1.5 rounded-md bg-surface-subtle px-2.5 py-2 text-[12px] leading-[17px] text-fg-muted">
            <Info
              size={13}
              strokeWidth={2}
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            />
            <span>
              Opening stock stays <strong>Stock not set</strong> when you save.
              You can set it right after saving or later from Inventory.
            </span>
          </p>
        </div>
      )}
    </section>
  );
}
