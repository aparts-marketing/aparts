import {
  Link2,
  Package,
  Receipt,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
  Trash2,
  Truck,
  Users,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Button, SearchInput } from "../../design-system";
import type {
  OperationQueueStatus,
  SyncModule,
  SyncOperation,
} from "../types";
import { SyncStatusBadge } from "./SyncStatusBadge";

const MODULE_ICONS: Record<SyncModule, typeof Package> = {
  products: Package,
  inventory: Package,
  purchases: ShoppingBag,
  sales: Receipt,
  customers: Users,
  suppliers: Truck,
  returns: RotateCcw,
};

export interface PendingOperationsListProps {
  operations: readonly SyncOperation[];
  initialStatusFilter?: OperationQueueStatus | "all";
  onRemoveOperation: (operationId: string) => void;
  removeError: string | null;
}

export function PendingOperationsList({
  operations,
  initialStatusFilter = "all",
  onRemoveOperation,
  removeError,
}: PendingOperationsListProps) {
  const [query, setQuery] = useState("");
  const [moduleFilter, setModuleFilter] = useState<SyncModule | "all">("all");
  const [statusFilter, setStatusFilter] = useState<OperationQueueStatus | "all">(
    initialStatusFilter,
  );
  const [sortOrder, setSortOrder] = useState<"oldest" | "newest">("oldest");
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedOp, setSelectedOp] = useState<SyncOperation | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = operations.filter((op) => {
      if (moduleFilter !== "all" && op.module !== moduleFilter) return false;
      if (statusFilter !== "all" && op.status !== statusFilter) return false;
      if (!q) return true;
      return (
        op.operationId.toLowerCase().includes(q) ||
        op.entityRef.toLowerCase().includes(q) ||
        op.actionLabel.toLowerCase().includes(q) ||
        op.staffRef.toLowerCase().includes(q)
      );
    });
    return list.slice().sort((a, b) =>
      sortOrder === "oldest"
        ? a.createdAt.localeCompare(b.createdAt)
        : b.createdAt.localeCompare(a.createdAt),
    );
  }, [moduleFilter, operations, query, sortOrder, statusFilter]);

  const activeFilters =
    (moduleFilter !== "all" ? 1 : 0) + (statusFilter !== "all" ? 1 : 0);

  return (
    <div className="flex flex-col gap-3">
      {/* Search + Filter in One Row */}
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <SearchInput
            placeholder="Search reference, ID, action..."
            value={query}
            onChange={setQuery}
            aria-label="Search pending operations"
          />
        </div>
        <button
          type="button"
          onClick={() => setFilterOpen(true)}
          className={[
            "ds-focus-ring inline-flex min-h-touch shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[12px] font-semibold",
            activeFilters > 0
              ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
              : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
          ].join(" ")}
        >
          <SlidersHorizontal size={15} />
          <span>Filter{activeFilters > 0 ? ` (${activeFilters})` : ""}</span>
        </button>
      </div>

      {removeError && (
        <p
          role="alert"
          className="rounded-lg border border-warning-border bg-warning-soft px-3 py-2 text-[12px] text-warning-text"
        >
          {removeError}
        </p>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-edge-subtle bg-surface px-4 py-10 text-center text-[13px] text-fg-muted">
          No operations match your filter.
        </div>
      ) : (
        <ul className="divide-y divide-edge-subtle overflow-hidden rounded-xl border border-edge-subtle bg-surface">
          {filtered.map((op) => {
            const Icon = MODULE_ICONS[op.module];
            const timeShort = op.createdAt.slice(11, 16);
            return (
              <li key={op.operationId}>
                <button
                  type="button"
                  onClick={() => setSelectedOp(op)}
                  className="ds-focus-ring flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left hover:bg-surface-subtle"
                >
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-primary-soft text-fg-brand">
                    <Icon size={15} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-2">
                      <span className="truncate text-[13px] font-bold text-fg-primary">
                        {op.actionLabel}
                      </span>
                      <SyncStatusBadge status={op.status} compact />
                    </span>
                    <span className="mt-0.5 block text-[11px] text-fg-secondary">
                      {op.entityRef} · {timeShort} · {op.staffRef}
                      {op.retryCount > 0 ? ` · Retry #${op.retryCount}` : ""}
                    </span>
                    {op.dependsOn.length > 0 && (
                      <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-info-text">
                        <Link2 size={11} /> Waits for {op.dependsOn.join(", ")}
                      </span>
                    )}
                    {op.errorDescription && (
                      <span className="mt-0.5 block truncate text-[11px] text-error-text">
                        {op.errorDescription}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Filter Bottom Sheet */}
      {filterOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setFilterOpen(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-t-2xl border border-edge-subtle bg-surface p-4 shadow-xl sm:rounded-2xl"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-[16px] font-bold text-fg-primary">
                  Filter Operations
                </h3>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setFilterOpen(false)}
                  className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="flex flex-col gap-3 text-[13px]">
                <label className="flex flex-col gap-1 font-semibold">
                  Module
                  <select
                    value={moduleFilter}
                    onChange={(e) =>
                      setModuleFilter(e.target.value as SyncModule | "all")
                    }
                    className="min-h-touch rounded-lg border border-edge-default px-2.5 font-normal"
                  >
                    <option value="all">All Modules</option>
                    <option value="products">Products</option>
                    <option value="inventory">Inventory</option>
                    <option value="purchases">Purchases</option>
                    <option value="sales">Sales</option>
                    <option value="customers">Customers</option>
                    <option value="suppliers">Suppliers</option>
                    <option value="returns">Returns</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 font-semibold">
                  Status
                  <select
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(
                        e.target.value as OperationQueueStatus | "all",
                      )
                    }
                    className="min-h-touch rounded-lg border border-edge-default px-2.5 font-normal"
                  >
                    <option value="all">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="failed">Failed</option>
                    <option value="conflict">Conflict</option>
                    <option value="local_only">Local Only</option>
                    <option value="synced">Synced</option>
                  </select>
                </label>

                <div className="flex items-center justify-between">
                  <span className="font-semibold">Order</span>
                  <div className="inline-flex rounded-lg border border-edge-subtle bg-bg-subtle p-0.5">
                    {(["oldest", "newest"] as const).map((ord) => (
                      <button
                        key={ord}
                        type="button"
                        aria-pressed={sortOrder === ord}
                        onClick={() => setSortOrder(ord)}
                        className={[
                          "min-h-[34px] rounded-md px-3 text-[12px] font-semibold capitalize",
                          sortOrder === ord
                            ? "bg-surface text-fg-primary shadow-xs"
                            : "text-fg-secondary",
                        ].join(" ")}
                      >
                        {ord} first
                      </button>
                    ))}
                  </div>
                </div>

                <Button
                  type="button"
                  variant="primary"
                  onClick={() => setFilterOpen(false)}
                  className="min-h-touch w-full"
                >
                  Done
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Operation Details Sheet */}
      {selectedOp &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setSelectedOp(null)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-2xl border border-edge-subtle bg-surface p-4 shadow-xl sm:rounded-2xl"
            >
              <div className="flex items-start justify-between gap-2 border-b border-edge-subtle pb-3">
                <div className="min-w-0">
                  <SyncStatusBadge status={selectedOp.status} compact />
                  <h3 className="mt-1 text-[15px] font-bold text-fg-primary">
                    {selectedOp.actionLabel}
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setSelectedOp(null)}
                  className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted"
                >
                  <X size={20} />
                </button>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-2.5 text-[12px]">
                <div>
                  <dt className="text-fg-muted">Operation ID</dt>
                  <dd className="ds-numeric font-bold text-fg-primary">
                    {selectedOp.operationId}
                  </dd>
                </div>
                <div>
                  <dt className="text-fg-muted">Reference</dt>
                  <dd className="ds-numeric font-bold text-fg-primary">
                    {selectedOp.entityRef}
                  </dd>
                </div>
                <div>
                  <dt className="text-fg-muted">Device</dt>
                  <dd className="font-medium text-fg-primary">
                    {selectedOp.deviceRef}
                  </dd>
                </div>
                <div>
                  <dt className="text-fg-muted">Staff</dt>
                  <dd className="font-medium text-fg-primary">
                    {selectedOp.staffRef}
                  </dd>
                </div>
                <div>
                  <dt className="text-fg-muted">Retries</dt>
                  <dd className="ds-numeric font-medium text-fg-primary">
                    {selectedOp.retryCount}
                  </dd>
                </div>
                <div>
                  <dt className="text-fg-muted">Protected</dt>
                  <dd className="font-medium text-fg-primary">
                    {selectedOp.isProtectedFinancialOrStock ? "Yes" : "No"}
                  </dd>
                </div>
              </dl>

              {selectedOp.conflictDetail && (
                <p className="mt-3 rounded-lg border border-error-border bg-error-soft p-2.5 text-[12px] text-error-text">
                  <strong>Conflict Review:</strong> {selectedOp.conflictDetail}
                </p>
              )}
              {selectedOp.errorDescription && !selectedOp.conflictDetail && (
                <p className="mt-3 rounded-lg border border-warning-border bg-warning-soft p-2.5 text-[12px] text-warning-text">
                  {selectedOp.errorDescription}
                </p>
              )}

              <div className="mt-4 flex gap-2">
                {!selectedOp.isProtectedFinancialOrStock &&
                  selectedOp.status !== "synced" && (
                    <Button
                      type="button"
                      variant="outline"
                      leadingIcon={<Trash2 />}
                      onClick={() => {
                        onRemoveOperation(selectedOp.operationId);
                        setSelectedOp(null);
                      }}
                      className="min-h-touch flex-1"
                    >
                      Remove
                    </Button>
                  )}
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => setSelectedOp(null)}
                  className="min-h-touch flex-1"
                >
                  Close
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
