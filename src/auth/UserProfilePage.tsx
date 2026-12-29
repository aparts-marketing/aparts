import { KeyRound, LogOut, ShieldCheck, WifiOff } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Button, StatusBadge } from "../design-system";
import type { DemoSessionRecord } from "./sessionService";

export interface UserProfilePageProps {
  session: DemoSessionRecord;
  isOnline: boolean;
  onChangePassword: () => void;
  onLogoutConfirmed: () => void;
  onSimulateExpiry?: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

function formatIst(isoOrMs: string | number): string {
  const d = new Date(isoOrMs);
  if (Number.isNaN(d.getTime())) return String(isoOrMs);
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(d);
}

export function UserProfilePage({
  session,
  isOnline,
  onChangePassword,
  onLogoutConfirmed,
  onSimulateExpiry,
}: UserProfilePageProps) {
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  return (
    <div
      data-testid="user-profile-page"
      className="mx-auto flex w-full max-w-md flex-col gap-3 px-4 py-4 pb-[calc(5rem+env(safe-area-inset-bottom))]"
    >
      {!isOnline && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-warning-border bg-warning-soft px-3 py-2.5 text-[12px] text-warning-text"
        >
          <WifiOff size={15} className="mt-0.5 shrink-0" />
          <span>Offline. Your current session can continue until expiry.</span>
        </div>
      )}

      {/* Profile Card */}
      <section className="rounded-2xl border border-edge-subtle bg-surface p-5 text-center shadow-xs">
        <span className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-full bg-brand-primary-soft text-[22px] font-bold text-fg-brand">
          {getInitials(session.user.displayName)}
        </span>
        <h1 className="mt-3 text-[20px] font-bold text-fg-primary">
          {session.user.displayName}
        </h1>
        <p className="text-[13px] text-fg-secondary">
          {session.user.identifier}
        </p>
        <div className="mt-2.5 flex flex-wrap justify-center gap-1.5">
          <StatusBadge variant="info">
            {session.user.role === "owner" ? "Owner" : "Staff (Admin)"}
          </StatusBadge>
          <StatusBadge variant="success">Active</StatusBadge>
          {session.user.isDemo && (
            <StatusBadge variant="warning">DEMO</StatusBadge>
          )}
        </div>
      </section>

      {/* Session Info */}
      <section className="rounded-xl border border-edge-subtle bg-surface px-4 py-3 text-[13px]">
        <div className="mb-2 flex items-center gap-1.5 font-bold text-fg-primary">
          <ShieldCheck size={16} className="text-fg-brand" />
          <span>Session Information</span>
        </div>
        <dl className="divide-y divide-edge-subtle text-[12px]">
          <div className="flex justify-between gap-2 py-2">
            <dt className="text-fg-muted">Account Status</dt>
            <dd className="font-semibold text-success-text">
              {session.user.isDemo ? "Active (Demo)" : "Active"}
            </dd>
          </div>
          <div className="flex justify-between gap-2 py-2">
            <dt className="text-fg-muted">Last Login</dt>
            <dd className="ds-numeric font-medium text-fg-primary">
              {formatIst(session.lastLoginAt)}
            </dd>
          </div>
          <div className="flex justify-between gap-2 py-2">
            <dt className="text-fg-muted">Session Expires</dt>
            <dd className="ds-numeric font-medium text-fg-primary">
              {formatIst(session.expiresAtMs)}
            </dd>
          </div>
          <div className="flex justify-between gap-2 py-2">
            <dt className="text-fg-muted">Storage Mode</dt>
            <dd className="font-medium text-fg-primary">
              {!session.user.isDemo
                ? "This browser"
                : session.rememberMe
                  ? "Remember Me (localStorage)"
                  : "Current Tab (sessionStorage)"}
            </dd>
          </div>
        </dl>
      </section>

      {/* Actions */}
      <section className="flex flex-col gap-2">
        <Button
          type="button"
          variant="outline"
          leadingIcon={<KeyRound />}
          onClick={onChangePassword}
          className="min-h-touch w-full"
        >
          Change Password
        </Button>

        {onSimulateExpiry && (
          <Button
            type="button"
            variant="outline"
            onClick={onSimulateExpiry}
            className="min-h-touch w-full text-[12px]"
          >
            Simulate Session Expiry (DEMO)
          </Button>
        )}

        <Button
          type="button"
          variant="primary"
          leadingIcon={<LogOut />}
          data-testid="logout-button"
          onClick={() => setLogoutConfirmOpen(true)}
          className="min-h-touch w-full"
        >
          Log Out
        </Button>
      </section>

      <p className="text-center text-[11px] text-fg-muted">
        Logging out clears only session metadata. Inventory, invoices, customer
        records, backups, and pending sync items are preserved.
      </p>

      {/* Logout Confirmation Dialog */}
      {logoutConfirmOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setLogoutConfirmOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#142338]/45 p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Confirm log out"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-edge-subtle bg-surface p-5 shadow-xl"
            >
              <h2 className="text-[17px] font-bold text-fg-primary">
                Log out of APARTS?
              </h2>
              <p className="mt-1.5 text-[13px] text-fg-secondary">
                Your session metadata will be cleared on this device. Saved
                business records and backups will remain safe.
              </p>
              <div className="mt-4 flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setLogoutConfirmOpen(false)}
                  className="min-h-touch flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  data-testid="confirm-logout-button"
                  onClick={() => {
                    setLogoutConfirmOpen(false);
                    onLogoutConfirmed();
                  }}
                  className="min-h-touch flex-1"
                >
                  Log Out
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
