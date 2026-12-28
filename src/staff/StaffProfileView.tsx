import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  History,
  Lock,
  Mail,
  Pencil,
  Phone,
  ShieldCheck,
  UserCheck,
  UserX,
} from "lucide-react";
import { Button } from "../design-system";
import { formatINRPaise } from "../home/CurrencyFormatter";
import { AccountSecuritySection } from "./AccountSecuritySection";
import { StaffAvatar } from "./StaffAvatar";
import {
  formatIndianMobile,
  formatStaffDate,
  STAFF_ROLE_DESCRIPTIONS,
  STAFF_ROLE_LABELS,
} from "./staffRules";
import type { StaffMember, StaffModuleCallbacks, StaffRole } from "./types";

export interface StaffProfileViewProps {
  member: StaffMember;
  actorRole: StaffRole;
  callbacks?: StaffModuleCallbacks;
  onBack: () => void;
  onEdit: (member: StaffMember) => void;
  onDeactivate: (member: StaffMember) => void;
  onReactivate: (member: StaffMember) => void;
  onPlaceholderNotice: (title: string, message: string) => void;
}

const PERMISSION_ROWS: Array<{
  key: keyof StaffMember["permissions"];
  label: string;
}> = [
  { key: "canManageProducts", label: "Products & Catalog" },
  { key: "canEditSellingPrices", label: "Selling Prices" },
  { key: "canManageStock", label: "Stock Adjustments" },
  { key: "canViewPurchaseCosts", label: "Purchase Costs & Margins" },
  { key: "canAccessBilling", label: "Billing & POS" },
  { key: "canAccessCustomers", label: "Customers & Credit" },
  { key: "canAccessSuppliers", label: "Suppliers & Purchases" },
  { key: "canViewReports", label: "Financial Reports" },
  { key: "canManageStaff", label: "Staff Management" },
];

