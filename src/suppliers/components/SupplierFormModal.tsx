import { AlertCircle, AlertTriangle, CheckCircle2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button, StatusBadge, TextInput } from "../../design-system";
import type {
  CreateSupplierInput,
  SupplierFormFieldKey,
  SupplierFormValues,
  SupplierRecord,
  UpdateSupplierInput,
} from "../types/supplier";
import {
  createEmptySupplierFormValues,
  findSupplierDuplicates,
  hasSupplierFormChanges,
  supplierRecordToFormValues,
  validateSupplierForm,
} from "../utils/supplierValidation";
import { SupplierUnsavedDialog } from "./SupplierUnsavedDialog";

export interface SupplierFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  editingSupplier?: SupplierRecord | null;
  existingSuppliers: readonly SupplierRecord[];
  onCreate: (input: CreateSupplierInput) => Promise<SupplierRecord>;
  onUpdate: (input: UpdateSupplierInput) => Promise<SupplierRecord>;
  onClose: () => void;
}

function createSubmissionId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `sup-sub-${crypto.randomUUID()}`;
  }
  return `sup-sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Responsive Add / Edit Supplier form:
 * - Full-screen sheet on mobile, centered modal on desktop.
 * - Sections: Business Information, Address Information, Additional Information.
 * - Required (proposed prototype): Supplier / Business Name, Primary Phone, Location.
 * - No GST fields. No manual balance editing.
 * - Detects exact duplicates (blocked) and potential matches (warning only).
 */
export function SupplierFormModal({
  open,
  mode,
  editingSupplier = null,
  existingSuppliers,
  onCreate,
  onUpdate,
  onClose,
}: SupplierFormModalProps) {
  const initialValues = useMemo<SupplierFormValues>(
    () =>
      mode === "edit" && editingSupplier
        ? supplierRecordToFormValues(editingSupplier)
        : createEmptySupplierFormValues(),
    [editingSupplier, mode],
  );

  const [values, setValues] = useState<SupplierFormValues>(initialValues);
  const [errors, setErrors] = useState<
    Partial<Record<SupplierFormFieldKey, string>>
  >({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [inlineSuccess, setInlineSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [unsavedOpen, setUnsavedOpen] = useState(false);
  const submissionIdRef = useRef<string>(createSubmissionId());
  const submittingLockRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setValues(initialValues);
      setErrors({});
      setSubmitError(null);
      setInlineSuccess(null);
      setUnsavedOpen(false);
      submissionIdRef.current = createSubmissionId();
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [initialValues, open]);

  const isDirty = hasSupplierFormChanges(values, initialValues);

  const duplicateMatches = useMemo(
    () =>
      findSupplierDuplicates(values, existingSuppliers, {
        excludeId: mode === "edit" ? editingSupplier?.id : null,
      }),
    [editingSupplier?.id, existingSuppliers, mode, values],
  );

  const exactDuplicate = duplicateMatches.find((m) => m.matchType === "exact");
  const potentialMatches = duplicateMatches.filter(
    (m) => m.matchType === "potential",
  );

  const requestClose = () => {
    if (submitting) return;
    if (isDirty) {
      setUnsavedOpen(true);
      return;
    }
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !unsavedOpen) {
        e.preventDefault();
        requestClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!open || typeof document === "undefined") return null;

  const setField = (key: SupplierFormFieldKey, next: string) => {
    setValues((prev) => ({ ...prev, [key]: next }));
    if (errors[key]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
    if (submitError) setSubmitError(null);
  };

  const handleSave = async (addAnother: boolean) => {
    if (submittingLockRef.current) return;
    setInlineSuccess(null);
    setSubmitError(null);

    const nextErrors = validateSupplierForm(values);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (exactDuplicate) {
      setSubmitError(
        exactDuplicate.supplier.archived
          ? "An archived supplier with these exact details already exists."
          : "A supplier with these exact details already exists.",
      );
      scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    submittingLockRef.current = true;
    setSubmitting(true);
    try {
      if (mode === "edit" && editingSupplier) {
        await onUpdate({ ...values, id: editingSupplier.id });
        onClose();
        return;
      }

      const created = await onCreate({
        ...values,
        submissionId: submissionIdRef.current,
      });

      if (addAnother) {
        setValues(createEmptySupplierFormValues());
        setErrors({});
        submissionIdRef.current = createSubmissionId();
        setInlineSuccess(
          `Saved "${created.businessName}". Ready for the next supplier.`,
        );
        scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Unable to save supplier. Please try again.",
      );
    } finally {
      submittingLockRef.current = false;
      setSubmitting(false);
    }
  };

  return createPortal(
    <>
      <div
        role="presentation"
        onClick={requestClose}
        className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
      >
        <form
          noValidate
          role="dialog"
          aria-modal="true"
          aria-labelledby="supplier-form-title"
          data-testid="supplier-form-modal"
          onClick={(e) => e.stopPropagation()}
          onSubmit={(e) => {
            e.preventDefault();
            void handleSave(false);
          }}
          className="flex h-[100dvh] w-full flex-col overflow-hidden bg-surface sm:h-auto sm:max-h-[90dvh] sm:max-w-lg sm:rounded-2xl sm:border sm:border-edge-subtle sm:shadow-md"
        >
          {/* Sticky Header */}
          <div className="flex min-h-[56px] shrink-0 items-center justify-between border-b border-edge-subtle px-4 py-2">
            <h2
              id="supplier-form-title"
              className="text-[17px] font-bold text-fg-primary"
            >
              {mode === "edit" ? "Edit Supplier" : "Add Supplier"}
            </h2>
            <button
              type="button"
              disabled={submitting}
              aria-label="Close supplier form"
              data-testid="supplier-form-close"
              onClick={requestClose}
              className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
            >
              <X size={20} strokeWidth={2} />
            </button>
          </div>

          {/* Scrollable Form Body */}
          <div
            ref={scrollRef}
            className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-5"
          >
            {inlineSuccess && (
              <div
                role="status"
                data-testid="supplier-form-success-banner"
                className="flex items-start gap-2 rounded-lg border border-success-border bg-success-soft px-3 py-2.5 text-[13px] font-medium text-success-text"
              >
                <CheckCircle2
                  size={16}
                  strokeWidth={2.2}
                  className="mt-0.5 shrink-0"
                />
                <span>{inlineSuccess}</span>
              </div>
            )}

            {submitError && (
              <div
                role="alert"
                data-testid="supplier-form-submit-error"
                className="flex items-start gap-2 rounded-lg border border-error-border bg-error-soft px-3 py-2.5 text-[13px] font-medium text-error-text"
              >
                <AlertCircle
                  size={16}
                  strokeWidth={2.2}
                  className="mt-0.5 shrink-0"
                />
                <span>{submitError}</span>
              </div>
            )}

            {/* Duplicate warning / blocking panel */}
            {exactDuplicate && (
              <div
                role="alert"
                data-testid="supplier-exact-duplicate"
                className="flex flex-col gap-1.5 rounded-lg border border-error-border bg-error-soft p-3 text-[12px] text-error-text"
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertCircle size={15} strokeWidth={2.2} />
                  <span>
                    {exactDuplicate.supplier.archived
                      ? "Archived duplicate supplier found"
                      : "Duplicate supplier found"}
                  </span>
                </div>
                <p>
                  <strong>{exactDuplicate.supplier.businessName}</strong> ·{" "}
                  {exactDuplicate.supplier.location} ·{" "}
                  <span className="ds-numeric">
                    {exactDuplicate.supplier.primaryPhone}
                  </span>
                </p>
              </div>
            )}

            {!exactDuplicate && potentialMatches.length > 0 && (
              <div
                role="status"
                data-testid="supplier-potential-duplicates"
                className="flex flex-col gap-2 rounded-lg border border-warning-border bg-warning-soft p-3 text-[12px] text-warning-text"
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle size={15} strokeWidth={2.2} />
                  <span>
                    Similar supplier{potentialMatches.length > 1 ? "s" : ""}{" "}
                    found ({potentialMatches.length})
                  </span>
                </div>
                <p className="text-warning-text/90">
                  Check if this is a different branch or distinct business
                  before saving.
                </p>
                <ul className="flex flex-col gap-1">
                  {potentialMatches.slice(0, 3).map((m) => (
                    <li
                      key={m.supplier.id}
                      className="flex flex-wrap items-center justify-between gap-1 rounded bg-surface/80 px-2.5 py-1.5 text-fg-primary"
                    >
                      <span className="font-medium">
                        {m.supplier.businessName} · {m.supplier.location}
                      </span>
                      <div className="flex items-center gap-1">
                        <span className="ds-numeric text-[11px] text-fg-secondary">
                          {m.supplier.primaryPhone}
                        </span>
                        {m.supplier.archived && (
                          <StatusBadge variant="neutral">Archived</StatusBadge>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* A. Business Information */}
            <section className="flex flex-col gap-3.5">
              <h3 className="text-[12px] font-bold uppercase tracking-[0.05em] text-fg-muted">
                Business Information
              </h3>

              <TextInput
                label="Supplier / Business Name"
                required
                value={values.businessName}
                placeholder="e.g. Malabar Electrical Spares"
                error={errors.businessName}
                data-testid="supplier-input-name"
                onChange={(e) => setField("businessName", e.target.value)}
                className="text-[16px]"
              />

              <TextInput
                label="Contact Person"
                value={values.contactPerson}
                placeholder="Optional contact name"
                data-testid="supplier-input-contact"
                onChange={(e) => setField("contactPerson", e.target.value)}
                className="text-[16px]"
              />

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <TextInput
                  label="Primary Phone Number"
                  required
                  type="tel"
                  inputMode="tel"
                  value={values.primaryPhone}
                  placeholder="+91 90000 10101 or 0495-2000101"
                  error={errors.primaryPhone}
                  helperText="Indian mobile or STD landline"
                  data-testid="supplier-input-phone"
                  onChange={(e) => setField("primaryPhone", e.target.value)}
                  className="ds-numeric text-[16px]"
                />

                <TextInput
                  label="Alternative Phone Number"
                  type="tel"
                  inputMode="tel"
                  value={values.alternativePhone}
                  placeholder="Optional second number"
                  error={errors.alternativePhone}
                  data-testid="supplier-input-alt-phone"
                  onChange={(e) => setField("alternativePhone", e.target.value)}
                  className="ds-numeric text-[16px]"
                />
              </div>
            </section>

            {/* B. Address Information */}
            <section className="flex flex-col gap-3.5 border-t border-edge-subtle pt-4">
              <h3 className="text-[12px] font-bold uppercase tracking-[0.05em] text-fg-muted">
                Address Information
              </h3>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <TextInput
                  label="Location / City"
                  required
                  value={values.location}
                  placeholder="e.g. Kozhikode"
                  error={errors.location}
                  data-testid="supplier-input-location"
                  onChange={(e) => setField("location", e.target.value)}
                  className="text-[16px]"
                />

                <TextInput
                  label="District"
                  value={values.district}
                  placeholder="Optional district"
                  data-testid="supplier-input-district"
                  onChange={(e) => setField("district", e.target.value)}
                  className="text-[16px]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <TextInput
                  label="State"
                  value={values.state}
                  placeholder="Kerala"
                  data-testid="supplier-input-state"
                  onChange={(e) => setField("state", e.target.value)}
                  className="text-[16px]"
                />

                <TextInput
                  label="PIN Code"
                  inputMode="numeric"
                  maxLength={6}
                  value={values.pinCode}
                  placeholder="6-digit PIN"
                  error={errors.pinCode}
                  data-testid="supplier-input-pin"
                  onChange={(e) => setField("pinCode", e.target.value)}
                  className="ds-numeric text-[16px]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="supplier-address-input"
                  className="text-[13px] font-semibold leading-[18px] text-fg-primary"
                >
                  Full Address
                </label>
                <textarea
                  id="supplier-address-input"
                  rows={2}
                  value={values.address}
                  placeholder="Optional street, building, or landmark"
                  data-testid="supplier-input-address"
                  onChange={(e) => setField("address", e.target.value)}
                  className="ds-focus-ring w-full rounded-md border border-edge-default bg-surface px-3 py-2 text-[16px] leading-[22px] text-fg-primary placeholder:text-fg-muted focus:border-edge-focus focus:outline-none"
                />
              </div>
            </section>

            {/* C. Additional Information */}
            <section className="flex flex-col gap-3.5 border-t border-edge-subtle pt-4">
              <h3 className="text-[12px] font-bold uppercase tracking-[0.05em] text-fg-muted">
                Additional Information
              </h3>

              <TextInput
                label="Email Address"
                type="email"
                inputMode="email"
                value={values.email}
                placeholder="Optional email address"
                error={errors.email}
                data-testid="supplier-input-email"
                onChange={(e) => setField("email", e.target.value)}
                className="text-[16px]"
              />

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="supplier-notes-input"
                  className="text-[13px] font-semibold leading-[18px] text-fg-primary"
                >
                  Notes
                </label>
                <textarea
                  id="supplier-notes-input"
                  rows={2}
                  value={values.notes}
                  placeholder="Optional delivery schedule or product notes"
                  data-testid="supplier-input-notes"
                  onChange={(e) => setField("notes", e.target.value)}
                  className="ds-focus-ring w-full rounded-md border border-edge-default bg-surface px-3 py-2 text-[16px] leading-[22px] text-fg-primary placeholder:text-fg-muted focus:border-edge-focus focus:outline-none"
                />
              </div>

              {mode === "edit" && (
                <p className="rounded-md bg-surface-subtle px-3 py-2 text-[12px] leading-4 text-fg-muted">
                  Editing contact details never modifies historical purchases,
                  payments, or outstanding balances.
                </p>
              )}
            </section>
          </div>

          {/* Sticky Footer Actions */}
          <div className="flex shrink-0 flex-col gap-2 border-t border-edge-subtle bg-surface px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-end sm:pb-3">
            {mode === "create" && (
              <button
                type="button"
                disabled={submitting || Boolean(exactDuplicate)}
                data-testid="supplier-save-add-another"
                onClick={() => void handleSave(true)}
                className="ds-focus-ring inline-flex min-h-touch w-full items-center justify-center rounded-md border border-brand-primary-border bg-brand-primary-soft/60 px-4 text-[14px] font-semibold text-fg-brand transition-colors hover:bg-brand-primary-soft disabled:cursor-not-allowed disabled:opacity-55 sm:w-auto"
              >
                Save &amp; Add Another
              </button>
            )}

            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                data-testid="supplier-form-cancel"
                onClick={requestClose}
                className="min-h-touch w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={submitting || Boolean(exactDuplicate)}
                data-testid="supplier-form-submit"
                className="min-h-touch w-full sm:w-auto"
              >
                {submitting ? "Saving..." : "Save Supplier"}
              </Button>
            </div>
          </div>
        </form>
      </div>

      <SupplierUnsavedDialog
        open={unsavedOpen}
        onContinueEditing={() => setUnsavedOpen(false)}
        onDiscard={() => {
          setUnsavedOpen(false);
          onClose();
        }}
      />
    </>,
    document.body,
  );
}
