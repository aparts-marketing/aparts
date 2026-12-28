import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "../../design-system";
import type {
  SupplierBalanceStatus,
  SupplierFilterState,
  SupplierViewerRole,
} from "../types/supplier";

export interface SupplierFilterSheetProps {
  open: boolean;
  filters: SupplierFilterState;
  availableDistricts: readonly string[];
  role: SupplierViewerRole;
  onApply: (next: SupplierFilterState) => void;
  onClose: () => void;
}

export function SupplierFilterSheet({
  open,
  filters,
  availableDistricts,
  role,
  onApply,
  onClose,
}: SupplierFilterSheetProps) {
  const [draft, setDraft] = useState<SupplierFilterState>(filters);

  useEffect(() => {
    if (open) {
      setDraft(filters);
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onClose();
        }
      };
      window.addEventListener("keydown", onKey);
      return () => {
        document.body.style.overflow = prevOverflow;
        window.removeEventListener("keydown", onKey);
      };
    }
  }, [filters, onClose, open]);

  if (!open || typeof document === "undefined") return null;

  const isOwner = role === "owner";

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/40 sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="supplier-filter-title"
        data-testid="supplier-filter-sheet"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-md sm:rounded-2xl"
      >
        <div className="flex min-h-[52px] shrink-0 items-center justify-between border-b border-edge-subtle px-4 py-2">
          <h2
            id="supplier-filter-title"
            className="text-[16px] font-semibold text-fg-primary"
          >
            Filter Suppliers
          </h2>
          <button
            type="button"
            aria-label="Close filters"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
          >
            <X size={20} strokeWidth={1.9} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-4">
          {isOwner && (
            <fieldset className="flex flex-col gap-2">
              <legend className="text-[13px] font-semibold text-fg-primary">
                Balance Status
              </legend>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { value: "all", label: "All" },
                    { value: "outstanding", label: "Outstanding Due" },
                    { value: "credit", label: "Supplier Credit" },
                    { value: "paid", label: "Fully Paid" },
                    { value: "no_history", label: "No Purchase History" },
                  ] as Array<{
                    value: "all" | SupplierBalanceStatus;
                    label: string;
                  }>
                ).map((opt) => {
                  const active = draft.balanceStatus === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      data-testid={`filter-balance-${opt.value}`}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          balanceStatus: opt.value,
                        }))
                      }
                      className={[
                        "ds-focus-ring inline-flex min-h-touch items-center rounded-full border px-3.5 text-[13px] font-semibold transition-colors",
                        active
                          ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                          : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
                      ].join(" ")}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          <fieldset className="flex flex-col gap-2">
            <legend className="text-[13px] font-semibold text-fg-primary">
              District / Location
            </legend>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={draft.district === ""}
                onClick={() => setDraft((prev) => ({ ...prev, district: "" }))}
                className={[
                  "ds-focus-ring inline-flex min-h-touch items-center rounded-full border px-3.5 text-[13px] font-semibold transition-colors",
                  draft.district === ""
                    ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                    : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
                ].join(" ")}
              >
                All Locations
              </button>
              {availableDistricts.map((district) => {
                const active = draft.district === district;
                return (
                  <button
                    key={district}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDraft((prev) => ({ ...prev, district }))}
                    className={[
                      "ds-focus-ring inline-flex min-h-touch items-center rounded-full border px-3.5 text-[13px] font-semibold transition-colors",
                      active
                        ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                        : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
                    ].join(" ")}
                  >
                    {district}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 border-t border-edge-subtle px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setDraft((prev) => ({
                ...prev,
                balanceStatus: "all",
                district: "",
              }))
            }
            className="min-h-touch flex-1"
          >
            Reset
          </Button>
          <Button
            type="button"
            variant="primary"
            data-testid="supplier-filter-apply"
            onClick={() => {
              onApply(draft);
              onClose();
            }}
            className="min-h-touch flex-1"
          >
            Apply Filters
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
