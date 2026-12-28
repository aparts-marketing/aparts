import { AlertTriangle, CheckCircle2, Lock, X } from "lucide-react";
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Button, SearchInput, StatusBadge } from "../../design-system";
import { getConflictCounts, resolveConflictSafely } from "../conflictLogic";
import {
  CONFLICT_CATEGORY_LABELS,
  type ConflictResolutionAction,
  type ConflictResolutionStatus,
  type SyncConflictRecord,
} from "../conflictTypes";
import type { SyncModule, UserRole } from "../types";

export interface ConflictResolutionCenterProps {
  conflicts: readonly SyncConflictRecord[];
  role: UserRole;
  onChangeConflicts: (next: SyncConflictRecord[], notice: string) => void;
}

export function ConflictResolutionCenter({
  conflicts,
  role,
  onChangeConflicts,
}: ConflictResolutionCenterProps) {
  const [query, setQuery] = useState("");
  const [moduleFilter, setModuleFilter] = useState<SyncModule | "all">("all");
  const [statusFilter, setStatusFilter] = useState<
    ConflictResolutionStatus | "all"
  >("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mergeDraft, setMergeDraft] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<string | null>(null);

  const counts = useMemo(() => getConflictCounts(conflicts), [conflicts]);
  const selected = useMemo(
    () => conflicts.find((c) => c.conflictId === selectedId) ?? null,
    [conflicts, selectedId],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return conflicts.filter((c) => {
      if (moduleFilter !== "all" && c.module !== moduleFilter) return false;
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.conflictId.toLowerCase().includes(q) ||
        c.entityName.toLowerCase().includes(q) ||
        c.entityRef.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q)
      );
    });
  }, [conflicts, moduleFilter, query, statusFilter]);

  const openConflict = (c: SyncConflictRecord) => {
    const defaults: Record<string, string> = {};
    for (const f of c.fields) {
      defaults[f.key] = f.localValue;
    }
    setMergeDraft(defaults);
    setActionError(null);
    setSelectedId(c.conflictId);
  };

  const handleAction = (action: ConflictResolutionAction) => {
    if (!selected) return;
    const res = resolveConflictSafely({
      conflicts,
      conflictId: selected.conflictId,
      action,
      role,
      mergedValues: action === "merge_fields" ? mergeDraft : undefined,
    });
    if (!res.ok) {
      setActionError(res.error);
      return;
    }
    setActionError(null);
    onChangeConflicts(res.conflicts, res.message);
    setSelectedId(null);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Compact Conflict Summary */}
      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-edge-subtle bg-edge-subtle sm:grid-cols-4">
        <div className="bg-surface px-3.5 py-2.5">
          <p className="text-[10px] font-semibold uppercase text-fg-muted">
            Unresolved
          </p>
          <p className="ds-numeric mt-0.5 text-[19px] font-bold text-error-text">
            {counts.unresolved}
          </p>
        </div>
        <div className="bg-surface px-3.5 py-2.5">
          <p className="text-[10px] font-semibold uppercase text-fg-muted">
            Owner Review
          </p>
          <p className="ds-numeric mt-0.5 text-[19px] font-bold text-warning-text">
            {counts.ownerReview}
          </p>
        </div>
        <div className="bg-surface px-3.5 py-2.5">
          <p className="text-[10px] font-semibold uppercase text-fg-muted">
            Resolved
          </p>
          <p className="ds-numeric mt-0.5 text-[19px] font-bold text-success-text">
            {counts.resolved}
          </p>
        </div>
        <div className="bg-surface px-3.5 py-2.5">
          <p className="text-[10px] font-semibold uppercase text-fg-muted">
            Affected Records
          </p>
          <p className="ds-numeric mt-0.5 text-[19px] font-bold text-fg-primary">
            {counts.affectedRecords}
          </p>
        </div>
      </section>

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-[180px] flex-1">
          <SearchInput
            placeholder="Search conflict, product, ref..."
            value={query}
            onChange={setQuery}
            aria-label="Search sync conflicts"
          />
        </div>
        <select
          aria-label="Filter by module"
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value as SyncModule | "all")}
          className="min-h-touch rounded-lg border border-edge-default bg-surface px-2.5 text-[12px] font-semibold"
        >
          <option value="all">All Modules</option>
          <option value="products">Products</option>
          <option value="inventory">Inventory</option>
          <option value="sales">Sales</option>
          <option value="customers">Customers</option>
          <option value="suppliers">Suppliers</option>
          <option value="returns">Returns</option>
        </select>
        <select
          aria-label="Filter by conflict status"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as ConflictResolutionStatus | "all")
          }
          className="min-h-touch rounded-lg border border-edge-default bg-surface px-2.5 text-[12px] font-semibold"
        >
          <option value="all">All Status</option>
          <option value="unresolved">Unresolved</option>
          <option value="pending_owner_review">Owner Review</option>
          <option value="deferred">Deferred</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>

      {/* Conflict List */}
      <ul className="divide-y divide-edge-subtle overflow-hidden rounded-xl border border-edge-subtle bg-surface">
        {filtered.map((c) => (
          <li key={c.conflictId}>
            <button
              type="button"
              onClick={() => openConflict(c)}
              className="ds-focus-ring flex w-full items-start justify-between gap-3 px-4 py-3 text-left hover:bg-surface-subtle"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="ds-numeric text-[12px] font-bold text-fg-brand">
                    {c.conflictId}
                  </span>
                  <StatusBadge
                    variant={
                      c.status === "resolved"
                        ? "success"
                        : c.status === "pending_owner_review"
                          ? "warning"
                          : c.status === "deferred"
                            ? "neutral"
                            : "error"
                    }
                  >
                    {c.status.replace(/_/g, " ")}
                  </StatusBadge>
                  {c.isFinancialOrStock && (
                    <StatusBadge variant="warning">
                      <Lock size={10} className="mr-0.5 inline" />
                      Protected
                    </StatusBadge>
                  )}
                </div>
                <p className="mt-0.5 text-[14px] font-bold text-fg-primary">
                  {c.entityName} ({c.entityRef})
                </p>
                <p className="text-[12px] text-fg-secondary">
                  {CONFLICT_CATEGORY_LABELS[c.category]} · {c.summary}
                </p>
              </div>
              <span className="shrink-0 text-[11px] text-fg-muted">
                {c.localDevice}
              </span>
            </button>
          </li>
        ))}
        {filtered.length === 0 && (
          <li className="px-4 py-10 text-center text-[13px] text-fg-muted">
            No conflicts match this filter.
          </li>
        )}
      </ul>

      {/* Comparison Modal (Stacked Mobile, Side-by-Side Desktop) */}
      {selected &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setSelectedId(null)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Conflict ${selected.conflictId}`}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-xl sm:rounded-2xl"
            >
              <div className="flex items-start justify-between gap-2 border-b border-edge-subtle px-4 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="ds-numeric text-[13px] font-bold text-fg-brand">
                      {selected.conflictId}
                    </span>
                    <StatusBadge variant="info">
                      {CONFLICT_CATEGORY_LABELS[selected.category]}
                    </StatusBadge>
                  </div>
                  <h2 className="mt-0.5 text-[16px] font-bold text-fg-primary">
                    {selected.entityName} ({selected.entityRef})
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Close conflict comparison"
                  onClick={() => setSelectedId(null)}
                  className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4 text-[13px]">
                {/* Version Comparison: Stacked on mobile, 3-col on desktop */}
                <div className="flex flex-col gap-2.5">
                  {selected.fields.map((f) => (
                    <div
                      key={f.key}
                      className="rounded-xl border border-edge-subtle bg-surface-subtle p-3"
                    >
                      <p className="mb-2 text-[12px] font-bold uppercase tracking-[0.04em] text-fg-muted">
                        {f.label}
                      </p>
                      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                        <div className="rounded-lg border border-edge-subtle bg-surface p-2.5">
                          <span className="block text-[10px] font-semibold uppercase text-fg-muted">
                            Original
                          </span>
                          <span className="font-medium text-fg-secondary">
                            {f.originalValue}
                          </span>
                        </div>
                        <div className="rounded-lg border border-brand-primary/50 bg-brand-primary-soft/40 p-2.5">
                          <span className="block text-[10px] font-semibold uppercase text-fg-brand">
                            Local · {selected.localDevice}
                          </span>
                          <span className="font-bold text-fg-primary">
                            {f.localValue}
                          </span>
                          <span className="block text-[10px] text-fg-muted">
                            {selected.localStaff} · {selected.localTimestamp.slice(11, 16)}
                          </span>
                        </div>
                        <div className="rounded-lg border border-warning-border bg-warning-soft/50 p-2.5">
                          <span className="block text-[10px] font-semibold uppercase text-warning-text">
                            Server · {selected.serverDevice}
                          </span>
                          <span className="font-bold text-fg-primary">
                            {f.serverValue}
                          </span>
                          <span className="block text-[10px] text-fg-muted">
                            {selected.serverStaff} · {selected.serverTimestamp.slice(11, 16)}
                          </span>
                        </div>
                      </div>

                      {!selected.isFinancialOrStock && (
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px]">
                          <span className="text-fg-muted">Merge choice:</span>
                          <button
                            type="button"
                            onClick={() =>
                              setMergeDraft((prev) => ({
                                ...prev,
                                [f.key]: f.localValue,
                              }))
                            }
                            className={`rounded border px-2 py-1 font-semibold ${
                              mergeDraft[f.key] === f.localValue
                                ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                                : "border-edge-default bg-surface"
                            }`}
                          >
                            Use Local
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setMergeDraft((prev) => ({
                                ...prev,
                                [f.key]: f.serverValue,
                              }))
                            }
                            className={`rounded border px-2 py-1 font-semibold ${
                              mergeDraft[f.key] === f.serverValue
                                ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                                : "border-edge-default bg-surface"
                            }`}
                          >
                            Use Server
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {selected.isFinancialOrStock && (
                  <p className="flex items-start gap-2 rounded-xl border border-warning-border bg-warning-soft p-3 text-[12px] text-warning-text">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                    <span>
                      <strong>Protected financial/stock conflict:</strong> Never
                      auto-resolved using last-write-wins or blind overwrites.
                      Owner review flags this for authoritative server
                      reconciliation.
                    </span>
                  </p>
                )}

                {selected.resolutionHistory.length > 0 && (
                  <section className="rounded-xl border border-edge-subtle bg-surface p-3 text-[12px]">
                    <p className="mb-1 font-bold text-fg-primary">
                      Resolution History
                    </p>
                    <ul className="flex flex-col gap-1 text-fg-secondary">
                      {selected.resolutionHistory.map((h) => (
                        <li key={h.id} className="flex items-center gap-1.5">
                          <CheckCircle2 size={13} className="text-success-text" />
                          <span>
                            {h.action.replace("_", " ")} ({h.resolvedByRole}) —{" "}
                            {h.note}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {actionError && (
                  <p className="rounded-lg border border-error-border bg-error-soft p-2.5 text-[12px] text-error-text">
                    {actionError}
                  </p>
                )}

                {/* Actions */}
                <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                  {selected.isFinancialOrStock ? (
                    <>
                      <Button
                        type="button"
                        variant="primary"
                        disabled={role !== "owner"}
                        onClick={() => handleAction("mark_owner_review")}
                        className="min-h-touch w-full"
                      >
                        {role === "owner"
                          ? "Flag for Server Reconciliation"
                          : "Owner Required"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleAction("resolve_later")}
                        className="min-h-touch w-full"
                      >
                        Resolve Later
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleAction("keep_local")}
                        className="min-h-touch w-full"
                      >
                        Keep Local Version
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleAction("keep_server")}
                        className="min-h-touch w-full"
                      >
                        Keep Server Version
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        onClick={() => handleAction("merge_fields")}
                        className="min-h-touch w-full"
                      >
                        Save Merged Fields
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleAction("resolve_later")}
                        className="min-h-touch w-full"
                      >
                        Resolve Later
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
