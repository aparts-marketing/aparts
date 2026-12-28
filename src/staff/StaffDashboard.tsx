import {
  ChevronRight,
  Lock,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "../design-system";
import { BottomSheet } from "../layout/Overlay";
import { AccessPreviewView } from "./AccessPreviewView";
import { ManagePermissionsView } from "./ManagePermissionsView";
import type { GranularPermissionMap } from "./permissions";
import { StaffAvatar } from "./StaffAvatar";
import { StaffDeactivateModal } from "./StaffDeactivateModal";
import { StaffFormModal } from "./StaffFormModal";
import { StaffProfileView } from "./StaffProfileView";
import {
  computeStaffSummary,
  DEFAULT_STAFF_FILTERS,
  filterStaffMembers,
  formatIndianMobile,
  formatStaffDate,
  STAFF_ROLE_LABELS,
} from "./staffRules";
import type {
  StaffAccountStatus,
  StaffFilterState,
  StaffFormValues,
  StaffMember,
  StaffModuleCallbacks,
  StaffPermissionChangeEvent,
  StaffRole,
} from "./types";

export interface StaffDashboardProps {
  members: readonly StaffMember[];
  actorRole: StaffRole;
  callbacks?: StaffModuleCallbacks;
  permissionHistory?: readonly StaffPermissionChangeEvent[];
  onCreateStaff: (values: StaffFormValues) => void;
  onUpdateStaff: (id: string, values: StaffFormValues) => void;
  onDeactivateStaff: (id: string, reason: string) => void;
  onReactivateStaff: (id: string) => void;
  onSavePermissions?: (
    memberId: string,
    nextMap: GranularPermissionMap,
  ) => void;
}

export function StaffDashboard({
  members,
  actorRole,
  callbacks,
  permissionHistory = [],
  onCreateStaff,
  onUpdateStaff,
  onDeactivateStaff,
  onReactivateStaff,
  onSavePermissions,
}: StaffDashboardProps) {
  const [filters, setFilters] = useState<StaffFilterState>(() => ({
    ...DEFAULT_STAFF_FILTERS,
  }));
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const [profileSubView, setProfileSubView] = useState<
    "profile" | "permissions" | "preview"
  >("profile");
  const [previewDraftMap, setPreviewDraftMap] =
    useState<GranularPermissionMap | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<StaffMember | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<StaffMember | null>(
    null,
  );
  const [notice, setNotice] = useState<{
    title: string;
    message: string;
  } | null>(null);

  const summary = useMemo(() => computeStaffSummary(members), [members]);
  const filtered = useMemo(
    () => filterStaffMembers(members, filters),
    [members, filters],
  );
  const selectedMember = useMemo(
    () =>
      selectedStaffId
        ? (members.find((m) => m.id === selectedStaffId) ?? null)
        : null,
    [members, selectedStaffId],
  );

  const activeFilterCount =
    (filters.role !== "all" ? 1 : 0) +
    (filters.status !== "all" ? 1 : 0) +
    (filters.invitationOnly ? 1 : 0);

  // Strict owner-only access gate (frontend simulation; real RBAC enforced on backend later)
  if (actorRole !== "owner") {
    return (
      <section
        data-testid="staff-access-denied"
        className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-xl border border-edge-subtle bg-surface p-6 text-center shadow-xs"
      >
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-warning-soft text-warning-text">
          <Lock size={22} aria-hidden="true" />
        </span>
        <h1 className="text-[18px] font-bold text-fg-primary">
          Owner Access Only
        </h1>
        <p className="text-[13px] leading-5 text-fg-secondary">
          Staff records, role assignments, and account management are restricted
          to the shop owner. Employee accounts cannot view other staff records.
        </p>
      </section>
    );
  }

  if (selectedMember && profileSubView === "preview" && previewDraftMap) {
    return (
      <AccessPreviewView
        member={selectedMember}
        draftMap={previewDraftMap}
        onBack={() => setProfileSubView("permissions")}
      />
    );
  }

  if (selectedMember && profileSubView === "permissions") {
    return (
      <ManagePermissionsView
        member={selectedMember}
        actorRole={actorRole}
        permissionHistory={permissionHistory.filter(
          (e) => e.staffId === selectedMember.id,
        )}
        onBack={() => setProfileSubView("profile")}
        onSavePermissions={(id, nextMap) => {
          onSavePermissions?.(id, nextMap);
          setProfileSubView("profile");
        }}
        onOpenAccessPreview={(_m, draftMap) => {
          setPreviewDraftMap(draftMap);
          setProfileSubView("preview");
        }}
      />
    );
  }

  if (selectedMember) {
    const mergedCallbacks: StaffModuleCallbacks = {
      ...callbacks,
      onManagePermissions:
        callbacks?.onManagePermissions ??
        (onSavePermissions
          ? () => setProfileSubView("permissions")
          : undefined),
    };

    return (
      <>
        <StaffProfileView
          member={selectedMember}
          actorRole={actorRole}
          callbacks={mergedCallbacks}
          onBack={() => {
            setSelectedStaffId(null);
            setProfileSubView("profile");
          }}
          onEdit={(m) => {
            setEditingMember(m);
            setFormOpen(true);
          }}
          onDeactivate={(m) => setDeactivateTarget(m)}
          onReactivate={(m) => onReactivateStaff(m.id)}
          onPlaceholderNotice={(title, message) =>
            setNotice({ title, message })
          }
        />

        <StaffFormModal
          open={formOpen}
          editingMember={editingMember}
          allMembers={members}
          actorRole={actorRole}
          onCancel={() => {
            setFormOpen(false);
            setEditingMember(null);
          }}
          onSubmit={(vals) => {
            if (editingMember) {
              onUpdateStaff(editingMember.id, vals);
            } else {
              onCreateStaff(vals);
            }
            setFormOpen(false);
            setEditingMember(null);
          }}
        />

        <StaffDeactivateModal
          open={Boolean(deactivateTarget)}
          member={deactivateTarget}
          allMembers={members}
          actorRole={actorRole}
          onCancel={() => setDeactivateTarget(null)}
          onConfirm={(m, reason) => {
            onDeactivateStaff(m.id, reason);
            setDeactivateTarget(null);
          }}
        />

        <BottomSheet
          open={Boolean(notice)}
          title={notice?.title ?? "Notice"}
          onClose={() => setNotice(null)}
        >
          <div className="flex flex-col gap-3 text-[13px]">
            <p className="leading-5 text-fg-secondary">{notice?.message}</p>
            <Button variant="primary" fullWidth onClick={() => setNotice(null)}>
              OK
            </Button>
          </div>
        </BottomSheet>
      </>
    );
  }

  return (
    <div
      data-testid="staff-dashboard"
      className="mx-auto flex w-full max-w-5xl flex-col gap-3 pb-6"
    >
      {/* Compact Header with Add Staff action */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-[20px] font-bold leading-6 text-fg-primary">
            Staff
          </h1>
          <p className="text-[12px] text-fg-muted">
            Manage team accounts and roles
          </p>
        </div>
        <Button
          variant="primary"
          leadingIcon={<Plus />}
          data-testid="staff-add-button"
          onClick={() => {
            setEditingMember(null);
            setFormOpen(true);
          }}
        >
          Add Staff
        </Button>
      </div>

      {/* Single Compact Summary Panel */}
      <section
        aria-label="Staff summary"
        className="grid grid-cols-4 divide-x divide-edge-subtle rounded-xl border border-edge-subtle bg-surface py-2.5 shadow-xs"
      >
        <SummaryStat label="Total" value={summary.total} />
        <SummaryStat
          label="Active"
          value={summary.active}
          tone="text-success-text"
        />
        <SummaryStat
          label="Inactive"
          value={summary.inactive}
          tone="text-fg-secondary"
        />
        <SummaryStat
          label="Pending"
          value={summary.pendingInvitations}
          tone="text-warning-text"
        />
      </section>

      {/* Search and Filter on One Row */}
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            data-testid="staff-search-input"
            aria-label="Search staff by name, phone, or reference"
            placeholder="Search name, phone, or ID..."
            value={filters.searchQuery}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, searchQuery: e.target.value }))
            }
            className="ds-focus-ring min-h-touch w-full rounded-lg border border-edge-default bg-surface pl-9 pr-9 text-[14px] text-fg-primary placeholder:text-fg-muted"
          />
          {filters.searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() =>
                setFilters((prev) => ({ ...prev, searchQuery: "" }))
              }
              className="ds-focus-ring absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded text-fg-muted hover:bg-surface-subtle"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <button
          type="button"
          data-testid="staff-filter-button"
          onClick={() => setFilterSheetOpen(true)}
          className={[
            "ds-focus-ring inline-flex min-h-touch shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-semibold",
            activeFilterCount > 0
              ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
              : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
          ].join(" ")}
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          <span>Filter</span>
          {activeFilterCount > 0 && (
            <span className="ds-numeric inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-primary px-1 text-[11px] font-bold text-fg-inverse">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Staff List: Compact Rows on Mobile (< 768px) */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-edge-default bg-surface px-4 py-8 text-center">
          <p className="text-[14px] font-semibold text-fg-primary">
            No matching staff records
          </p>
          <p className="text-[12px] text-fg-muted">
            Adjust your search or clear active filters.
          </p>
          {(filters.searchQuery || activeFilterCount > 0) && (
            <Button
              variant="outline"
              onClick={() => setFilters({ ...DEFAULT_STAFF_FILTERS })}
            >
              Clear Filters
            </Button>
          )}
        </div>
      ) : (
        <>
          <ul
            data-testid="staff-mobile-list"
            className="divide-y divide-edge-subtle overflow-hidden rounded-xl border border-edge-subtle bg-surface shadow-xs md:hidden"
          >
            {filtered.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  data-testid={`staff-row-${m.staffRef}`}
                  onClick={() => setSelectedStaffId(m.id)}
                  className="ds-focus-ring flex min-h-[68px] w-full items-center gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-surface-subtle/60"
                >
                  <StaffAvatar
                    name={m.fullName}
                    photoUrl={m.profilePhotoUrl}
                    role={m.role}
                    status={m.status}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[14px] font-semibold text-fg-primary">
                        {m.fullName}
                      </span>
                      <span className="shrink-0 rounded bg-surface-subtle px-1.5 py-0.5 text-[10px] font-semibold text-fg-secondary">
                        {STAFF_ROLE_LABELS[m.role]}
                      </span>
                    </div>
                    <p className="ds-numeric truncate text-[12px] text-fg-secondary">
                      {formatIndianMobile(m.mobile)}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                      <span
                        className={[
                          "inline-flex items-center gap-1 font-semibold",
                          m.status === "active"
                            ? "text-success-text"
                            : "text-fg-muted",
                        ].join(" ")}
                      >
                        <span
                          className={[
                            "h-1.5 w-1.5 rounded-full",
                            m.status === "active"
                              ? "bg-success-solid"
                              : "bg-edge-strong",
                          ].join(" ")}
                        />
                        {m.status === "active" ? "Active" : "Inactive"}
                      </span>
                      {m.invitationStatus === "pending" && (
                        <span className="font-semibold text-warning-text">
                          Pending Invite
                        </span>
                      )}
                      {m.lastActivityAt && (
                        <span className="truncate text-fg-muted">
                          · {formatStaffDate(m.lastActivityAt)}
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronRight
                    size={16}
                    className="shrink-0 text-fg-muted"
                    aria-hidden="true"
                  />
                </button>
              </li>
            ))}
          </ul>

          {/* Responsive Desktop Table (>= 768px) */}
          <div className="hidden overflow-x-auto rounded-xl border border-edge-subtle bg-surface shadow-xs md:block">
            <table
              data-testid="staff-desktop-table"
              className="w-full border-collapse text-left text-[13px]"
            >
              <thead className="border-b border-edge-subtle bg-surface-subtle/80 text-[11px] font-semibold uppercase tracking-wide text-fg-muted">
                <tr>
                  <th className="px-3.5 py-2.5">Staff Member</th>
                  <th className="px-3 py-2.5">Ref ID</th>
                  <th className="px-3 py-2.5">Phone</th>
                  <th className="px-3 py-2.5">Role</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Last Activity</th>
                  <th className="w-10 px-2 py-2.5">
                    <span className="sr-only">Open</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge-subtle">
                {filtered.map((m) => (
                  <tr
                    key={m.id}
                    onClick={() => setSelectedStaffId(m.id)}
                    className="cursor-pointer transition-colors hover:bg-surface-subtle/60"
                  >
                    <td className="px-3.5 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <StaffAvatar
                          name={m.fullName}
                          photoUrl={m.profilePhotoUrl}
                          role={m.role}
                          status={m.status}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-fg-primary">
                            {m.fullName}
                          </p>
                          {m.email && (
                            <p className="truncate text-[11px] text-fg-muted">
                              {m.email}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="ds-numeric whitespace-nowrap px-3 py-2.5 text-[12px] font-medium text-fg-secondary">
                      {m.staffRef}
                    </td>
                    <td className="ds-numeric whitespace-nowrap px-3 py-2.5 text-fg-primary">
                      {formatIndianMobile(m.mobile)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-fg-secondary">
                        {STAFF_ROLE_LABELS[m.role]}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={[
                            "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                            m.status === "active"
                              ? "bg-success-soft text-success-text"
                              : "bg-surface-subtle text-fg-muted",
                          ].join(" ")}
                        >
                          {m.status === "active" ? "Active" : "Inactive"}
                        </span>
                        {m.invitationStatus === "pending" && (
                          <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[10px] font-semibold text-warning-text">
                            Pending
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-[12px] text-fg-secondary">
                      {m.lastActivityAt
                        ? formatStaffDate(m.lastActivityAt)
                        : "—"}
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      <ChevronRight
                        size={16}
                        className="inline text-fg-muted"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Filter BottomSheet */}
      <BottomSheet
        open={filterSheetOpen}
        title="Filter Staff"
        onClose={() => setFilterSheetOpen(false)}
      >
        <div
          data-testid="staff-filter-sheet"
          className="flex flex-col gap-3.5 text-[13px]"
        >
          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-fg-secondary">
              Role
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ["all", "All"],
                  ["owner", "Owner"],
                  ["admin", "Employee"],
                ] as Array<[StaffRole | "all", string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setFilters((prev) => ({ ...prev, role: val }))}
                  className={[
                    "ds-focus-ring min-h-touch rounded-lg border text-[13px] font-semibold",
                    filters.role === val
                      ? "border-brand-primary bg-brand-primary text-fg-inverse"
                      : "border-edge-default bg-surface text-fg-primary",
                  ].join(" ")}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-fg-secondary">
              Account Status
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ["all", "All"],
                  ["active", "Active"],
                  ["inactive", "Inactive"],
                ] as Array<[StaffAccountStatus | "all", string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() =>
                    setFilters((prev) => ({ ...prev, status: val }))
                  }
                  className={[
                    "ds-focus-ring min-h-touch rounded-lg border text-[13px] font-semibold",
                    filters.status === val
                      ? "border-brand-primary bg-brand-primary text-fg-inverse"
                      : "border-edge-default bg-surface text-fg-primary",
                  ].join(" ")}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex min-h-touch cursor-pointer items-center justify-between rounded-lg border border-edge-subtle bg-surface-subtle/50 px-3">
            <span className="font-medium text-fg-primary">
              Pending invitations only
            </span>
            <input
              type="checkbox"
              checked={filters.invitationOnly}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  invitationOnly: e.target.checked,
                }))
              }
              className="h-4 w-4 accent-brand-primary"
            />
          </label>

          <div className="flex gap-2 pt-1">
            <Button
              variant="outline"
              fullWidth
              onClick={() => setFilters({ ...DEFAULT_STAFF_FILTERS })}
            >
              Clear All
            </Button>
            <Button
              variant="primary"
              fullWidth
              onClick={() => setFilterSheetOpen(false)}
            >
              Apply
            </Button>
          </div>
        </div>
      </BottomSheet>

      {/* Add Staff Modal */}
      <StaffFormModal
        open={formOpen}
        editingMember={editingMember}
        allMembers={members}
        actorRole={actorRole}
        onCancel={() => {
          setFormOpen(false);
          setEditingMember(null);
        }}
        onSubmit={(vals) => {
          if (editingMember) {
            onUpdateStaff(editingMember.id, vals);
          } else {
            onCreateStaff(vals);
          }
          setFormOpen(false);
          setEditingMember(null);
        }}
      />
    </div>
  );
}

function SummaryStat({
  label,
  value,
  tone = "text-fg-primary",
}: {
  label: string;
  value: number;
  tone?: string;
}) {
  return (
    <div className="flex flex-col items-center px-1">
      <span
        className={["ds-numeric text-[18px] font-bold leading-6", tone].join(
          " ",
        )}
      >
        {value}
      </span>
      <span className="text-[11px] font-medium text-fg-muted">{label}</span>
    </div>
  );
}
