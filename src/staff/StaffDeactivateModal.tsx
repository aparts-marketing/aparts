import { AlertTriangle, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "../design-system";
import { BottomSheet } from "../layout/Overlay";
import { canDeactivateMember, STAFF_ROLE_LABELS } from "./staffRules";
import type { StaffMember, StaffRole } from "./types";

export interface StaffDeactivateModalProps {
  open: boolean;
  member: StaffMember | null;
  allMembers: readonly StaffMember[];
  actorRole: StaffRole;
  onCancel: () => void;
  onConfirm: (member: StaffMember, reason: string) => void;
}

export function StaffDeactivateModal({
  open,
  member,
  allMembers,
  actorRole,
  onCancel,
  onConfirm,
}: StaffDeactivateModalProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReason("");
      setError(null);
    }
  }, [open, member?.id]);

  const guard = member
    ? canDeactivateMember(member, allMembers, actorRole)
    : { allowed: false, reason: null };

  const handleSubmit = () => {
    if (!member) return;
    if (!guard.allowed) {
      setError(guard.reason ?? "Cannot deactivate this account.");
      return;
    }
    try {
      onConfirm(member, reason.trim());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not deactivate account.",
      );
    }
  };

  return (
    <BottomSheet
      open={Boolean(open && member)}
      title="Deactivate Staff Account?"
      onClose={onCancel}
    >
      {member && (
        <div
          data-testid="staff-deactivate-modal"
          className="flex flex-col gap-3 text-[13px]"
        >
          <div className="rounded-lg border border-edge-subtle bg-surface-subtle/60 p-3">
            <p className="text-[14px] font-bold text-fg-primary">
              {member.fullName}
            </p>
            <p className="mt-0.5 text-[12px] text-fg-secondary">
              {STAFF_ROLE_LABELS[member.role]} ·{" "}
              <span className="ds-numeric">{member.staffRef}</span> · Currently{" "}
              <strong className="capitalize">{member.status}</strong>
            </p>
          </div>

          {!guard.allowed ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-error-border bg-error-soft p-3 text-[12px] leading-4.5 text-error-text"
            >
              <ShieldAlert size={16} className="mt-0.5 shrink-0" />
              <p className="font-semibold">{guard.reason}</p>
            </div>
          ) : (
            <div
              role="note"
              className="flex items-start gap-2 rounded-lg border border-warning-border bg-warning-soft/70 p-3 text-[12px] leading-4.5 text-warning-text"
            >
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <div className="flex flex-col gap-1">
                <p>
                  <strong>Access impact:</strong> This account will be marked
                  Inactive and blocked from assigned business actions. All
                  historical bills, stock adjustments, and staff attribution
                  remain intact.
                </p>
                <p className="opacity-90">
                  Live session revocation will apply once backend authentication
                  is connected (demo preview only).
                </p>
              </div>
            </div>
          )}

          {guard.allowed && (
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-fg-secondary">
                Reason for deactivation (optional)
              </span>
              <textarea
                rows={2}
                data-testid="staff-deactivate-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Left job, role ended, temporary pause"
                className="ds-focus-ring w-full rounded-lg border border-edge-default bg-surface px-3 py-2 text-[14px] text-fg-primary placeholder:text-fg-muted"
              />
            </label>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-error-border bg-error-soft px-3 py-2 text-[12px] font-medium text-error-text"
            >
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row">
            <Button variant="outline" fullWidth onClick={onCancel}>
              Cancel
            </Button>
            {guard.allowed && (
              <button
                type="button"
                data-testid="staff-deactivate-confirm"
                onClick={handleSubmit}
                className="ds-focus-ring inline-flex min-h-touch w-full items-center justify-center rounded-md border border-error-border bg-error-text px-4 text-[14px] font-semibold text-white transition-opacity hover:opacity-95"
              >
                Deactivate Account
              </button>
            )}
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
