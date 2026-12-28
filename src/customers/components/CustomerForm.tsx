import { AlertCircle, AlertTriangle, ChevronDown, Lock } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, TextInput } from "../../design-system";
import { BottomSheet } from "../../layout";
import { detectDuplicateCustomers } from "../services/customerDuplicateService";
import {
  createEmptyCustomerFormValues,
  customerRecordToFormValues,
  hasCustomerFormChanges,
  validateCustomerForm,
} from "../services/customerValidationService";
import type {
  CustomerDuplicateMatch,
  CustomerFormErrors,
  CustomerFormValues,
  CustomerRecord,
  CustomerType,
} from "../types/customerTypes";
import { maskPhoneNumber } from "../utils/phoneValidation";

export interface CustomerFormProps {
  open: boolean;
  mode: "create" | "edit";
  /** Existing customer when mode === "edit". */
  editingCustomer?: CustomerRecord | null;
  /** Lock customer type change when historical financial transactions exist. */
  typeLocked?: boolean;
  /** All existing customers (active + archived) used strictly for duplicate detection. */
  existingCustomers: readonly CustomerRecord[];
  /** Optional initial type when creating from context (e.g. Billing). */
  defaultType?: CustomerType;
  onClose: () => void;
  onSave: (values: CustomerFormValues) => CustomerRecord;
  /** Optional callback when user taps "View Existing Customer" in a duplicate alert. */
  onViewExisting?: (customer: CustomerRecord) => void;
  /** Optional callback after saving in "create" mode (e.g. Billing inline selector). */
  onCreated?: (customer: CustomerRecord) => void;
}

/**
 * Reusable Add / Edit Customer Form (mobile bottom sheet / desktop modal).
 *
 * - Dynamic fields by customer type ([Wholesale] [Retail]).
 * - Collapsible "Additional Details" keeps fast creation ergonomic.
 * - Blocks exact duplicates (including archived records) and warns on similar
 *   or shared-phone records without ever auto-merging.
 * - Protects unsaved changes on Cancel / backdrop / Escape.
 */
