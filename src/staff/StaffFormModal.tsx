import { AlertTriangle, Camera, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "../design-system";
import { BottomSheet } from "../layout/Overlay";
import { StaffAvatar } from "./StaffAvatar";
import {
  generateNextStaffRef,
  STAFF_ROLE_DESCRIPTIONS,
  STAFF_ROLE_LABELS,
  validateStaffForm,
} from "./staffRules";
import type {
  StaffFormValues,
  StaffMember,
  StaffRole,
  StaffValidationErrors,
} from "./types";

export interface StaffFormModalProps {
  open: boolean;
  editingMember: StaffMember | null;
  allMembers: readonly StaffMember[];
  actorRole: StaffRole;
  onCancel: () => void;
  onSubmit: (values: StaffFormValues) => void;
}

function todayIsoDate(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function buildInitialValues(
  editingMember: StaffMember | null,
  allMembers: readonly StaffMember[],
): StaffFormValues {
  if (editingMember) {
    return {
      fullName: editingMember.fullName,
      mobile: editingMember.mobile,
      email: editingMember.email ?? "",
      profilePhotoUrl: editingMember.profilePhotoUrl,
      staffRef: editingMember.staffRef,
      role: editingMember.role,
      joiningDate: editingMember.joiningDate,
      notes: editingMember.notes,
      status: editingMember.status,
    };
  }
  return {
    fullName: "",
    mobile: "",
    email: "",
    profilePhotoUrl: null,
    staffRef: generateNextStaffRef(allMembers),
    role: "admin",
    joiningDate: todayIsoDate(),
    notes: "",
    status: "active",
  };
}

export function StaffFormModal({
  open,
  editingMember,
  allMembers,
  actorRole,
  onCancel,
  onSubmit,
}: StaffFormModalProps) {
  const [values, setValues] = useState<StaffFormValues>(() =>
    buildInitialValues(editingMember, allMembers),
  );
  const [initialSnap, setInitialSnap] = useState("");
  const [errors, setErrors] = useState<StaffValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [showRoleChangeConfirm, setShowRoleChangeConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      const next = buildInitialValues(editingMember, allMembers);
      setValues(next);
      setInitialSnap(JSON.stringify(next));
      setErrors({});
      setSubmitError(null);
      setShowDiscardConfirm(false);
      setShowRoleChangeConfirm(false);
    }
  }, [open, editingMember?.id]);

  const isDirty = useMemo(
    () => initialSnap !== "" && JSON.stringify(values) !== initialSnap,
    [values, initialSnap],
  );

  const isRoleChanged = Boolean(
    editingMember && editingMember.role !== values.role,
  );

  const update = <K extends keyof StaffFormValues>(
    key: K,
    val: StaffFormValues[K],
  ) => {
    setValues((prev) => ({ ...prev, [key]: val }));
    setSubmitError(null);
    if (key in errors) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const handlePhotoFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setSubmitError("Please select a valid image file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        update("profilePhotoUrl", reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const requestClose = () => {
    if (isDirty) {
      setShowDiscardConfirm(true);
      return;
    }
    onCancel();
  };

  const commitSave = () => {
    const check = validateStaffForm(
      values,
      allMembers,
      actorRole,
      editingMember?.id ?? null,
    );
    if (!check.valid) {
      setErrors(check.errors);
      setShowRoleChangeConfirm(false);
      return;
    }
    try {
      onSubmit(values);
      setShowRoleChangeConfirm(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Could not save staff record.",
      );
      setShowRoleChangeConfirm(false);
    }
  };

  const handleSaveClick = () => {
    const check = validateStaffForm(
      values,
      allMembers,
      actorRole,
      editingMember?.id ?? null,
    );
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    if (isRoleChanged && !showRoleChangeConfirm) {
      setShowRoleChangeConfirm(true);
      return;
    }
    commitSave();
  };

  return (
    <BottomSheet
      open={open}
      title={editingMember ? "Edit Staff" : "Add Staff"}
      onClose={requestClose}
    >
      <div
        data-testid="staff-form-modal"
        className="flex flex-col gap-3 pb-2 text-[13px]"
      >
        {/* Optional local profile photo */}
        <div className="flex items-center gap-3 rounded-lg border border-edge-subtle bg-surface-subtle/50 p-2.5">
          <StaffAvatar
            name={values.fullName || "New Staff"}
            photoUrl={values.profilePhotoUrl}
            role={values.role}
            status={values.status}
            size="lg"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="ds-focus-ring inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-edge-default bg-surface px-2.5 text-[12px] font-semibold text-fg-primary hover:bg-surface-subtle"
              >
                <Camera size={14} aria-hidden="true" />
                <span>{values.profilePhotoUrl ? "Change" : "Add Photo"}</span>
              </button>
              {values.profilePhotoUrl && (
                <button
                  type="button"
                  aria-label="Remove profile photo"
                  onClick={() => update("profilePhotoUrl", null)}
                  className="ds-focus-ring inline-flex h-[38px] w-[38px] items-center justify-center rounded-md border border-error-border bg-error-soft/70 text-error-text"
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              )}
            </div>
            <p className="text-[11px] text-fg-muted">
              Optional · Ref:{" "}
              <span className="ds-numeric font-semibold text-fg-secondary">
                {values.staffRef}
              </span>
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                handlePhotoFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
        </div>

        {/* Full Name */}
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-semibold text-fg-secondary">
            Full Name <span className="text-error-solid">*</span>
          </span>
          <input
            type="text"
            data-testid="staff-form-name"
            value={values.fullName}
            onChange={(e) => update("fullName", e.target.value)}
            placeholder="e.g. Kiran Kumar"
            className={[
              "ds-focus-ring min-h-touch w-full rounded-md border bg-surface px-3 text-[16px] text-fg-primary",
              errors.fullName ? "border-error-border" : "border-edge-default",
            ].join(" ")}
          />
          {errors.fullName && (
            <span className="text-[12px] font-medium text-error-text">
              {errors.fullName}
            </span>
          )}
        </label>

        {/* Mobile Number */}
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-semibold text-fg-secondary">
            Mobile Number <span className="text-error-solid">*</span>
          </span>
          <input
            type="tel"
            inputMode="tel"
            data-testid="staff-form-mobile"
            value={values.mobile}
            onChange={(e) => update("mobile", e.target.value)}
            placeholder="10-digit Indian mobile (e.g. 9847000099)"
            className={[
              "ds-focus-ring ds-numeric min-h-touch w-full rounded-md border bg-surface px-3 text-[16px] text-fg-primary",
              errors.mobile ? "border-error-border" : "border-edge-default",
            ].join(" ")}
          />
          {errors.mobile && (
            <span className="text-[12px] font-medium text-error-text">
              {errors.mobile}
            </span>
          )}
        </label>

        {/* Email (optional) */}
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-semibold text-fg-secondary">
            Email (optional)
          </span>
          <input
            type="email"
            data-testid="staff-form-email"
            value={values.email}
            onChange={(e) => update("email", e.target.value)}
            placeholder="name@demo-aparts.example"
            className={[
              "ds-focus-ring min-h-touch w-full rounded-md border bg-surface px-3 text-[16px] text-fg-primary",
              errors.email ? "border-error-border" : "border-edge-default",
            ].join(" ")}
          />
          {errors.email && (
            <span className="text-[12px] font-medium text-error-text">
              {errors.email}
            </span>
          )}
        </label>

        {/* Role & Joining Date */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-semibold text-fg-secondary">
              Role <span className="text-error-solid">*</span>
            </span>
            <select
              data-testid="staff-form-role"
              value={values.role}
              onChange={(e) => update("role", e.target.value as StaffRole)}
              className={[
                "ds-focus-ring min-h-touch rounded-md border bg-surface px-2.5 text-[14px] text-fg-primary",
                errors.role ? "border-error-border" : "border-edge-default",
              ].join(" ")}
            >
              <option value="admin">{STAFF_ROLE_LABELS.admin}</option>
              <option value="owner">{STAFF_ROLE_LABELS.owner}</option>
            </select>
            {errors.role && (
              <span className="text-[12px] font-medium text-error-text">
                {errors.role}
              </span>
            )}
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-semibold text-fg-secondary">
              Joining Date <span className="text-error-solid">*</span>
            </span>
            <input
              type="date"
              data-testid="staff-form-joining"
              value={values.joiningDate}
              onChange={(e) => update("joiningDate", e.target.value)}
              className={[
                "ds-focus-ring min-h-touch rounded-md border bg-surface px-2.5 text-[14px] text-fg-primary",
                errors.joiningDate
                  ? "border-error-border"
                  : "border-edge-default",
              ].join(" ")}
            />
            {errors.joiningDate && (
              <span className="text-[12px] font-medium text-error-text">
                {errors.joiningDate}
              </span>
            )}
          </label>
        </div>

        <p className="rounded-md bg-surface-subtle px-2.5 py-2 text-[11px] leading-4 text-fg-secondary">
          <strong>{STAFF_ROLE_LABELS[values.role]}:</strong>{" "}
          {STAFF_ROLE_DESCRIPTIONS[values.role]}
        </p>

        {/* Account Status */}
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-semibold text-fg-secondary">
            Account Status
          </span>
          <select
            data-testid="staff-form-status"
            value={values.status}
            onChange={(e) =>
              update("status", e.target.value as StaffFormValues["status"])
            }
            className="ds-focus-ring min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[14px] text-fg-primary"
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>

        {/* Optional Notes */}
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-semibold text-fg-secondary">
            Notes (optional)
          </span>
          <textarea
            rows={2}
            data-testid="staff-form-notes"
            value={values.notes}
            onChange={(e) => update("notes", e.target.value)}
            placeholder="Shift, responsibility, or onboarding note"
            className="ds-focus-ring w-full rounded-md border border-edge-default bg-surface px-3 py-2 text-[14px] text-fg-primary placeholder:text-fg-muted"
          />
        </label>

        <p className="text-[11px] text-fg-muted">
          Demo record only — no real password, login account, or invitation SMS
          is created.
        </p>

        {submitError && (
          <p
            role="alert"
            className="rounded-lg border border-error-border bg-error-soft px-3 py-2 text-[12px] font-medium text-error-text"
          >
            {submitError}
          </p>
        )}

        {/* Sensitive Role Change Confirmation */}
        {showRoleChangeConfirm && editingMember && (
          <div
            role="alert"
            className="flex flex-col gap-2 rounded-lg border border-warning-border bg-warning-soft/80 p-3 text-[12px] text-warning-text"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <p>
                Change role from{" "}
                <strong>{STAFF_ROLE_LABELS[editingMember.role]}</strong> to{" "}
                <strong>{STAFF_ROLE_LABELS[values.role]}</strong>? Permissions
                will reset to the new role defaults. Historical attribution is
                preserved.
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                fullWidth
                onClick={() => setShowRoleChangeConfirm(false)}
              >
                Review
              </Button>
              <Button variant="primary" fullWidth onClick={commitSave}>
                Confirm Change
              </Button>
            </div>
          </div>
        )}

        {/* Unsaved Changes Discard Guard */}
        {showDiscardConfirm && (
          <div
            role="alert"
            className="flex flex-col gap-2 rounded-lg border border-warning-border bg-warning-soft/80 p-3 text-[12px] text-warning-text"
          >
            <p className="font-semibold">Discard unsaved staff details?</p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                fullWidth
                onClick={() => setShowDiscardConfirm(false)}
              >
                Keep Editing
              </Button>
              <button
                type="button"
                onClick={onCancel}
                className="ds-focus-ring inline-flex min-h-touch w-full items-center justify-center rounded-md border border-error-border bg-error-text px-3 text-[13px] font-semibold text-white"
              >
                Discard
              </button>
            </div>
          </div>
        )}

        {/* Sticky Bottom Save Action */}
        {!showRoleChangeConfirm && !showDiscardConfirm && (
          <div className="sticky bottom-0 -mx-1 flex gap-2 border-t border-edge-subtle bg-surface/95 px-1 pt-2.5 backdrop-blur-sm">
            <Button variant="outline" fullWidth onClick={requestClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              fullWidth
              data-testid="staff-form-save"
              onClick={handleSaveClick}
            >
              {editingMember ? "Save Changes" : "Save Staff"}
            </Button>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
