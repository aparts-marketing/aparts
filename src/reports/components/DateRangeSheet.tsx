import { Calendar, X } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "../../design-system";
import { DATE_PRESET_LABELS, resolveDatePreset } from "../dateUtils";
import type { DatePreset, DateRange } from "../types";

const QUICK_PRESETS: Exclude<DatePreset, "custom">[] = [
  "today",
  "yesterday",
  "last_7_days",
  "this_month",
  "last_month",
];

export interface DateRangeSheetProps {
  open: boolean;
  value: DateRange;
  referenceToday: string;
  onClose: () => void;
  onApply: (next: DateRange) => void;
}

export function DateRangeSheet({
  open,
  value,
  referenceToday,
  onClose,
  onApply,
}: DateRangeSheetProps) {
  const [customStart, setCustomStart] = useState(value.startDate);
  const [customEnd, setCustomEnd] = useState(value.endDate);
  const [error, setError] = useState<string | null>(null);

  if (!open || typeof document === "undefined") return null;

  const handlePreset = (preset: Exclude<DatePreset, "custom">) => {
    setError(null);
    onApply(resolveDatePreset(preset, referenceToday));
    onClose();
  };

  const handleApplyCustom = () => {
    if (!customStart || !customEnd) {
      setError("Select both start and end dates.");
      return;
    }
    if (customStart > customEnd) {
      setError("Start date cannot be after end date.");
      return;
    }
    setError(null);
    onApply({ preset: "custom", startDate: customStart, endDate: customEnd });
    onClose();
  };

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Select date range"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-edge-subtle px-4 py-3">
          <div className="flex items-center gap-2">
            <Calendar size={18} className="text-fg-brand" />
            <h2 className="text-[16px] font-bold text-fg-primary">
              Select Date Range
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close date selector"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex flex-col gap-4 overflow-y-auto p-4">
          <div className="grid grid-cols-2 gap-2">
            {QUICK_PRESETS.map((preset) => {
              const active = value.preset === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handlePreset(preset)}
                  className={[
                    "ds-focus-ring inline-flex min-h-touch items-center justify-center rounded-xl border px-3 text-[13px] font-semibold transition-colors",
                    active
                      ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                      : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
                  ].join(" ")}
                >
                  {DATE_PRESET_LABELS[preset]}
                </button>
              );
            })}
          </div>

          <div className="border-t border-edge-subtle pt-3">
            <p className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Custom Date Range
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1 text-[12px] font-medium text-fg-secondary">
                From
                <input
                  type="date"
                  value={customStart}
                  max={referenceToday}
                  onChange={(e) => {
                    setCustomStart(e.target.value);
                    setError(null);
                  }}
                  className="ds-focus-ring min-h-touch rounded-lg border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
                />
              </label>
              <label className="flex flex-col gap-1 text-[12px] font-medium text-fg-secondary">
                To
                <input
                  type="date"
                  value={customEnd}
                  max={referenceToday}
                  onChange={(e) => {
                    setCustomEnd(e.target.value);
                    setError(null);
                  }}
                  className="ds-focus-ring min-h-touch rounded-lg border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
                />
              </label>
            </div>
            {error && (
              <p className="mt-2 text-[12px] font-medium text-error-text">
                {error}
              </p>
            )}
            <Button
              type="button"
              variant="primary"
              onClick={handleApplyCustom}
              className="mt-3 min-h-touch w-full"
            >
              Apply Custom Range
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
