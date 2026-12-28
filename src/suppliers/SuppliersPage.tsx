import { AlertCircle, CheckCircle2, Plus, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "../design-system";
import { SupplierArchiveDialog } from "./components/SupplierArchiveDialog";
import { SupplierCard } from "./components/SupplierCard";
import { SupplierEmptyState } from "./components/SupplierEmptyState";
import { SupplierFilterSheet } from "./components/SupplierFilterSheet";
import { SupplierFormModal } from "./components/SupplierFormModal";
import { SupplierQuickViewSheet } from "./components/SupplierQuickViewSheet";
import { SupplierSortSheet } from "./components/SupplierSortSheet";
import { SupplierSummaryBar } from "./components/SupplierSummaryBar";
import { SupplierTable } from "./components/SupplierTable";
import { SupplierToolbar } from "./components/SupplierToolbar";
import { useSuppliers } from "./hooks/useSuppliers";
import type {
  SupplierRepository,
  SupplierViewItem,
  SupplierViewerRole,
} from "./types/supplier";

export interface SuppliersPageProps {
  /** Role controls financial visibility and management actions (Owner vs Employee). */
  role?: SupplierViewerRole;
  /** Shared visual financial privacy toggle (Owner view). */
  amountsHidden?: boolean;
  onToggleAmountsHidden?: () => void;
  /** Optional handler invoked when a supplier card/row is selected to open full details. */
  onSelectSupplier?: (item: SupplierViewItem) => void;
  /** Increment to silently reload directory data without clearing filters or search. */
  refreshToken?: number;
  /** Optional handler to open New Purchase Entry from Supplier Management. */
  onNewPurchase?: () => void;
  /** Replaceable repository adapter (mock preview today, Dexie/API later). */
  repository?: SupplierRepository;
}

function SupplierSkeletonList() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading suppliers"
      className="flex flex-col gap-2.5"
    >
      {[1, 2, 3, 4].map((idx) => (
        <div
          key={idx}
          className="h-[104px] animate-pulse rounded-xl border border-edge-subtle bg-surface"
        />
      ))}
    </div>
  );
}

/**
 * Reusable Supplier Management page designed for direct integration into the
 * main APARTS `/suppliers` route without rewriting.
 */
