import { X } from "lucide-react";
import { createPortal } from "react-dom";
import { Button } from "../../design-system";
import { DEFAULT_AUDIT_FILTERS } from "../auditLogic";
import {
  AUDIT_DATE_PRESET_LABELS,
  AUDIT_MODULE_LABELS,
  type AuditDatePreset,
  type AuditFilters,
  type AuditModule,
  type AuditStaffOption,
} from "../types";

export interface AuditFilterSheetProps {
  open: boolean;
  filters: AuditFilters;
  staffOptions: readonly AuditStaffOption[];
  referenceToday: string;
  onChange: (next: AuditFilters) => void;
  onClose: () => void;
}

const DATE_PRESETS: AuditDatePreset[] = [
  "all",
  "today",
  "yesterday",
  "last_7_days",
  "this_month",
  "custom",
];

export function AuditFilterSheet({
  open,
  filters,
  staffOptions,
  referenceToday,
  onChange,
  onClose,
}: AuditFilterSheetProps) {
  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Filter activity history"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-edge-subtle px-4 py-3">
          <h2 className="text-[16px] font-bold text-fg-primary">
            Filter &amp; Sort Activities
          </h2>
          <button
            type="button"
            aria-label="Close filters"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto p-4 text-[13px]">
          {/* Sensitive Toggle */}
          <label className="flex min-h-touch cursor-pointer items-center justify-between rounded-xl border border-warning-border bg-warning-soft px-3.5 py-2 font-semibold text-warning-text">
            <span>Sensitive Actions Only</span>
            <input
              type="checkbox"
              checked={filters.sensitiveOnly}
              onChange={(e) =>
                onChange({ ...filters, sensitiveOnly: e.target.checked })
              }
              className="h-5 w-5 accent-[var(--brand-primary)]"
            />
          </label>

          {/* Module */}
          <label className="flex flex-col gap-1 font-semibold text-fg-primary">
            Module
            <select
              value={filters.module}
              onChange={(e) =>
                onChange({
                  ...filters,
                  module: e.target.value as AuditModule | "all",
                })
              }
              className="ds-focus-ring min-h-touch rounded-lg border border-edge-default bg-surface px-3 font-normal"
            >
              <option value="all">All Modules</option>
              {(Object.keys(AUDIT_MODULE_LABELS) as AuditModule[]).map((m) => (
                <option key={m} value={m}>
                  {AUDIT_MODULE_LABELS[m]}
                </option>
              ))}
            </select>
          </label>

          {/* Staff */}
          <label className="flex flex-col gap-1 font-semibold text-fg-primary">
            Staff Member
            <select
              value={filters.staffId}
              onChange={(e) =>
                onChange({ ...filters, staffId: e.target.value })
              }
              className="ds-focus-ring min-h-touch rounded-lg border border-edge-default bg-surface px-3 font-normal"
            >
              <option value="all">All Staff</option>
              {staffOptions.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name} ({st.role})
                </option>
              ))}
            </select>
          </label>

          {/* Date Preset */}
          <div>
            <p className="mb-1.5 font-semibold text-fg-primary">Date Range</p>
            <div className="grid grid-cols-3 gap-1.5">
              {DATE_PRESETS.map((preset) => {
                const active = filters.datePreset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ ...filters, datePreset: preset })}
                    className={[
                      "ds-focus-ring min-h-[40px] rounded-lg border px-2 text-[12px] font-semibold",
                      active
                        ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                        : "border-edge-default bg-surface text-fg-primary",
                    ].join(" ")}
                  >
                    {AUDIT_DATE_PRESET_LABELS[preset]}
                  </button>
                );
              })}
            </div>
            {filters.datePreset === "custom" && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={filters.customStart}
                  max={referenceToday}
                  onChange={(e) =>
                    onChange({ ...filters, customStart: e.target.value })
                  }
                  className="ds-focus-ring min-h-touch rounded-lg border border-edge-default px-2.5 text-[12px]"
                />
                <input
                  type="date"
                  value={filters.customEnd}
                  max={referenceToday}
                  onChange={(e) =>
                    onChange({ ...filters, customEnd: e.target.value })
                  }
                  className="ds-focus-ring min-h-touch rounded-lg border border-edge-default px-2.5 text-[12px]"
                />
              </div>
            )}
          </div>

          {/* Sort Order */}
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-fg-primary">Sort Order</span>
            <div className="inline-flex rounded-lg border border-edge-subtle bg-bg-subtle p-0.5">
              {(["newest", "oldest"] as const).map((ord) => (
                <button
                  key={ord}
                  type="button"
                  aria-pressed={filters.sortOrder === ord}
                  onClick={() => onChange({ ...filters, sortOrder: ord })}
                  className={[
                    "min-h-[36px] rounded-md px-3 text-[12px] font-semibold capitalize",
                    filters.sortOrder === ord
                      ? "bg-surface text-fg-primary shadow-xs"
                      : "text-fg-secondary",
                  ].join(" ")}
                >
                  {ord}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => onChange(DEFAULT_AUDIT_FILTERS)}
              className="min-h-touch flex-1"
            >
              Reset
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={onClose}
              className="min-h-touch flex-1"
            >
              Apply Filters
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
