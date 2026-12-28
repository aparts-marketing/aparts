import { Check, MapPin, Phone, Plus, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Button, SearchInput } from "../../design-system";
import { SupplierAvatar } from "../../suppliers/components/SupplierAvatar";
import { SupplierFormModal } from "../../suppliers/components/SupplierFormModal";
import type {
  CreateSupplierInput,
  SupplierFinancialSummary,
  SupplierRecord,
} from "../../suppliers/types/supplier";
import { formatSupplierAmount } from "../../suppliers/utils/supplierFormatting";
import { normalizeSupplierText } from "../../suppliers/utils/supplierValidation";

export interface SupplierSelectorSheetProps {
  open: boolean;
  suppliers: readonly SupplierRecord[];
  financialSummaries: Readonly<Record<string, SupplierFinancialSummary>>;
  selectedSupplierId: string;
  amountsHidden: boolean;
  onSelect: (supplier: SupplierRecord) => void;
  onCreateSupplier: (input: CreateSupplierInput) => Promise<SupplierRecord>;
  onClose: () => void;
}

/**
 * Searchable active-supplier selector sheet/modal.
 * Excludes archived suppliers and supports inline "+ Add New Supplier" reusing
 * Phase 11.1 `SupplierFormModal`, auto-selecting the created supplier without
 * losing any entered purchase data.
 */
export function SupplierSelectorSheet({
  open,
  suppliers,
  financialSummaries,
  selectedSupplierId,
  amountsHidden,
  onSelect,
  onCreateSupplier,
  onClose,
}: SupplierSelectorSheetProps) {
  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !createOpen) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [createOpen, onClose, open]);

  const activeSuppliers = useMemo(
    () =>
      suppliers
        .filter((s) => !s.archived)
        .sort((a, b) => a.businessName.localeCompare(b.businessName, "en")),
    [suppliers],
  );

  const filtered = useMemo(() => {
    const q = normalizeSupplierText(query);
    const digits = query.replace(/\D/g, "");
    if (!q && digits.length < 2) return activeSuppliers;
    return activeSuppliers.filter((s) => {
      const hay = normalizeSupplierText(
        [
          s.businessName,
          s.contactPerson ?? "",
          s.location,
          s.district ?? "",
        ].join(" "),
      );
      const textHit = q ? hay.includes(q) : false;
      const altDigits = (s.alternativePhone ?? "").replace(/\D/g, "");
      const phoneHit =
        digits.length >= 2 &&
        (s.primaryPhoneKey.includes(digits) || altDigits.includes(digits));
      return textHit || phoneHit;
    });
  }, [activeSuppliers, query]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <>
      <div
        role="presentation"
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="purchase-supplier-selector-title"
          data-testid="supplier-selector-sheet"
          onClick={(e) => e.stopPropagation()}
          className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg sm:rounded-2xl"
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-edge-subtle px-4 py-3">
            <h2
              id="purchase-supplier-selector-title"
              className="text-[16px] font-bold text-fg-primary"
            >
              Select Supplier
            </h2>
            <button
              type="button"
              aria-label="Close supplier selector"
              onClick={onClose}
              className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
            >
              <X size={20} strokeWidth={1.9} />
            </button>
          </div>

          <div className="flex shrink-0 flex-col gap-2.5 border-b border-edge-subtle px-4 py-3">
            <SearchInput
              placeholder="Search name, contact, phone, or city..."
              value={query}
              onChange={setQuery}
              aria-label="Search active suppliers"
              data-testid="supplier-selector-search"
            />
            <Button
              type="button"
              variant="outline"
              leadingIcon={<Plus />}
              data-testid="inline-add-supplier-button"
              onClick={() => setCreateOpen(true)}
              className="min-h-touch w-full justify-center"
            >
              Add New Supplier
            </Button>
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 py-2">
            {filtered.length === 0 ? (
              <p className="px-4 py-8 text-center text-[13px] text-fg-secondary">
                No active suppliers match &ldquo;{query}&rdquo;.
              </p>
            ) : (
              <ul className="flex flex-col gap-1">
                {filtered.map((s) => {
                  const selected = s.id === selectedSupplierId;
                  const summary = financialSummaries[s.id];
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        data-testid={`select-supplier-option-${s.id}`}
                        onClick={() => {
                          onSelect(s);
                          onClose();
                        }}
                        className={[
                          "ds-focus-ring flex min-h-touch w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                          selected
                            ? "border border-brand-primary bg-brand-primary-soft/60"
                            : "border border-transparent hover:bg-surface-subtle",
                        ].join(" ")}
                      >
                        <SupplierAvatar
                          id={s.id}
                          businessName={s.businessName}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="break-words text-[14px] font-semibold text-fg-primary">
                              {s.businessName}
                            </p>
                            {selected && (
                              <Check
                                size={16}
                                strokeWidth={2.5}
                                className="mt-0.5 shrink-0 text-fg-brand"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          {s.contactPerson && (
                            <p className="truncate text-[12px] text-fg-secondary">
                              {s.contactPerson}
                            </p>
                          )}
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-fg-muted">
                            <span className="inline-flex items-center gap-1">
                              <MapPin size={12} aria-hidden="true" />
                              {s.location}
                            </span>
                            <span className="ds-numeric inline-flex items-center gap-1">
                              <Phone size={12} aria-hidden="true" />
                              {s.primaryPhone}
                            </span>
                          </div>
                          {summary && summary.status === "outstanding" && (
                            <p className="ds-numeric mt-1 text-[11px] font-semibold text-warning-text">
                              Existing due:{" "}
                              {formatSupplierAmount(
                                summary.outstandingPaise,
                                amountsHidden,
                              )}
                            </p>
                          )}
                          {summary && summary.status === "credit" && (
                            <p className="ds-numeric mt-1 text-[11px] font-semibold text-info-text">
                              Advance credit:{" "}
                              {formatSupplierAmount(
                                summary.creditPaise,
                                amountsHidden,
                              )}
                            </p>
                          )}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Inline Phase 11.1 Supplier Creation Modal */}
      <SupplierFormModal
        open={createOpen}
        mode="create"
        editingSupplier={null}
        existingSuppliers={suppliers}
        onCreate={async (input) => {
          const created = await onCreateSupplier(input);
          setCreateOpen(false);
          onSelect(created);
          onClose();
          return created;
        }}
        onUpdate={async () => {
          throw new Error(
            "Edit mode is not used inside purchase supplier creation.",
          );
        }}
        onClose={() => setCreateOpen(false)}
      />
    </>,
    document.body,
  );
}
