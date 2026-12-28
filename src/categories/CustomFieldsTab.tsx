import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  GripVertical,
  Plus,
  SearchX,
  SlidersHorizontal,
} from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import type {
  CategoryRecord,
  CustomFieldRecord,
  SubcategoryRecord,
} from "../data/apartsDb";
import { CategoryRepositoryError } from "../data/categoryRepository";
import { useCustomFieldCatalog } from "../data/CustomFieldCatalogContext";
import { useProductCatalog } from "../data/ProductCatalogContext";
import { Button, SearchInput } from "../design-system/components";
import type { UserRole } from "../more/menuConfig";
import { ArchiveCustomFieldDialog } from "./ArchiveCustomFieldDialog";
import { CategoryStatusBadge } from "./CategoryStatusBadge";
import { CustomFieldActionMenu } from "./CustomFieldActionMenu";
import {
  CustomFieldFormModal,
  type CustomFieldFormSubmitValues,
} from "./CustomFieldFormModal";
import {
  countProductsUsingCustomField,
  CUSTOM_FIELD_TYPE_LABELS,
  getScopeLabel,
  moveItemById,
  reorderItems,
} from "./customFieldRules";

export interface CustomFieldsTabProps {
  category: CategoryRecord;
  subcategories: readonly SubcategoryRecord[];
  selectedSubcategoryFilter: string; // "all" | "category-level" | subcategoryId
  onChangeSubcategoryFilter: (next: string) => void;
  userRole?: UserRole;
  onToast: (message: string) => void;
}

type FieldStatusFilter = "all" | "active" | "archived";

/**
 * Custom Field Management tab rendered inside Category Details (`/categories/:categoryId`).
 * Supports category-level & subcategory-specific scopes, inherited distinction,
 * drag-and-drop ordering + accessible Move Up/Down buttons, and owner-only edits.
 */
