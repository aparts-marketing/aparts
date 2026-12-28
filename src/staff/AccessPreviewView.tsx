import {
  ArrowLeft,
  CheckCircle2,
  EyeOff,
  Lock,
  ShieldAlert,
} from "lucide-react";
import {
  canAccessModule,
  canViewFinancialField,
  OWNER_ONLY_PERMISSIONS,
  PERMISSION_DEFINITIONS,
  PERMISSION_GROUPS,
  type FinancialFieldKey,
  type GranularPermissionMap,
} from "./permissions";
import type { StaffMember } from "./types";

export interface AccessPreviewViewProps {
  member: StaffMember;
  draftMap: GranularPermissionMap;
  onBack: () => void;
}

const FINANCIAL_FIELDS: Array<{ key: FinancialFieldKey; label: string }> = [
  { key: "purchase_cost", label: "Purchase Cost" },
  { key: "profit_margin", label: "Profit & Margin" },
  { key: "wholesale_price", label: "Wholesale Selling Price" },
  { key: "customer_outstanding", label: "Customer Outstanding Dues" },
  { key: "sensitive_financial_report", label: "Sensitive Financial Reports" },
];

export function AccessPreviewView({
  member,
  draftMap,
  onBack,
}: AccessPreviewViewProps) {
  const simulatedMember = {
    role: member.role,
    status: member.status,
    permissionMap: draftMap,
  };

  const accessibleModules = PERMISSION_GROUPS.filter((g) =>
    canAccessModule(simulatedMember, g.key),
  );
  const restrictedModules = PERMISSION_GROUPS.filter(
    (g) => !canAccessModule(simulatedMember, g.key),
  );
  const allowedActions = PERMISSION_DEFINITIONS.filter(
    (d) =>
      member.status === "active" &&
      (member.role === "owner" || draftMap[d.key]),
  );

  return (
    <div
      data-testid="access-preview-view"
      className="mx-auto flex w-full max-w-3xl flex-col gap-3 pb-8"
    >
      <div className="sticky top-0 z-10 -mx-4 flex items-center gap-2 border-b border-edge-subtle bg-surface/95 px-3 py-2 backdrop-blur-sm sm:mx-0 sm:rounded-xl sm:border sm:px-4">
        <button
          type="button"
          aria-label="Exit access preview"
          onClick={onBack}
          className="ds-focus-ring inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-surface-subtle"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-[16px] font-bold text-fg-primary">
            Preview as Employee
          </h1>
          <p className="truncate text-[12px] text-fg-muted">
            Simulated view for {member.fullName}
          </p>
        </div>
      </div>

      {/* Simulation Disclaimer */}
      <div
        role="note"
        className="flex items-start gap-2 rounded-xl border border-info-border bg-info-soft p-3 text-[12px] leading-4.5 text-info-text"
      >
        <ShieldAlert size={16} className="mt-0.5 shrink-0" />
        <p>
          <strong>Preview Simulation Only:</strong> This screen simulates module
          and financial visibility using the current draft toggles. Real
          authentication and backend authorization will be enforced later.
        </p>
      </div>

      {member.status !== "active" && (
        <div className="rounded-xl border border-error-border bg-error-soft p-3 text-[12px] font-semibold text-error-text">
          Account is Inactive — all modules and actions are denied.
        </div>
      )}

      {/* Modules */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <section className="rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs">
          <h2 className="mb-2 text-[13px] font-bold text-success-text">
            Accessible Modules ({accessibleModules.length})
          </h2>
          {accessibleModules.length === 0 ? (
            <p className="text-[12px] text-fg-muted">None accessible.</p>
          ) : (
            <ul className="space-y-1.5 text-[12px]">
              {accessibleModules.map((m) => (
                <li
                  key={m.key}
                  className="flex items-center gap-2 rounded-md bg-success-soft/60 px-2.5 py-1.5 font-medium text-success-text"
                >
                  <CheckCircle2 size={14} />
                  <span>{m.label}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs">
          <h2 className="mb-2 text-[13px] font-bold text-fg-secondary">
            Restricted Modules ({restrictedModules.length + 4})
          </h2>
          <ul className="space-y-1.5 text-[12px]">
            {restrictedModules.map((m) => (
              <li
                key={m.key}
                className="flex items-center gap-2 rounded-md bg-surface-subtle px-2.5 py-1.5 text-fg-muted"
              >
                <Lock size={13} />
                <span>{m.label}</span>
              </li>
            ))}
            {[
              "Staff Management",
              "Business Settings",
              "Backup & Restore",
              "Security",
            ].map((label) => (
              <li
                key={label}
                className="flex items-center gap-2 rounded-md bg-surface-subtle px-2.5 py-1.5 text-fg-muted"
              >
                <Lock size={13} />
                <span>{label} (Owner-only)</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Financial Field Visibility */}
      <section className="rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs">
        <h2 className="mb-2 text-[13px] font-bold text-fg-primary">
          Financial Field Visibility
        </h2>
        <ul className="divide-y divide-edge-subtle text-[12px]">
          {FINANCIAL_FIELDS.map((f) => {
            const visible = canViewFinancialField(simulatedMember, f.key);
            return (
              <li
                key={f.key}
                className="flex items-center justify-between gap-2 py-2"
              >
                <span className="text-fg-primary">{f.label}</span>
                {visible ? (
                  <span className="font-semibold text-success-text">
                    Visible
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-medium text-fg-muted">
                    <EyeOff size={13} />
                    Hidden
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* Available Actions */}
      <section className="rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs">
        <h2 className="mb-2 text-[13px] font-bold text-fg-primary">
          Available Actions ({allowedActions.length})
        </h2>
        {allowedActions.length === 0 ? (
          <p className="text-[12px] text-fg-muted">No actions permitted.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {allowedActions.map((a) => (
              <span
                key={a.key}
                className="rounded-full border border-edge-subtle bg-surface-subtle px-2.5 py-1 text-[11px] font-medium text-fg-primary"
              >
                {a.label}
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-dashed border-edge-default bg-surface-subtle/50 p-3 text-[11px] text-fg-muted">
        Locked owner-only controls ({OWNER_ONLY_PERMISSIONS.length}):{" "}
        {OWNER_ONLY_PERMISSIONS.map((p) => p.label).join(", ")}.
      </section>
    </div>
  );
}
