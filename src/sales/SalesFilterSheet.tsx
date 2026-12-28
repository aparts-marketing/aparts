import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "../design-system/components";
import {
  DEFAULT_SALES_FILTERS,
  type InvoicePaymentStatus,
  type InvoiceReturnStatus,
  type SalesDatePreset,
  type SalesFilterState,
  type SalesPaymentMethod,
  type SalesPriceMode,
  type SalesSortOrder,
} from "./types";

export interface SalesFilterSheetProps {
  open: boolean;
  filters: SalesFilterState;
  staffOptions: readonly string[];
  onClose: () => void;
  onApply: (next: SalesFilterState) => void;
}

const DATE_PRESETS: ReadonlyArray<{ id: SalesDatePreset; label: string }> = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "last_7_days", label: "Last 7 Days" },
  { id: "this_month", label: "This Month" },
  { id: "custom", label: "Custom" },
  { id: "all", label: "All Time" },
];

export function SalesFilterSheet({
  open,
  filters,
  staffOptions,
  onClose,
  onApply,
}: SalesFilterSheetProps) {
  const [draft, setDraft] = useState<SalesFilterState>(filters);

  useEffect(() => {
    if (open) setDraft(filters);
  }, [filters, open]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 md:items-center md:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Filter Sales"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg md:rounded-xl"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-bg-muted md:hidden"
        />
        <div className="flex min-h-[52px] shrink-0 items-center justify-between border-b border-edge-subtle px-4 py-2">
          <h3 className="text-[16px] font-bold text-fg-primary">
            Filter &amp; Sort Sales
          </h3>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <div className="flex flex-col gap-4">
            {/* Date Preset */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-fg-secondary">
                Date Period
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {DATE_PRESETS.map((preset) => {
                  const active = draft.datePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setDraft((d) => ({ ...d, datePreset: preset.id }))
                      }
                      className={[
                        "ds-focus-ring min-h-[42px] rounded-md border px-2 text-[12px] font-semibold",
                        active
                          ? "border-brand-primary bg-brand-primary text-fg-inverse"
                          : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle",
                      ].join(" ")}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              {draft.datePreset === "custom" && (
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-semibold text-fg-muted">
                      From
                    </label>
                    <input
                      type="date"
                      value={draft.dateFrom}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, dateFrom: e.target.value }))
                      }
                      className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-semibold text-fg-muted">
                      To
                    </label>
                    <input
                      type="date"
                      value={draft.dateTo}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, dateTo: e.target.value }))
                      }
                      className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Method & Price Mode */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-fg-secondary">
                  Payment Method
                </label>
                <select
                  value={draft.paymentMethod}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      paymentMethod: e.target.value as
                        | SalesPaymentMethod
                        | "all",
                    }))
                  }
                  className="ds-focus-ring min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] font-medium text-fg-primary"
                >
                  <option value="all">All Methods</option>
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="credit">Credit</option>
                  <option value="mixed">Mixed</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-fg-secondary">
                  Bill Type
                </label>
                <select
                  value={draft.priceMode}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      priceMode: e.target.value as SalesPriceMode | "all",
                    }))
                  }
                  className="ds-focus-ring min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] font-medium text-fg-primary"
                >
                  <option value="all">All Types</option>
                  <option value="retail">Retail</option>
                  <option value="wholesale">Wholesale</option>
                </select>
              </div>
            </div>

            {/* Payment Status & Return Status */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-fg-secondary">
                  Payment Status
                </label>
                <select
                  value={draft.paymentStatus}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      paymentStatus: e.target.value as
                        | InvoicePaymentStatus
                        | "all",
                    }))
                  }
                  className="ds-focus-ring min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] font-medium text-fg-primary"
                >
                  <option value="all">All Statuses</option>
                  <option value="paid">Paid</option>
                  <option value="partial">Partially Paid</option>
                  <option value="unpaid">Unpaid</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-fg-secondary">
                  Return Status
                </label>
                <select
                  value={draft.returnStatus}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      returnStatus: e.target.value as
                        | InvoiceReturnStatus
                        | "all",
                    }))
                  }
                  className="ds-focus-ring min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] font-medium text-fg-primary"
                >
                  <option value="all">All Returns</option>
                  <option value="none">No Returns</option>
                  <option value="partially_returned">Partially Returned</option>
                  <option value="returned">Returned</option>
                </select>
              </div>
            </div>

            {/* Staff & Sort */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-fg-secondary">
                  Staff Member
                </label>
                <select
                  value={draft.staff}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, staff: e.target.value }))
                  }
                  className="ds-focus-ring min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] font-medium text-fg-primary"
                >
                  <option value="all">All Staff</option>
                  {staffOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-fg-secondary">
                  Sort Order
                </label>
                <select
                  value={draft.sortOrder}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      sortOrder: e.target.value as SalesSortOrder,
                    }))
                  }
                  className="ds-focus-ring min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] font-medium text-fg-primary"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                </select>
              </div>
            </div>

            {/* Amount Range */}
            <div className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-fg-secondary">
                Amount Range (₹)
              </span>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Min ₹"
                  value={draft.minAmountRupees}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, minAmountRupees: e.target.value }))
                  }
                  className="ds-focus-ring ds-numeric min-h-touch rounded-md border border-edge-default bg-surface px-3 text-[14px] text-fg-primary"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Max ₹"
                  value={draft.maxAmountRupees}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, maxAmountRupees: e.target.value }))
                  }
                  className="ds-focus-ring ds-numeric min-h-touch rounded-md border border-edge-default bg-surface px-3 text-[14px] text-fg-primary"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 gap-2 border-t border-edge-subtle bg-surface px-4 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))]">
          <Button
            variant="outline"
            fullWidth
            onClick={() =>
              setDraft({ ...DEFAULT_SALES_FILTERS, query: draft.query, datePreset: "all" })
            }
          >
            Clear All
          </Button>
          <Button
            variant="primary"
            fullWidth
            onClick={() => {
              onApply(draft);
              onClose();
            }}
          >
            Apply Filters
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