export function SuppliersPage({
  role = "owner",
  amountsHidden = false,
  onToggleAmountsHidden,
  onSelectSupplier,
  refreshToken,
  onNewPurchase,
  repository,
}: SuppliersPageProps) {
  const state = useSuppliers({ repository, role });
  const prevRefreshRef = useRef(refreshToken);
  useEffect(() => {
    if (refreshToken !== undefined && refreshToken !== prevRefreshRef.current) {
      prevRefreshRef.current = refreshToken;
      void state.reload();
    }
  }, [refreshToken, state]);
  const isOwner = role === "owner";

  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [quickViewItem, setQuickViewItem] = useState<SupplierViewItem | null>(
    null,
  );
  const [formState, setFormState] = useState<{
    open: boolean;
    mode: "create" | "edit";
    supplier: SupplierViewItem["supplier"] | null;
  }>({ open: false, mode: "create", supplier: null });
  const [archiveDialog, setArchiveDialog] = useState<{
    open: boolean;
    mode: "archive" | "restore";
    item: SupplierViewItem | null;
  }>({ open: false, mode: "archive", item: null });

  const handleCopyPhone = useCallback(
    async (phone: string) => {
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(phone);
        }
        state.showFeedback("success", `Copied ${phone}.`);
      } catch {
        state.showFeedback("error", "Unable to copy phone number.");
      }
    },
    [state],
  );

  const openAddForm = useCallback(() => {
    if (!isOwner) return;
    setFormState({ open: true, mode: "create", supplier: null });
  }, [isOwner]);

  const openEditForm = useCallback(
    (item: SupplierViewItem) => {
      if (!isOwner) return;
      setFormState({ open: true, mode: "edit", supplier: item.supplier });
    },
    [isOwner],
  );

  const hasFiltersOrSearch =
    state.searchQuery.trim().length > 0 || state.activeFilterCount > 0;

  return (
    <div
      data-testid="suppliers-page"
      className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-4 md:px-6 md:py-5"
    >
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="truncate text-[22px] font-bold leading-7 tracking-[-0.02em] text-fg-primary">
            Suppliers
          </h1>
          <p className="truncate text-[13px] leading-5 text-fg-secondary">
            Supplier contacts &amp; accounts.
          </p>
        </div>

        {isOwner && (
          <div className="flex shrink-0 items-center gap-2">
            {onNewPurchase && (
              <Button
                type="button"
                variant="outline"
                data-testid="suppliers-new-purchase-button"
                onClick={onNewPurchase}
                className="min-h-touch shrink-0 px-3"
              >
                New Purchase
              </Button>
            )}
            <Button
              type="button"
              variant="primary"
              leadingIcon={<Plus />}
              data-testid="add-supplier-button"
              onClick={openAddForm}
              className="min-h-touch shrink-0"
            >
              Add Supplier
            </Button>
          </div>
        )}
      </div>

      {/* Feedback Banner */}
      {state.feedback && (
        <div
          role={state.feedback.kind === "error" ? "alert" : "status"}
          data-testid="supplier-feedback-toast"
          className={[
            "flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-[13px] font-medium",
            state.feedback.kind === "error"
              ? "border-error-border bg-error-soft text-error-text"
              : "border-success-border bg-success-soft text-success-text",
          ].join(" ")}
        >
          <div className="flex min-w-0 items-center gap-2">
            {state.feedback.kind === "error" ? (
              <AlertCircle size={16} strokeWidth={2.2} className="shrink-0" />
            ) : (
              <CheckCircle2 size={16} strokeWidth={2.2} className="shrink-0" />
            )}
            <span className="truncate">{state.feedback.message}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={state.dismissFeedback}
            className="ds-focus-ring inline-flex h-7 w-7 shrink-0 items-center justify-center rounded hover:bg-black/5"
          >
            <X size={14} strokeWidth={2.2} />
          </button>
        </div>
      )}

      {/* Compact Summary Bar */}
      <SupplierSummaryBar
        summary={state.summary}
        role={role}
        amountsHidden={amountsHidden}
        onToggleAmountsHidden={isOwner ? onToggleAmountsHidden : undefined}
      />

      {/* Search / Filter / Sort / Status Toolbar */}
      <SupplierToolbar
        query={state.searchQuery}
        onQueryChange={state.setSearchQuery}
        filters={state.filters}
        onStatusChange={(status) =>
          state.setFilters((prev) => ({ ...prev, status }))
        }
        activeFilterCount={state.activeFilterCount}
        sortBy={state.sortBy}
        role={role}
        activeCount={state.summary.activeSuppliers}
        archivedCount={state.summary.archivedSuppliers}
        onOpenFilters={() => setFilterOpen(true)}
        onOpenSort={() => setSortOpen(true)}
        onClearAll={state.clearAllFilters}
      />

      {/* Directory Content */}
      {state.loading ? (
        <SupplierSkeletonList />
      ) : state.error ? (
        <SupplierEmptyState
          variant="error"
          message={state.error}
          onRetry={() => void state.reload()}
        />
      ) : state.filteredItems.length === 0 ? (
        hasFiltersOrSearch ? (
          <SupplierEmptyState
            variant="no_results"
            canAdd={isOwner}
            onAdd={openAddForm}
            onClearFilters={state.clearAllFilters}
          />
        ) : (
          <SupplierEmptyState
            variant="empty"
            message={
              state.filters.status === "archived"
                ? "No archived suppliers"
                : "No active suppliers yet"
            }
            canAdd={isOwner && state.filters.status === "active"}
            onAdd={openAddForm}
          />
        )
      ) : (
        <>
          {/* Mobile & small-tablet compact cards */}
          <div
            data-testid="supplier-mobile-list"
            className="flex flex-col gap-2.5 md:hidden"
          >
            {state.filteredItems.map((item) => (
              <SupplierCard
                key={item.supplier.id}
                item={item}
                role={role}
                amountsHidden={amountsHidden}
                onSelect={onSelectSupplier}
                onQuickView={setQuickViewItem}
                onEdit={openEditForm}
                onCopyPhone={(phone) => void handleCopyPhone(phone)}
                onArchive={(target) =>
                  setArchiveDialog({
                    open: true,
                    mode: "archive",
                    item: target,
                  })
                }
                onRestore={(target) =>
                  setArchiveDialog({
                    open: true,
                    mode: "restore",
                    item: target,
                  })
                }
              />
            ))}
          </div>

          {/* Tablet & Desktop responsive table */}
          <div className="hidden md:block">
            <SupplierTable
              items={state.filteredItems}
              role={role}
              amountsHidden={amountsHidden}
              onSelect={onSelectSupplier}
              onQuickView={setQuickViewItem}
              onEdit={openEditForm}
              onCopyPhone={(phone) => void handleCopyPhone(phone)}
              onArchive={(target) =>
                setArchiveDialog({
                  open: true,
                  mode: "archive",
                  item: target,
                })
              }
              onRestore={(target) =>
                setArchiveDialog({
                  open: true,
                  mode: "restore",
                  item: target,
                })
              }
            />
          </div>
        </>
      )}

      {/* Sheets & Dialogs */}
      <SupplierFilterSheet
        open={filterOpen}
        filters={state.filters}
        availableDistricts={state.availableDistricts}
        role={role}
        onApply={state.setFilters}
        onClose={() => setFilterOpen(false)}
      />

      <SupplierSortSheet
        open={sortOpen}
        options={state.sortOptions}
        selected={state.sortBy}
        onSelect={state.setSortBy}
        onClose={() => setSortOpen(false)}
      />

      <SupplierQuickViewSheet
        open={Boolean(quickViewItem)}
        item={quickViewItem}
        role={role}
        amountsHidden={amountsHidden}
        onCopyPhone={(phone) => void handleCopyPhone(phone)}
        onEdit={openEditForm}
        onClose={() => setQuickViewItem(null)}
      />

      <SupplierFormModal
        open={formState.open}
        mode={formState.mode}
        editingSupplier={formState.supplier}
        existingSuppliers={state.suppliers}
        onCreate={state.createSupplier}
        onUpdate={state.updateSupplier}
        onClose={() =>
          setFormState((prev) => ({ ...prev, open: false, supplier: null }))
        }
      />

      <SupplierArchiveDialog
        open={archiveDialog.open}
        mode={archiveDialog.mode}
        item={archiveDialog.item}
        role={role}
        amountsHidden={amountsHidden}
        onCancel={() =>
          setArchiveDialog({ open: false, mode: "archive", item: null })
        }
        onConfirm={() => {
          const target = archiveDialog.item;
          const mode = archiveDialog.mode;
          setArchiveDialog({ open: false, mode: "archive", item: null });
          if (!target) return;
          if (mode === "archive") {
            void state.archiveSupplier(target.supplier.id);
          } else {
            void state.restoreSupplier(target.supplier.id);
          }
        }}
      />
    </div>
  );
}