export function CustomerForm({
  open,
  mode,
  editingCustomer = null,
  typeLocked = false,
  existingCustomers,
  defaultType = "wholesale",
  onClose,
  onSave,
  onViewExisting,
  onCreated,
}: CustomerFormProps) {
  const initialRef = useRef<CustomerFormValues>(
    createEmptyCustomerFormValues(defaultType),
  );
  const [values, setValues] = useState<CustomerFormValues>(initialRef.current);
  const [errors, setErrors] = useState<CustomerFormErrors>({});
  const [showAdditional, setShowAdditional] = useState(false);
  const [duplicateMatches, setDuplicateMatches] = useState<
    CustomerDuplicateMatch[]
  >([]);
  const [pendingAddAnother, setPendingAddAnother] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    const base =
      mode === "edit" && editingCustomer
        ? customerRecordToFormValues(editingCustomer)
        : createEmptyCustomerFormValues(defaultType);
    initialRef.current = base;
    setValues(base);
    setErrors({});
    setDuplicateMatches([]);
    setPendingAddAnother(false);
    setConfirmDiscardOpen(false);
    setSubmitting(false);
    submitLockRef.current = false;
    setShowAdditional(
      Boolean(
        mode === "edit" &&
        editingCustomer &&
        (editingCustomer.alternativePhone ||
          editingCustomer.address ||
          editingCustomer.district ||
          editingCustomer.pinCode ||
          editingCustomer.email ||
          editingCustomer.notes),
      ),
    );
  }, [open, mode, editingCustomer, defaultType]);

  const isDirty = hasCustomerFormChanges(values, initialRef.current);
  const hasExactDuplicate = duplicateMatches.some(
    (m) => m.severity === "exact",
  );

  function setField<K extends keyof CustomerFormValues>(
    field: K,
    value: CustomerFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (duplicateMatches.length > 0) {
      setDuplicateMatches([]);
    }
  }

  function requestClose() {
    if (isDirty) {
      setConfirmDiscardOpen(true);
      return;
    }
    onClose();
  }

  function commitSave(addAnother: boolean) {
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const saved = onSave(values);
      if (mode === "create") {
        onCreated?.(saved);
      }
      if (addAnother && mode === "create") {
        const fresh = createEmptyCustomerFormValues(values.customerType);
        initialRef.current = fresh;
        setValues(fresh);
        setErrors({});
        setDuplicateMatches([]);
        setShowAdditional(false);
      } else {
        onClose();
      }
    } finally {
      setSubmitting(false);
      submitLockRef.current = false;
    }
  }

  function handleAttemptSave(addAnother: boolean) {
    if (submitLockRef.current) return;
    const validationErrors = validateCustomerForm(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      if (
        validationErrors.alternativePhone ||
        validationErrors.email ||
        validationErrors.pinCode
      ) {
        setShowAdditional(true);
      }
      return;
    }

    const matches = detectDuplicateCustomers(
      values,
      existingCustomers,
      mode === "edit" ? editingCustomer?.accountId : undefined,
    );
    if (matches.length > 0) {
      setDuplicateMatches(matches);
      setPendingAddAnother(addAnother);
      return;
    }

    commitSave(addAnother);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    handleAttemptSave(false);
  }

  const title = mode === "edit" ? "Edit Customer" : "Add Customer";

  return (
    <BottomSheet open={open} title={title} onClose={requestClose}>
      {confirmDiscardOpen ? (
        <div
          data-testid="customer-discard-dialog"
          className="flex flex-col gap-3.5"
        >
          <h3 className="text-[16px] font-bold text-fg-primary">
            Discard unsaved changes?
          </h3>
          <p className="text-[14px] leading-5 text-fg-secondary">
            Your unsaved customer details will be lost.
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              variant="outline"
              data-testid="customer-discard-continue"
              onClick={() => setConfirmDiscardOpen(false)}
            >
              Continue Editing
            </Button>
            <Button
              variant="outline"
              data-testid="customer-discard-confirm"
              onClick={() => {
                setConfirmDiscardOpen(false);
                onClose();
              }}
              className="border-error-border bg-error-soft text-error-text hover:border-error-solid hover:bg-error-soft/80"
            >
              Discard Changes
            </Button>
          </div>
        </div>
      ) : duplicateMatches.length > 0 ? (
        <div
          data-testid="customer-duplicate-panel"
          className="flex max-h-[70dvh] flex-col gap-3.5 overflow-y-auto"
        >
          <div
            className={[
              "flex items-start gap-2.5 rounded-lg border p-3",
              hasExactDuplicate
                ? "border-error-border bg-error-soft text-error-text"
                : "border-warning-border bg-warning-soft text-warning-text",
            ].join(" ")}
          >
            {hasExactDuplicate ? (
              <AlertCircle
                size={18}
                strokeWidth={2.2}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle
                size={18}
                strokeWidth={2.2}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0 text-[13px] leading-5">
              <p className="font-bold text-fg-primary">
                {hasExactDuplicate
                  ? "Customer already exists"
                  : "Possible existing customer"}
              </p>
              <p className="mt-0.5">
                {hasExactDuplicate
                  ? "Exact duplicate customer records cannot be saved."
                  : "Shared contact numbers or similar names are allowed when creating a separate customer. Review below before continuing."}
              </p>
            </div>
          </div>

          <ul className="flex flex-col gap-2">
            {duplicateMatches.map((match) => (
              <li
                key={match.customer.accountId}
                data-testid={`duplicate-match-${match.customer.reference}`}
                className="flex flex-col gap-2 rounded-lg border border-edge-default bg-surface p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words text-[14px] font-semibold text-fg-primary">
                      {match.displayName}
                    </p>
                    <p className="ds-numeric text-[12px] text-fg-secondary">
                      {[
                        match.customer.location,
                        match.customer.primaryPhone
                          ? maskPhoneNumber(match.customer.primaryPhone)
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" · ") || match.customer.reference}
                    </p>
                  </div>
                  <span className="ds-numeric shrink-0 text-[11px] font-medium text-fg-muted">
                    {match.customer.reference}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {match.reasons.map((reason) => (
                    <span
                      key={reason}
                      className="rounded-full border border-edge-subtle bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-fg-secondary"
                    >
                      {reason}
                    </span>
                  ))}
                </div>
                {onViewExisting && (
                  <button
                    type="button"
                    data-testid={`view-existing-${match.customer.reference}`}
                    onClick={() => {
                      onClose();
                      onViewExisting(match.customer);
                    }}
                    className="ds-focus-ring inline-flex min-h-touch w-full items-center justify-center rounded-md border border-edge-default bg-surface-subtle px-3 text-[13px] font-semibold text-fg-brand hover:bg-brand-primary-soft/60"
                  >
                    View Existing Customer
                  </button>
                )}
              </li>
            ))}
          </ul>

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row">
            <Button
              variant="outline"
              fullWidth
              data-testid="duplicate-return-to-form"
              onClick={() => setDuplicateMatches([])}
            >
              Return to Form
            </Button>
            {!hasExactDuplicate && (
              <Button
                variant="primary"
                fullWidth
                data-testid="duplicate-save-separate"
                disabled={submitting}
                onClick={() => commitSave(pendingAddAnother)}
              >
                Save Separate Customer
              </Button>
            )}
          </div>
        </div>
      ) : (
        <form
          noValidate
          data-testid="customer-form"
          onSubmit={handleSubmit}
          className="flex max-h-[72dvh] flex-col gap-3.5 overflow-y-auto pr-0.5"
        >
          {/* Customer Type Selector */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-fg-primary">
                Customer Type
              </span>
              {typeLocked && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-fg-muted">
                  <Lock size={12} strokeWidth={2} aria-hidden="true" />
                  <span>Locked</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-edge-subtle bg-surface-subtle p-1">
              {(["wholesale", "retail"] as const).map((typeOption) => {
                const selected = values.customerType === typeOption;
                const disabled = mode === "edit" && typeLocked;
                return (
                  <button
                    key={typeOption}
                    type="button"
                    disabled={disabled}
                    aria-pressed={selected}
                    data-testid={`customer-type-toggle-${typeOption}`}
                    onClick={() => {
                      if (disabled) return;
                      setField("customerType", typeOption);
                      setErrors({});
                    }}
                    className={[
                      "ds-focus-ring inline-flex min-h-touch items-center justify-center rounded-md text-[14px] font-semibold transition-colors duration-100",
                      selected
                        ? "bg-brand-primary text-fg-inverse shadow-xs"
                        : "text-fg-secondary hover:bg-surface hover:text-fg-primary",
                      disabled && !selected
                        ? "cursor-not-allowed opacity-50"
                        : "",
                    ].join(" ")}
                  >
                    {typeOption === "wholesale" ? "Wholesale" : "Retail"}
                  </button>
                );
              })}
            </div>
            {mode === "edit" && typeLocked && (
              <p className="text-[11px] leading-4 text-fg-muted">
                Customer type cannot be changed because historical transactions
                exist.
              </p>
            )}
          </div>

          {/* Immutable Reference note in Edit mode */}
          {mode === "edit" && editingCustomer && (
            <p className="ds-numeric rounded-md border border-edge-subtle bg-surface-subtle px-3 py-2 text-[12px] text-fg-secondary">
              Customer Reference:{" "}
              <span className="font-semibold text-fg-primary">
                {editingCustomer.reference}
              </span>
            </p>
          )}

          {/* Core Dynamic Fields */}
          {values.customerType === "wholesale" ? (
            <>
              <TextInput
                id="customer-shop-name"
                data-testid="input-shop-name"
                label="Shop Name"
                required
                value={values.shopName}
                placeholder="e.g. Malabar Home Appliance Service"
                error={errors.shopName}
                onChange={(e) => setField("shopName", e.target.value)}
              />
              <TextInput
                id="customer-primary-phone"
                data-testid="input-primary-phone"
                label="Primary Phone Number"
                required
                type="tel"
                inputMode="tel"
                value={values.primaryPhone}
                placeholder="e.g. 98000 00101 or 0483-2760101"
                error={errors.primaryPhone}
                onChange={(e) => setField("primaryPhone", e.target.value)}
              />
              <TextInput
                id="customer-location"
                data-testid="input-location"
                label="Location"
                required
                value={values.location}
                placeholder="e.g. Manjeri"
                error={errors.location}
                onChange={(e) => setField("location", e.target.value)}
              />
              <TextInput
                id="customer-contact-person"
                data-testid="input-contact-person"
                label="Owner / Contact Person"
                value={values.contactPerson}
                placeholder="Optional contact name"
                onChange={(e) => setField("contactPerson", e.target.value)}
              />
            </>
          ) : (
            <>
              <TextInput
                id="customer-name"
                data-testid="input-customer-name"
                label="Customer Name"
                required
                value={values.customerName}
                placeholder="Enter customer name"
                error={errors.customerName}
                onChange={(e) => setField("customerName", e.target.value)}
              />
              <TextInput
                id="customer-retail-phone"
                data-testid="input-primary-phone"
                label="Phone Number"
                type="tel"
                inputMode="tel"
                value={values.primaryPhone}
                placeholder="Optional mobile or landline"
                error={errors.primaryPhone}
                onChange={(e) => setField("primaryPhone", e.target.value)}
              />
              <TextInput
                id="customer-retail-location"
                data-testid="input-location"
                label="Location"
                value={values.location}
                placeholder="Optional town or area"
                onChange={(e) => setField("location", e.target.value)}
              />
              <p className="text-[11px] leading-4 text-fg-muted">
                Walk-in fully paid retail sales may stay anonymous in Billing.
                Registered retail minimum is a prototype assumption.
              </p>
            </>
          )}

          {/* Collapsible Additional Details */}
          <div className="overflow-hidden rounded-lg border border-edge-subtle bg-surface">
            <button
              type="button"
              aria-expanded={showAdditional}
              data-testid="toggle-additional-details"
              onClick={() => setShowAdditional((prev) => !prev)}
              className="ds-focus-ring flex min-h-touch w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-[13px] font-semibold text-fg-primary hover:bg-surface-subtle"
            >
              <span>Additional Details</span>
              <ChevronDown
                size={17}
                strokeWidth={2}
                aria-hidden="true"
                className={[
                  "text-fg-muted transition-transform duration-150",
                  showAdditional ? "rotate-180" : "",
                ].join(" ")}
              />
            </button>

            {showAdditional && (
              <div className="flex flex-col gap-3 border-t border-edge-subtle bg-surface-subtle/50 p-3.5">
                <TextInput
                  id="customer-alt-phone"
                  data-testid="input-alt-phone"
                  label="Alternative Phone Number"
                  type="tel"
                  inputMode="tel"
                  value={values.alternativePhone}
                  placeholder="Optional second number"
                  error={errors.alternativePhone}
                  onChange={(e) => setField("alternativePhone", e.target.value)}
                />
                <TextInput
                  id="customer-address"
                  label="Full Address"
                  value={values.address}
                  placeholder="Building, street, landmark"
                  onChange={(e) => setField("address", e.target.value)}
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <TextInput
                    id="customer-district"
                    label="District"
                    value={values.district}
                    placeholder="e.g. Malappuram"
                    onChange={(e) => setField("district", e.target.value)}
                  />
                  <TextInput
                    id="customer-state"
                    label="State"
                    value={values.state}
                    placeholder="Kerala"
                    onChange={(e) => setField("state", e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <TextInput
                    id="customer-pin"
                    data-testid="input-pin-code"
                    label="PIN Code"
                    inputMode="numeric"
                    maxLength={6}
                    value={values.pinCode}
                    placeholder="6-digit PIN"
                    error={errors.pinCode}
                    onChange={(e) => setField("pinCode", e.target.value)}
                  />
                  <TextInput
                    id="customer-email"
                    data-testid="input-email"
                    label="Email"
                    type="email"
                    inputMode="email"
                    value={values.email}
                    placeholder="name@example.com"
                    error={errors.email}
                    onChange={(e) => setField("email", e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="customer-notes"
                    className="text-[13px] font-medium text-fg-primary"
                  >
                    Notes
                  </label>
                  <textarea
                    id="customer-notes"
                    rows={2}
                    value={values.notes}
                    placeholder="Delivery preference or non-financial note"
                    onChange={(e) => setField("notes", e.target.value)}
                    className="ds-focus-ring w-full rounded-md border border-edge-default bg-surface px-3 py-2 text-[14px] text-fg-primary placeholder:text-fg-muted focus:border-edge-focus"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Sticky-style Action Footer */}
          <div className="flex flex-col gap-2 border-t border-edge-subtle pt-3">
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                data-testid="customer-form-cancel"
                onClick={requestClose}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                type="submit"
                disabled={submitting}
                data-testid="customer-form-save"
              >
                {mode === "edit" ? "Save Changes" : "Save Customer"}
              </Button>
            </div>
            {mode === "create" && (
              <Button
                variant="outline"
                fullWidth
                disabled={submitting}
                data-testid="customer-form-save-another"
                onClick={() => handleAttemptSave(true)}
              >
                Save &amp; Add Another
              </Button>
            )}
          </div>
        </form>
      )}
    </BottomSheet>
  );
}
