import { KeyRound, LogOut, Shield, Smartphone } from "lucide-react";
import { formatStaffDate } from "./staffRules";
import type { StaffMember, StaffRole } from "./types";

export interface AccountSecuritySectionProps {
  member: StaffMember;
  actorRole: StaffRole;
  onBackendPendingNotice: (title: string, message: string) => void;
}

/**
 * Owner-only Account Security UI.
 * - Never stores passwords, PINs, tokens, or credentials in localStorage.
 * - Never simulates real password resets or session revocation; clearly marks
 *   backend-dependent actions as pending integration.
 */
export function AccountSecuritySection({
  member,
  actorRole,
  onBackendPendingNotice,
}: AccountSecuritySectionProps) {
  if (actorRole !== "owner") return null;

  const sessions = member.sampleSessions ?? [
    {
      id: "sess-demo-1",
      deviceName: "Shop Counter Phone (Sample)",
      platform: "Android Chrome",
      lastActiveAt: member.lastActivityAt ?? member.createdAt,
      locationLabel: "Kerala (Sample)",
      isCurrentDemo: member.role === "owner",
    },
  ];

  const notifyPending = (title: string) => {
    onBackendPendingNotice(
      title,
      "Backend authentication integration is pending. This action is shown as a UI preview only and does not reset passwords or revoke real sessions.",
    );
  };

  return (
    <section
      data-testid="staff-security-section"
      className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Shield size={16} className="text-fg-brand" />
          <h2 className="text-[14px] font-bold text-fg-primary">
            Account Security
          </h2>
        </div>
        <span className="rounded bg-surface-subtle px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-fg-muted">
          Backend Pending
        </span>
      </div>

      <dl className="grid grid-cols-1 gap-2 rounded-lg border border-edge-subtle bg-surface-subtle/40 p-2.5 text-[12px] sm:grid-cols-2">
        <div>
          <dt className="text-fg-muted">Account Status</dt>
          <dd className="font-semibold capitalize text-fg-primary">
            {member.status}
          </dd>
        </div>
        <div>
          <dt className="text-fg-muted">Last Recorded Login</dt>
          <dd className="font-semibold text-fg-primary">
            {member.lastActivityAt
              ? formatStaffDate(member.lastActivityAt)
              : "Not recorded"}
          </dd>
        </div>
      </dl>

      <div className="flex flex-col gap-1.5">
        <p className="text-[12px] font-semibold text-fg-secondary">
          Devices &amp; Sessions (Sample)
        </p>
        <ul className="divide-y divide-edge-subtle rounded-lg border border-edge-subtle">
          {sessions.map((s) => (
            <li
              key={s.id}
              className="flex items-center justify-between gap-2 px-3 py-2 text-[12px]"
            >
              <div className="flex min-w-0 items-center gap-2">
                <Smartphone size={15} className="shrink-0 text-fg-muted" />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-fg-primary">
                    {s.deviceName}
                  </p>
                  <p className="truncate text-[11px] text-fg-muted">
                    {s.platform} · {formatStaffDate(s.lastActiveAt)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => notifyPending("Revoke Session")}
                className="ds-focus-ring min-h-[36px] shrink-0 rounded-md border border-edge-default bg-surface px-2.5 text-[11px] font-semibold text-fg-secondary hover:bg-surface-subtle"
              >
                Revoke
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => notifyPending("Password Reset Request")}
          className="ds-focus-ring inline-flex min-h-touch items-center justify-center gap-1.5 rounded-md border border-edge-default bg-surface px-3 text-[13px] font-semibold text-fg-primary hover:bg-surface-subtle"
        >
          <KeyRound size={15} />
          <span>Password Reset Request</span>
        </button>
        <button
          type="button"
          onClick={() => notifyPending("Sign Out All Devices")}
          className="ds-focus-ring inline-flex min-h-touch items-center justify-center gap-1.5 rounded-md border border-warning-border bg-warning-soft/70 px-3 text-[13px] font-semibold text-warning-text hover:bg-warning-soft"
        >
          <LogOut size={15} />
          <span>Sign Out All Devices</span>
        </button>
      </div>
    </section>
  );
}
