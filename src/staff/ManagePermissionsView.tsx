import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Eye,
  Lock,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "../design-system";
import { BottomSheet } from "../layout/Overlay";
import {
  detectPermissionPreset,
  getEffectivePermissions,
  getPermissionChanges,
  getPresetMap,
  OWNER_ONLY_PERMISSIONS,
  PERMISSION_DEFINITIONS,
  PERMISSION_GROUPS,
  PERMISSION_PRESETS,
  togglePermissionWithDependencies,
  type ConfigurablePermissionKey,
  type GranularPermissionMap,
  type PermissionGroupKey,
} from "./permissions";
import { formatStaffDate } from "./staffRules";
import type {
  StaffMember,
  StaffPermissionChangeEvent,
  StaffRole,
} from "./types";

export interface ManagePermissionsViewProps {
  member: StaffMember;
  actorRole: StaffRole;
  permissionHistory: readonly StaffPermissionChangeEvent[];
  onBack: () => void;
  onSavePermissions: (memberId: string, nextMap: GranularPermissionMap) => void;
  onOpenAccessPreview: (
    member: StaffMember,
    draftMap: GranularPermissionMap,
  ) => void;
}

export function ManagePermissionsView({
  member,
  actorRole,
  permissionHistory,
  onBack,
  onSavePermissions,
  onOpenAccessPreview,
}: ManagePermissionsViewProps) {
  const baseline = useMemo(
    () => getEffectivePermissions({ ...member, status: "active" }),
    [member],
  );
  const [draft, setDraft] = useState<GranularPermissionMap>(() => ({
    ...baseline,
  }));
  const [searchQuery, setSearchQuery] = useState("");
  const [expanded, setExpanded] = useState<Record<PermissionGroupKey, boolean>>(
    {
      inventory: true,
      billing: true,
      sales: false,
      customers: false,
      suppliers: false,
      reports: false,
    },
  );
  const [dependencyNote, setDependencyNote] = useState<string | null>(null);
  const [showReview, setShowReview] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  const isOwnerTarget = member.role === "owner";
  const diff = useMemo(
    () => getPermissionChanges(baseline, draft),
    [baseline, draft],
  );
  const isDirty = diff.granted.length > 0 || diff.revoked.length > 0;
  const activePreset = useMemo(() => detectPermissionPreset(draft), [draft]);
  const enabledCount = useMemo(
    () => PERMISSION_DEFINITIONS.filter((d) => draft[d.key]).length,
    [draft],
  );

  if (actorRole !== "owner") {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-edge-subtle bg-surface p-6 text-center">
        <Lock className="mx-auto mb-2 text-warning-text" size={24} />
        <h2 className="text-[16px] font-bold">Owner Access Only</h2>
        <p className="mt-1 text-[13px] text-fg-secondary">
          Employees cannot manage or escalate permissions.
        </p>
      </div>
    );
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const handleToggle = (key: ConfigurablePermissionKey, nextVal: boolean) => {
    if (isOwnerTarget) return;
    const res = togglePermissionWithDependencies(draft, key, nextVal);
    setDraft(res.next);
    setDependencyNote(res.notes.length > 0 ? res.notes.join(" ") : null);
  };

  const handleApplyPreset = (
    presetId: "basic_employee" | "billing_staff" | "inventory_staff",
  ) => {
    if (isOwnerTarget) return;
    setDraft(getPresetMap(presetId));
    setDependencyNote(
      `Applied "${PERMISSION_PRESETS.find((p) => p.id === presetId)?.label}" template. Review changes before saving.`,
    );
  };

  const requestBack = () => {
    if (isDirty) {
      setShowDiscardConfirm(true);
      return;
    }
    onBack();
  };

  return (
    <div
      data-testid="manage-permissions-view"
      className="mx-auto flex w-full max-w-3xl flex-col gap-3 pb-24"
    >
      {/* Sticky Header */}
      <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-2 border-b border-edge-subtle bg-surface/95 px-3 py-2 backdrop-blur-sm sm:mx-0 sm:rounded-xl sm:border sm:px-4">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            aria-label="Back to staff profile"
            onClick={requestBack}
            className="ds-focus-ring inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-surface-subtle"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-[16px] font-bold leading-5 text-fg-primary">
              Manage Permissions
            </h1>
            <p className="truncate text-[12px] text-fg-muted">
              {member.fullName} · {enabledCount} /{" "}
              {PERMISSION_DEFINITIONS.length} enabled
            </p>
          </div>
        </div>
        <button
          type="button"
          data-testid="perm-open-preview-btn"
          onClick={() => onOpenAccessPreview(member, draft)}
          className="ds-focus-ring inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border border-edge-default bg-surface px-2.5 text-[12px] font-semibold text-fg-primary hover:bg-surface-subtle"
        >
          <Eye size={15} />
          <span className="hidden sm:inline">Preview as Employee</span>
          <span className="sm:hidden">Preview</span>
        </button>
      </div>

      {isOwnerTarget && (
        <div className="flex items-start gap-2 rounded-lg border border-info-border bg-info-soft p-3 text-[12px] text-info-text">
          <Lock size={15} className="mt-0.5 shrink-0" />
          <p>
            Owner accounts retain full access to all modules and permanently
            restricted controls.
          </p>
        </div>
      )}

      {member.status === "inactive" && (
        <div className="flex items-start gap-2 rounded-lg border border-warning-border bg-warning-soft/80 p-3 text-[12px] text-warning-text">
          <AlertTriangle size={15} className="mt-0.5 shrink-0" />
          <p>
            This account is currently <strong>Inactive</strong>. Saved
            permissions take effect only after reactivation.
          </p>
        </div>
      )}

      {/* Presets & Reset */}
      {!isOwnerTarget && (
        <section className="flex flex-col gap-2 rounded-xl border border-edge-subtle bg-surface p-3 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[13px] font-bold text-fg-primary">
              Permission Presets
            </h2>
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              className="ds-focus-ring inline-flex min-h-[36px] items-center gap-1 rounded px-2 text-[12px] font-semibold text-fg-secondary hover:bg-surface-subtle"
            >
              <RotateCcw size={13} />
              <span>Reset to Default</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {PERMISSION_PRESETS.map((preset) => {
              const active = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`perm-preset-${preset.id}`}
                  onClick={() => handleApplyPreset(preset.id)}
                  className={[
                    "ds-focus-ring min-h-touch rounded-lg border px-2 text-[12px] font-semibold transition-colors",
                    active
                      ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                      : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle",
                  ].join(" ")}
                >
                  {preset.label}
                </button>
              );
            })}
            <span
              className={[
                "inline-flex min-h-touch items-center justify-center rounded-lg border px-2 text-[12px] font-semibold",
                activePreset === "custom"
                  ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                  : "border-dashed border-edge-default text-fg-muted",
              ].join(" ")}
            >
              Custom
            </span>
          </div>
        </section>
      )}

      {/* Search Permissions */}
      <div className="relative">
        <Search
          size={15}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted"
        />
        <input
          type="search"
          data-testid="perm-search-input"
          aria-label="Search permissions"
          placeholder="Search permissions (e.g. Discount, Ledger)..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="ds-focus-ring min-h-touch w-full rounded-lg border border-edge-default bg-surface pl-9 pr-9 text-[14px] text-fg-primary placeholder:text-fg-muted"
        />
        {searchQuery && (
          <button
            type="button"
            aria-label="Clear permission search"
            onClick={() => setSearchQuery("")}
            className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded text-fg-muted"
          >
            <X size={15} />
          </button>
        )}
      </div>

      {/* Dependency Explanation Banner */}
      {dependencyNote && (
        <div
          role="status"
          className="flex items-start justify-between gap-2 rounded-lg border border-info-border bg-info-soft px-3 py-2 text-[12px] text-info-text"
        >
          <span>{dependencyNote}</span>
          <button
            type="button"
            aria-label="Dismiss note"
            onClick={() => setDependencyNote(null)}
            className="shrink-0 p-0.5"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Grouped Collapsible Permission Sections */}
      <div className="flex flex-col gap-2">
        {PERMISSION_GROUPS.map((group) => {
          const items = PERMISSION_DEFINITIONS.filter((d) => {
            if (d.group !== group.key) return false;
            if (!normalizedQuery) return true;
            return (
              d.label.toLowerCase().includes(normalizedQuery) ||
              d.description.toLowerCase().includes(normalizedQuery) ||
              group.label.toLowerCase().includes(normalizedQuery)
            );
          });
          if (items.length === 0) return null;

          const groupEnabled = items.filter((i) => draft[i.key]).length;
          const isOpen = normalizedQuery ? true : expanded[group.key];

          return (
            <section
              key={group.key}
              className="overflow-hidden rounded-xl border border-edge-subtle bg-surface shadow-xs"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() =>
                  setExpanded((prev) => ({
                    ...prev,
                    [group.key]: !prev[group.key],
                  }))
                }
                className="ds-focus-ring flex min-h-[50px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-surface-subtle/50"
              >
                <div className="flex items-center gap-2">
                  <span className="text-[14px] font-bold text-fg-primary">
                    {group.label}
                  </span>
                  <span className="ds-numeric rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-fg-secondary">
                    {groupEnabled}/{items.length}
                  </span>
                </div>
                {isOpen ? (
                  <ChevronUp size={17} className="text-fg-muted" />
                ) : (
                  <ChevronDown size={17} className="text-fg-muted" />
                )}
              </button>

              {isOpen && (
                <ul className="divide-y divide-edge-subtle border-t border-edge-subtle">
                  {items.map((def) => {
                    const checked = Boolean(draft[def.key]);
                    return (
                      <li
                        key={def.key}
                        className="flex min-h-[56px] items-center justify-between gap-3 px-3.5 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[13px] font-semibold text-fg-primary">
                              {def.label}
                            </span>
                            {def.sensitive && (
                              <span className="rounded bg-warning-soft px-1.5 py-0.5 text-[10px] font-semibold text-warning-text">
                                Sensitive
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] leading-4 text-fg-muted">
                            {def.description}
                          </p>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={checked}
                          aria-label={def.label}
                          data-testid={`perm-toggle-${def.key}`}
                          disabled={isOwnerTarget}
                          onClick={() => handleToggle(def.key, !checked)}
                          className={[
                            "ds-focus-ring relative inline-flex h-11 w-14 shrink-0 items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-60",
                          ].join(" ")}
                        >
                          <span
                            className={[
                              "relative inline-flex h-7 w-12 items-center rounded-full transition-colors",
                              checked ? "bg-brand-primary" : "bg-edge-default",
                            ].join(" ")}
                          >
                            <span
                              className={[
                                "inline-block h-5 w-5 rounded-full bg-white shadow transition-transform",
                                checked ? "translate-x-6" : "translate-x-1",
                              ].join(" ")}
                            />
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {/* Permanently Owner-Only Restricted Section */}
      <section className="overflow-hidden rounded-xl border border-edge-subtle bg-surface shadow-xs">
        <div className="flex items-center justify-between gap-2 border-b border-edge-subtle bg-surface-subtle/60 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <Lock size={15} className="text-fg-muted" />
            <h2 className="text-[13px] font-bold text-fg-primary">
              Permanently Owner-Only
            </h2>
          </div>
          <span className="text-[11px] font-medium text-fg-muted">Locked</span>
        </div>
        <ul className="divide-y divide-edge-subtle">
          {OWNER_ONLY_PERMISSIONS.map((item) => (
            <li
              key={item.key}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[12px]"
            >
              <div className="min-w-0">
                <p className="font-semibold text-fg-secondary">{item.label}</p>
                <p className="text-[11px] text-fg-muted">{item.reason}</p>
              </div>
              <Lock
                size={15}
                className="shrink-0 text-fg-muted"
                aria-label="Locked to Owner"
              />
            </li>
          ))}
        </ul>
      </section>

      {/* Isolated Permission Change History */}
      {permissionHistory.length > 0 && (
        <section className="rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-[13px] font-bold text-fg-primary">
              Recent Permission Changes
            </h2>
            <span className="rounded bg-surface-subtle px-1.5 py-0.5 text-[10px] font-semibold uppercase text-fg-muted">
              Demo Log
            </span>
          </div>
          <ul className="flex flex-col gap-2 text-[12px]">
            {permissionHistory.slice(0, 4).map((ev) => (
              <li
                key={ev.id}
                className="rounded-lg border border-edge-subtle bg-surface-subtle/40 p-2.5"
              >
                <p className="font-semibold text-fg-primary">
                  Updated by {ev.actorName} · {formatStaffDate(ev.timestamp)}
                </p>
                {ev.grantedLabels.length > 0 && (
                  <p className="text-success-text">
                    + Granted: {ev.grantedLabels.join(", ")}
                  </p>
                )}
                {ev.revokedLabels.length > 0 && (
                  <p className="text-error-text">
                    − Revoked: {ev.revokedLabels.join(", ")}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Sticky Bottom Save Changes Bar */}
      {!isOwnerTarget && (
        <div className="fixed bottom-[var(--staff-bottom,0px)] left-0 right-0 z-20 border-t border-edge-subtle bg-surface/95 px-4 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] backdrop-blur-sm">
          <div className="mx-auto flex max-w-3xl items-center gap-2">
            <Button variant="outline" fullWidth onClick={requestBack}>
              Cancel
            </Button>
            <Button
              variant="primary"
              fullWidth
              disabled={!isDirty}
              data-testid="perm-save-button"
              onClick={() => setShowReview(true)}
            >
              {isDirty
                ? `Save Changes (${diff.granted.length + diff.revoked.length})`
                : "Save Changes"}
            </Button>
          </div>
        </div>
      )}

      {/* Review Permission Changes Modal */}
      <BottomSheet
        open={showReview}
        title="Review Permission Changes"
        onClose={() => setShowReview(false)}
      >
        <div className="flex flex-col gap-3 text-[13px]">
          <p className="text-fg-secondary">
            Updating access for <strong>{member.fullName}</strong>.
          </p>

          {diff.hasSensitiveChanges && (
            <div className="flex items-start gap-2 rounded-lg border border-warning-border bg-warning-soft/80 p-2.5 text-[12px] text-warning-text">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" />
              <p>
                Includes <strong>sensitive</strong> permissions (pricing,
                discounts, stock, credit, or reports). Verify before confirming.
              </p>
            </div>
          )}

          {diff.granted.length > 0 && (
            <div>
              <p className="mb-1 text-[12px] font-bold text-success-text">
                Newly Granted ({diff.granted.length})
              </p>
              <ul className="list-disc space-y-0.5 pl-4 text-[12px] text-fg-primary">
                {diff.granted.map((g) => (
                  <li key={g.key}>{g.label}</li>
                ))}
              </ul>
            </div>
          )}

          {diff.revoked.length > 0 && (
            <div>
              <p className="mb-1 text-[12px] font-bold text-error-text">
                Revoked ({diff.revoked.length})
              </p>
              <ul className="list-disc space-y-0.5 pl-4 text-[12px] text-fg-primary">
                {diff.revoked.map((r) => (
                  <li key={r.key}>{r.label}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <Button
              variant="outline"
              fullWidth
              onClick={() => setShowReview(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              fullWidth
              data-testid="perm-confirm-save"
              onClick={() => {
                onSavePermissions(member.id, draft);
                setShowReview(false);
              }}
            >
              Confirm &amp; Save
            </Button>
          </div>
        </div>
      </BottomSheet>

      {/* Reset to Default Confirmation */}
      <BottomSheet
        open={showResetConfirm}
        title="Reset to Basic Employee?"
        onClose={() => setShowResetConfirm(false)}
      >
        <div className="flex flex-col gap-3 text-[13px]">
          <p className="text-fg-secondary">
            This resets all toggles to least-privilege{" "}
            <strong>Basic Employee</strong> defaults. Changes are not saved
            until you confirm.
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              fullWidth
              onClick={() => setShowResetConfirm(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              fullWidth
              onClick={() => {
                setDraft(getPresetMap("basic_employee"));
                setDependencyNote(
                  "Reset to Basic Employee defaults. Review and tap Save Changes to apply.",
                );
                setShowResetConfirm(false);
              }}
            >
              Reset Toggles
            </Button>
          </div>
        </div>
      </BottomSheet>

      {/* Unsaved Changes Guard */}
      <BottomSheet
        open={showDiscardConfirm}
        title="Discard Permission Changes?"
        onClose={() => setShowDiscardConfirm(false)}
      >
        <div className="flex flex-col gap-3 text-[13px]">
          <p className="text-fg-secondary">
            Previous permissions for <strong>{member.fullName}</strong> will be
            preserved.
          </p>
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
              onClick={onBack}
              className="ds-focus-ring inline-flex min-h-touch w-full items-center justify-center rounded-md border border-error-border bg-error-text px-4 text-[14px] font-semibold text-white"
            >
              Discard
            </button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