export function StaffProfileView({
  member,
  actorRole,
  callbacks,
  onBack,
  onEdit,
  onDeactivate,
  onReactivate,
  onPlaceholderNotice,
}: StaffProfileViewProps) {
  const isOwner = actorRole === "owner";
  const act = member.activitySummary;

  return (
    <div
      data-testid="staff-profile-view"
      className="mx-auto flex w-full max-w-3xl flex-col gap-3 pb-6"
    >
      {/* Compact Header */}
      <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-2 border-b border-edge-subtle bg-surface/95 px-3 py-2 backdrop-blur-sm sm:mx-0 sm:rounded-xl sm:border sm:px-4">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            aria-label="Back to staff list"
            onClick={onBack}
            className="ds-focus-ring inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-fg-primary hover:bg-surface-subtle"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-[16px] font-bold leading-5 text-fg-primary">
              {member.fullName}
            </h1>
            <p className="ds-numeric text-[12px] text-fg-muted">
              {member.staffRef} · {STAFF_ROLE_LABELS[member.role]}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          leadingIcon={<Pencil />}
          onClick={() => onEdit(member)}
        >
          Edit
        </Button>
      </div>

      {/* Identity & Contact Card */}
      <section className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs">
        <div className="flex items-start gap-3">
          <StaffAvatar
            name={member.fullName}
            photoUrl={member.profilePhotoUrl}
            role={member.role}
            status={member.status}
            size="lg"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="text-[16px] font-bold text-fg-primary">
                {member.fullName}
              </h2>
              <span
                className={[
                  "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  member.status === "active"
                    ? "bg-success-soft text-success-text"
                    : "bg-surface-subtle text-fg-muted",
                ].join(" ")}
              >
                {member.status === "active" ? "Active" : "Inactive"}
              </span>
              {member.invitationStatus === "pending" && (
                <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-semibold text-warning-text">
                  Pending Invite
                </span>
              )}
            </div>
            <p className="mt-1 text-[12px] leading-4 text-fg-secondary">
              {STAFF_ROLE_DESCRIPTIONS[member.role]}
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-2 border-t border-edge-subtle pt-3 text-[13px] sm:grid-cols-2">
          <div className="flex items-center gap-2 text-fg-primary">
            <Phone size={15} className="shrink-0 text-fg-muted" />
            <span className="ds-numeric">
              {formatIndianMobile(member.mobile)}
            </span>
          </div>
          <div className="flex items-center gap-2 text-fg-primary">
            <Mail size={15} className="shrink-0 text-fg-muted" />
            <span className="truncate">{member.email ?? "No email added"}</span>
          </div>
          <div className="flex items-center gap-2 text-fg-secondary">
            <Clock size={15} className="shrink-0 text-fg-muted" />
            <span>Joined {formatStaffDate(member.joiningDate)}</span>
          </div>
          <div className="flex items-center gap-2 text-fg-secondary">
            <History size={15} className="shrink-0 text-fg-muted" />
            <span className="truncate">
              {member.lastActivityAt
                ? `Last: ${formatStaffDate(member.lastActivityAt)}`
                : "No activity recorded"}
            </span>
          </div>
        </dl>

        {member.lastActivityLabel && (
          <p className="rounded-lg bg-surface-subtle/70 px-3 py-2 text-[12px] text-fg-secondary">
            <strong>Last recorded:</strong> {member.lastActivityLabel}
          </p>
        )}

        {member.notes && (
          <p className="text-[12px] leading-4.5 text-fg-secondary">
            <strong>Notes:</strong> {member.notes}
          </p>
        )}

        {member.status === "inactive" && member.deactivationReason && (
          <p className="rounded-lg border border-warning-border bg-warning-soft/60 px-3 py-2 text-[12px] text-warning-text">
            <strong>Deactivated:</strong> {member.deactivationReason}
            {member.deactivatedAt
              ? ` (${formatStaffDate(member.deactivatedAt)})`
              : ""}
          </p>
        )}
      </section>

      {/* Activity Summary (Demo) */}
      <section className="flex flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[14px] font-bold text-fg-primary">
            Activity Summary
          </h2>
          {act.isDemoData && (
            <span className="rounded bg-surface-subtle px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-fg-muted">
              Demo Data
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <StatTile label="Bills Created" value={String(act.billsCreated)} />
          <StatTile
            label="Sales Handled"
            value={String(act.salesHandled)}
            sub={
              isOwner && act.salesHandledAmountPaise !== null
                ? formatINRPaise(act.salesHandledAmountPaise)
                : null
            }
          />
          <StatTile
            label="Payments Collected"
            value={String(act.paymentsCollected)}
            sub={
              isOwner && act.paymentsCollectedAmountPaise !== null
                ? formatINRPaise(act.paymentsCollectedAmountPaise)
                : null
            }
          />
          <StatTile
            label="Stock Adjustments"
            value={String(act.stockAdjustments)}
          />
          <StatTile
            label="Product Updates"
            value={String(act.productUpdates)}
          />
        </div>
      </section>

      {/* Permission Summary (prepared for Phase 17.2) */}
      <section className="flex flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[14px] font-bold text-fg-primary">
            Permission Summary
          </h2>
          <span className="text-[11px] font-medium text-fg-muted">
            Read-only
          </span>
        </div>

        <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {PERMISSION_ROWS.map((row) => {
            const allowed = member.permissions[row.key];
            return (
              <li
                key={row.key}
                className="flex items-center justify-between gap-2 rounded-lg border border-edge-subtle bg-surface-subtle/40 px-2.5 py-2 text-[12px]"
              >
                <span className="text-fg-primary">{row.label}</span>
                {allowed ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-success-text">
                    <CheckCircle2 size={13} />
                    Allowed
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-fg-muted">
                    <Lock size={12} />
                    Restricted
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* Account Security (Owner-only, Backend Pending) */}
      <AccountSecuritySection
        member={member}
        actorRole={actorRole}
        onBackendPendingNotice={onPlaceholderNotice}
      />

      {/* Profile Actions */}
      <section className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Button
          variant="outline"
          fullWidth
          leadingIcon={<ShieldCheck />}
          onClick={() => {
            if (callbacks?.onManagePermissions) {
              callbacks.onManagePermissions(member);
            } else {
              onPlaceholderNotice(
                "Manage Permissions",
                "Granular permission editing will be available in the next step. Self-assigned permissions are disabled.",
              );
            }
          }}
        >
          Manage Permissions
        </Button>

        <Button
          variant="outline"
          fullWidth
          leadingIcon={<History />}
          onClick={() => {
            if (callbacks?.onViewActivityHistory) {
              callbacks.onViewActivityHistory(member);
            } else {
              onPlaceholderNotice(
                "Activity History",
                "Full chronological staff audit logs will be connected with the Activity History module.",
              );
            }
          }}
        >
          View Activity
        </Button>

        {member.status === "active" ? (
          <button
            type="button"
            data-testid="staff-profile-deactivate"
            onClick={() => onDeactivate(member)}
            className="ds-focus-ring inline-flex min-h-touch w-full items-center justify-center gap-2 rounded-md border border-warning-border bg-warning-soft/70 px-4 text-[14px] font-semibold text-warning-text hover:bg-warning-soft sm:col-span-2"
          >
            <UserX size={17} />
            <span>Deactivate Account</span>
          </button>
        ) : (
          <Button
            variant="primary"
            fullWidth
            className="sm:col-span-2"
            leadingIcon={<UserCheck />}
            data-testid="staff-profile-reactivate"
            onClick={() => onReactivate(member)}
          >
            Reactivate Account
          </Button>
        )}
      </section>
    </div>
  );
}

function StatTile({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string | null;
}) {
  return (
    <div className="rounded-lg border border-edge-subtle bg-surface-subtle/50 px-2.5 py-2">
      <p className="text-[11px] font-medium text-fg-muted">{label}</p>
      <p className="ds-numeric mt-0.5 text-[16px] font-bold text-fg-primary">
        {value}
      </p>
      {sub && (
        <p className="ds-numeric text-[11px] font-medium text-fg-secondary">
          {sub}
        </p>
      )}
    </div>
  );
}