export function CustomFieldsTab({
  category,
  subcategories,
  selectedSubcategoryFilter,
  onChangeSubcategoryFilter,
  userRole = "owner",
  onToast,
}: CustomFieldsTabProps) {
  const isOwner = userRole === "owner";
  const {
    customFields,
    isLoading,
    createCustomField,
    updateCustomField,
    duplicateCustomField,
    reorderCustomFields,
    archiveCustomField,
    restoreCustomField,
  } = useCustomFieldCatalog();
  const { products } = useProductCatalog();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<FieldStatusFilter>("all");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [modalState, setModalState] = useState<{
    open: boolean;
    mode: "create" | "edit";
    field: CustomFieldRecord | null;
  }>({ open: false, mode: "create", field: null });

  const [archiveTarget, setArchiveTarget] = useState<CustomFieldRecord | null>(
    null,
  );
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  const categorySubcategories = useMemo(
    () =>
      subcategories
        .filter((s) => s.parentId === category.id)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [category.id, subcategories],
  );

  const subcategoryById = useMemo(
    () => new Map(categorySubcategories.map((s) => [s.id, s])),
    [categorySubcategories],
  );

  const categoryFields = useMemo(
    () => customFields.filter((f) => f.categoryId === category.id),
    [category.id, customFields],
  );

  const scopedFields = useMemo(() => {
    const items: Array<{ field: CustomFieldRecord; isInherited: boolean }> = [];
    for (const f of categoryFields) {
      if (selectedSubcategoryFilter === "all") {
        items.push({ field: f, isInherited: false });
      } else if (selectedSubcategoryFilter === "category-level") {
        if (f.subcategoryId === null) {
          items.push({ field: f, isInherited: false });
        }
      } else {
        if (f.subcategoryId === selectedSubcategoryFilter) {
          items.push({ field: f, isInherited: false });
        } else if (f.subcategoryId === null) {
          items.push({ field: f, isInherited: true });
        }
      }
    }
    return items.sort((a, b) => {
      if (a.isInherited !== b.isInherited) return a.isInherited ? -1 : 1;
      if (a.field.displayOrder !== b.field.displayOrder) {
        return a.field.displayOrder - b.field.displayOrder;
      }
      return a.field.name.localeCompare(b.field.name);
    });
  }, [categoryFields, selectedSubcategoryFilter]);

  const statusCounts = useMemo(() => {
    let active = 0;
    let archived = 0;
    for (const item of scopedFields) {
      if (item.field.archived) archived += 1;
      else active += 1;
    }
    return { all: scopedFields.length, active, archived };
  }, [scopedFields]);

  const visibleRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedFields
      .filter(({ field }) => {
        if (statusFilter === "active" && field.archived) return false;
        if (statusFilter === "archived" && !field.archived) return false;
        if (q) {
          const scopeLabel = getScopeLabel(
            field,
            subcategoryById,
          ).toLowerCase();
          const typeLabel = CUSTOM_FIELD_TYPE_LABELS[field.type].toLowerCase();
          return (
            field.name.toLowerCase().includes(q) ||
            typeLabel.includes(q) ||
            scopeLabel.includes(q) ||
            (field.unit ?? "").toLowerCase().includes(q)
          );
        }
        return true;
      })
      .map(({ field, isInherited }) => ({
        field,
        isInherited,
        scopeLabel: getScopeLabel(field, subcategoryById),
        productCount: countProductsUsingCustomField(field, products),
      }));
  }, [products, query, scopedFields, statusFilter, subcategoryById]);

  // Allow reordering cleanly when owner views an unfiltered scope group.
  const canReorder =
    isOwner &&
    query.trim().length === 0 &&
    statusFilter !== "archived" &&
    visibleRows.length > 1;

  const reorderableGroupIds = useMemo(
    () =>
      visibleRows
        .filter((r) => !r.isInherited && !r.field.archived)
        .map((r) => r.field.id),
    [visibleRows],
  );

  const editAffectedCount = useMemo(() => {
    if (!modalState.field) return 0;
    return countProductsUsingCustomField(modalState.field, products);
  }, [modalState.field, products]);

  const archiveTargetCount = useMemo(() => {
    if (!archiveTarget) return 0;
    return countProductsUsingCustomField(archiveTarget, products);
  }, [archiveTarget, products]);

  const handleSave = useCallback(
    async (
      values: CustomFieldFormSubmitValues,
      options: { addAnother: boolean },
    ) => {
      if (modalState.mode === "create") {
        const created = await createCustomField(values);
        onToast(`Custom field "${created.name}" added.`);
        if (!options.addAnother) {
          setModalState((prev) => ({ ...prev, open: false }));
        }
        return;
      }
      if (!modalState.field) return;
      const updated = await updateCustomField({
        id: modalState.field.id,
        name: values.name,
        type: values.type,
        unit: values.unit,
        units: values.units,
        options: values.options,
        placeholder: values.placeholder,
        helperText: values.helperText,
        showInPreview: values.showInPreview,
        searchable: values.searchable,
        filterable: values.filterable,
        affectedProductCount: editAffectedCount,
      });
      setModalState((prev) => ({ ...prev, open: false }));
      onToast(`Custom field "${updated.name}" updated.`);
    },
    [
      createCustomField,
      editAffectedCount,
      modalState.field,
      modalState.mode,
      onToast,
      updateCustomField,
    ],
  );

  const handleDuplicate = useCallback(
    async (field: CustomFieldRecord) => {
      setActionError(null);
      try {
        const copy = await duplicateCustomField(field.id);
        onToast(`Created "${copy.name}".`);
      } catch (err) {
        setActionError(
          err instanceof CategoryRepositoryError
            ? err.userMessage
            : "Unable to duplicate field.",
        );
      }
    },
    [duplicateCustomField, onToast],
  );

  const handleConfirmArchive = useCallback(
    async (field: CustomFieldRecord) => {
      setArchiveBusy(true);
      setArchiveError(null);
      try {
        await archiveCustomField(field.id);
        setArchiveTarget(null);
        onToast(`Field "${field.name}" archived.`);
      } catch (err) {
        setArchiveError(
          err instanceof CategoryRepositoryError
            ? err.userMessage
            : "Unable to archive field.",
        );
      } finally {
        setArchiveBusy(false);
      }
    },
    [archiveCustomField, onToast],
  );

  const handleRestore = useCallback(
    async (field: CustomFieldRecord) => {
      setActionError(null);
      try {
        await restoreCustomField(field.id);
        onToast(`Field "${field.name}" restored.`);
      } catch (err) {
        setActionError(
          err instanceof CategoryRepositoryError
            ? err.userMessage
            : "Unable to restore field.",
        );
      }
    },
    [onToast, restoreCustomField],
  );

  const handleMove = useCallback(
    async (fieldId: string, direction: "up" | "down") => {
      const reorderableRows = visibleRows
        .filter((r) => !r.isInherited && !r.field.archived)
        .map((r) => ({ id: r.field.id }));
      const next = moveItemById(reorderableRows, fieldId, direction);
      await reorderCustomFields(next.map((i) => i.id));
      onToast("Field order updated.");
    },
    [onToast, reorderCustomFields, visibleRows],
  );

  const handleDropRow = useCallback(
    async (targetRowIndex: number) => {
      if (dragIndex === null || dragIndex === targetRowIndex) {
        setDragIndex(null);
        return;
      }
      const dragged = visibleRows[dragIndex];
      const target = visibleRows[targetRowIndex];
      setDragIndex(null);
      if (
        !dragged ||
        !target ||
        dragged.isInherited ||
        target.isInherited ||
        dragged.field.archived ||
        target.field.archived
      ) {
        return;
      }
      const activeIds = reorderableGroupIds;
      const fromIdx = activeIds.indexOf(dragged.field.id);
      const toIdx = activeIds.indexOf(target.field.id);
      if (fromIdx === -1 || toIdx === -1) return;
      const reordered = reorderItems(activeIds, fromIdx, toIdx);
      await reorderCustomFields(reordered);
      onToast("Field order updated.");
    },
    [dragIndex, onToast, reorderCustomFields, reorderableGroupIds, visibleRows],
  );

  if (isLoading) {
    return (
      <div aria-busy="true" className="flex flex-col gap-2.5 pt-2">
        <div className="h-12 animate-pulse rounded-lg border border-edge-subtle bg-surface" />
        <div className="h-20 animate-pulse rounded-lg border border-edge-subtle bg-surface" />
        <div className="h-20 animate-pulse rounded-lg border border-edge-subtle bg-surface" />
      </div>
    );
  }

  const defaultSubForCreate =
    selectedSubcategoryFilter !== "all" &&
    selectedSubcategoryFilter !== "category-level"
      ? selectedSubcategoryFilter
      : null;

  return (
    <div data-testid="custom-fields-tab" className="flex flex-col gap-3.5">
      {/* Heading + Add CTA */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold leading-6 text-fg-primary">
            Custom Fields
          </h2>
          <p className="text-[12px] text-fg-muted">
            All specifications remain optional during product creation.
          </p>
        </div>

        {isOwner ? (
          <Button
            variant="primary"
            leadingIcon={<Plus />}
            data-testid="add-custom-field-btn"
            onClick={() =>
              setModalState({ open: true, mode: "create", field: null })
            }
          >
            Add Custom Field
          </Button>
        ) : (
          <span className="rounded-full bg-bg-subtle px-3 py-1 text-[12px] font-medium text-fg-muted">
            Owner only
          </span>
        )}
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-error-border bg-error-soft px-3.5 py-2.5 text-[13px] font-medium text-error-text"
        >
          <AlertCircle
            size={16}
            strokeWidth={2}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />
          <span>{actionError}</span>
        </div>
      )}

      {/* Search + Scope & Status Filters */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:flex-1">
          <div className="w-full sm:max-w-xs">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search custom fields"
              data-testid="custom-fields-search-input"
            />
          </div>

          <select
            aria-label="Filter by subcategory scope"
            value={selectedSubcategoryFilter}
            data-testid="custom-fields-scope-select"
            onChange={(e) => onChangeSubcategoryFilter(e.target.value)}
            className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[13px] font-semibold text-fg-primary sm:w-auto sm:max-w-[240px]"
          >
            <option value="all">All Scopes ({categoryFields.length})</option>
            <option value="category-level">Category-level Only</option>
            {categorySubcategories.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name} (+ inherited)
              </option>
            ))}
          </select>
        </div>

        <div
          role="group"
          aria-label="Filter custom fields by status"
          className="flex flex-wrap items-center gap-1.5"
        >
          {(
            [
              { id: "all", label: "All", count: statusCounts.all },
              { id: "active", label: "Active", count: statusCounts.active },
              {
                id: "archived",
                label: "Archived",
                count: statusCounts.archived,
              },
            ] as const
          ).map((f) => {
            const selected = statusFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={selected}
                data-testid={`custom-fields-filter-${f.id}`}
                onClick={() => setStatusFilter(f.id)}
                className={[
                  "ds-focus-ring inline-flex min-h-touch shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 text-[12px] font-semibold leading-none transition-colors sm:px-3.5 sm:text-[13px]",
                  selected
                    ? "border-brand-primary bg-brand-primary text-fg-inverse shadow-xs"
                    : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle hover:text-fg-primary",
                ].join(" ")}
              >
                <span>{f.label}</span>
                <span
                  className={[
                    "ds-numeric text-[11px] sm:text-[12px]",
                    selected ? "text-fg-inverse/90" : "text-fg-muted",
                  ].join(" ")}
                >
                  {f.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty States & Field List */}
      {scopedFields.length === 0 ? (
        <div
          data-testid="custom-fields-empty-state"
          className="flex flex-col items-center gap-3 rounded-lg border border-edge-subtle bg-surface px-5 py-12 text-center"
        >
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-brand-primary-soft text-brand-primary">
            <SlidersHorizontal
              size={24}
              strokeWidth={1.85}
              aria-hidden="true"
            />
          </span>
          <div className="max-w-xs">
            <h3 className="text-[16px] font-semibold text-fg-primary">
              No custom fields yet
            </h3>
            <p className="mt-1 text-[13px] leading-[18px] text-fg-secondary">
              Configure technical specifications like wattage, diameter, or
              winding type for {category.name}.
            </p>
          </div>
          {isOwner && (
            <Button
              variant="primary"
              leadingIcon={<Plus />}
              onClick={() =>
                setModalState({ open: true, mode: "create", field: null })
              }
            >
              Add Custom Field
            </Button>
          )}
        </div>
      ) : visibleRows.length === 0 ? (
        <div
          data-testid="custom-fields-no-results"
          className="flex flex-col items-center gap-3 rounded-lg border border-edge-subtle bg-surface px-5 py-12 text-center"
        >
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-bg-subtle text-fg-muted">
            <SearchX size={24} strokeWidth={1.85} aria-hidden="true" />
          </span>
          <div className="max-w-xs">
            <h3 className="text-[16px] font-semibold text-fg-primary">
              No matching fields
            </h3>
            <p className="mt-1 text-[13px] leading-[18px] text-fg-secondary">
              Try a different search keyword or reset the status filter.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => {
              setQuery("");
              setStatusFilter("all");
            }}
          >
            Clear Filters
          </Button>
        </div>
      ) : (
        <ul data-testid="custom-fields-list" className="flex flex-col gap-2">
          {visibleRows.map(
            ({ field, isInherited, scopeLabel, productCount }, rowIndex) => {
              const unitDisplay =
                field.units && field.units.length > 0
                  ? field.units.join(" / ")
                  : field.unit || "";
              const groupIdx = reorderableGroupIds.indexOf(field.id);
              const showOrderControls =
                canReorder &&
                !isInherited &&
                !field.archived &&
                groupIdx !== -1;

              return (
                <li
                  key={field.id}
                  draggable={showOrderControls}
                  onDragStart={() => setDragIndex(rowIndex)}
                  onDragOver={(e) => {
                    if (
                      showOrderControls &&
                      dragIndex !== null &&
                      dragIndex !== rowIndex
                    ) {
                      e.preventDefault();
                    }
                  }}
                  onDrop={() => void handleDropRow(rowIndex)}
                  onDragEnd={() => setDragIndex(null)}
                  data-testid={`custom-field-card-${field.id}`}
                  className={[
                    "flex items-start gap-2.5 rounded-lg border p-3 shadow-xs transition-colors",
                    field.archived
                      ? "border-edge-subtle bg-surface-subtle/80"
                      : isInherited
                        ? "border-dashed border-edge-default bg-surface-subtle/40"
                        : "border-edge-subtle bg-surface",
                    dragIndex === rowIndex && "opacity-60",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  {showOrderControls && (
                    <div className="flex shrink-0 flex-col items-center gap-0.5 pt-0.5">
                      <span
                        aria-hidden="true"
                        className="hidden cursor-grab text-fg-muted sm:inline-flex"
                      >
                        <GripVertical size={15} strokeWidth={1.85} />
                      </span>
                      <button
                        type="button"
                        aria-label={`Move ${field.name} up`}
                        disabled={groupIdx === 0}
                        data-testid={`custom-field-up-${field.id}`}
                        onClick={() => void handleMove(field.id, "up")}
                        className="ds-focus-ring inline-flex h-[32px] w-[32px] items-center justify-center rounded text-fg-secondary hover:bg-bg-subtle disabled:opacity-30"
                      >
                        <ArrowUp size={14} strokeWidth={2} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${field.name} down`}
                        disabled={groupIdx === reorderableGroupIds.length - 1}
                        data-testid={`custom-field-down-${field.id}`}
                        onClick={() => void handleMove(field.id, "down")}
                        className="ds-focus-ring inline-flex h-[32px] w-[32px] items-center justify-center rounded text-fg-secondary hover:bg-bg-subtle disabled:opacity-30"
                      >
                        <ArrowDown
                          size={14}
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <h3 className="min-w-0 break-words text-[15px] font-semibold leading-5 text-fg-primary">
                        {field.name}
                      </h3>
                      <CategoryStatusBadge archived={field.archived} />
                      {isInherited && (
                        <span
                          data-testid={`custom-field-inherited-${field.id}`}
                          className="rounded-full border border-info-border bg-info-soft px-2 py-0.5 text-[11px] font-semibold text-info-text"
                        >
                          Inherited
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-fg-secondary">
                      <span className="rounded bg-bg-subtle px-2 py-0.5 font-medium text-fg-primary">
                        {CUSTOM_FIELD_TYPE_LABELS[field.type]}
                      </span>
                      {unitDisplay && (
                        <span className="rounded bg-brand-primary-soft px-2 py-0.5 font-semibold text-fg-brand">
                          {unitDisplay}
                        </span>
                      )}
                      <span className="text-fg-muted">{scopeLabel}</span>
                      {productCount > 0 && (
                        <span className="ds-numeric text-fg-muted">
                          {productCount}{" "}
                          {productCount === 1 ? "product" : "products"}
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-fg-muted">
                      {field.showInPreview && <span>Preview</span>}
                      {field.searchable && <span>Searchable</span>}
                      {field.filterable && <span>Filterable</span>}
                      {field.options && field.options.length > 0 && (
                        <span>
                          {field.options.filter((o) => !o.archived).length}{" "}
                          options
                        </span>
                      )}
                    </div>
                  </div>

                  {isOwner && (
                    <CustomFieldActionMenu
                      field={field}
                      productCount={productCount}
                      onEdit={(f) =>
                        setModalState({ open: true, mode: "edit", field: f })
                      }
                      onDuplicate={(f) => void handleDuplicate(f)}
                      onArchiveRequest={(f) => {
                        setArchiveError(null);
                        setArchiveTarget(f);
                      }}
                      onRestore={(f) => void handleRestore(f)}
                    />
                  )}
                </li>
              );
            },
          )}
        </ul>
      )}

      {/* Add / Edit Custom Field Modal */}
      <CustomFieldFormModal
        open={modalState.open}
        mode={modalState.mode}
        category={category}
        subcategories={categorySubcategories}
        existingFields={customFields}
        defaultSubcategoryId={defaultSubForCreate}
        initialField={modalState.field}
        affectedProductCount={editAffectedCount}
        onClose={() => setModalState((prev) => ({ ...prev, open: false }))}
        onSave={handleSave}
      />

      {/* Archive Field Dialog */}
      <ArchiveCustomFieldDialog
        field={archiveTarget}
        productCount={archiveTargetCount}
        busy={archiveBusy}
        error={archiveError}
        onCancel={() => {
          if (!archiveBusy) {
            setArchiveTarget(null);
            setArchiveError(null);
          }
        }}
        onConfirm={(f) => void handleConfirmArchive(f)}
      />
    </div>
  );
}
