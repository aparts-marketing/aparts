import {
  AlertCircle,
  ArrowUpDown,
  Plus,
  RefreshCw,
  SearchX,
  Tags,
} from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { CategoryRecord } from "../data/apartsDb";
import { useCategoryCatalog } from "../data/CategoryCatalogContext";
import { useProductCatalog } from "../data/ProductCatalogContext";
import { CategoryRepositoryError } from "../data/categoryRepository";
import { Button, SearchInput } from "../design-system/components";
import { ArchiveCategoryDialog } from "./ArchiveCategoryDialog";
import { CategoryActionMenu } from "./CategoryActionMenu";
import {
  CategoryFormModal,
  type CategoryFormSubmitValues,
} from "./CategoryFormModal";
import { CategoryIcon } from "./CategoryIcon";
import {
  countProductsForCategory,
  countSubcategoriesForCategory,
  filterAndSortCategories,
  type CategorySortDirection,
  type CategoryStatusFilter,
} from "./categoryRules";
import { CategoryStatusBadge } from "./CategoryStatusBadge";
import { CategoryToast } from "./CategoryToast";

interface CategoryRowData {
  record: CategoryRecord;
  activeProducts: number;
  archivedProducts: number;
  subcategoryCount: number;
}

function CategoriesSkeleton() {
  return (
    <div
      data-testid="categories-loading"
      aria-busy="true"
      aria-label="Loading categories"
      className="flex flex-col gap-2.5"
    >
      {Array.from({ length: 5 }).map((_, idx) => (
        <div
          key={idx}
          className="flex min-h-[72px] animate-pulse items-center gap-3 rounded-lg border border-edge-subtle bg-surface p-3.5"
        >
          <div className="h-10 w-10 shrink-0 rounded-lg bg-bg-subtle" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="h-4 w-36 rounded bg-bg-subtle" />
            <div className="h-3 w-24 rounded bg-bg-subtle" />
          </div>
          <div className="h-6 w-16 rounded-full bg-bg-subtle" />
        </div>
      ))}
    </div>
  );
}

/**
 * Category Management screen mounted at `/categories`.
 *
 * - Compact cards on mobile, clean table on tablet/desktop.
 * - Live product counts derived from the unified product catalog (IndexedDB + sample).
 * - Live subcategory counts derived from Dexie `subcategories`.
 * - Tapping a category opens `/categories/:categoryId` for Subcategory Management.
 * - Add / Edit via responsive bottom sheet (mobile) or modal (desktop).
 * - Archive / Restore with confirmation dialog showing linked counts (never deletes).
 * - View Products opens Inventory filtered by the stable category ID.
 */
export function CategoriesPage() {
  const navigate = useNavigate();
  const {
    categories,
    subcategories,
    isLoading,
    storageError,
    refreshCategories,
    createCategory,
    updateCategory,
    archiveCategory,
    restoreCategory,
  } = useCategoryCatalog();
  const { products, refreshCatalog } = useProductCatalog();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<CategoryStatusFilter>("all");
  const [sortDirection, setSortDirection] =
    useState<CategorySortDirection>("asc");

  // Modal & dialog state
  const [formModalState, setFormModalState] = useState<{
    open: boolean;
    mode: "create" | "edit";
    category: CategoryRecord | null;
  }>({ open: false, mode: "create", category: null });

  const [archiveTarget, setArchiveTarget] = useState<CategoryRecord | null>(
    null,
  );
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const statusCounts = useMemo(() => {
    let active = 0;
    let archived = 0;
    for (const cat of categories) {
      if (cat.archived) archived += 1;
      else active += 1;
    }
    return { all: categories.length, active, archived };
  }, [categories]);

  const filteredCategories = useMemo(
    () =>
      filterAndSortCategories(categories, {
        query,
        status: statusFilter,
        sortDirection,
      }),
    [categories, query, sortDirection, statusFilter],
  );

  const rows = useMemo<CategoryRowData[]>(
    () =>
      filteredCategories.map((record) => {
        const prodCounts = countProductsForCategory(record, products);
        const subCount = countSubcategoriesForCategory(
          record.id,
          subcategories,
        );
        return {
          record,
          activeProducts: prodCounts.activeCount,
          archivedProducts: prodCounts.archivedCount,
          subcategoryCount: subCount,
        };
      }),
    [filteredCategories, products, subcategories],
  );

  const archiveTargetCounts = useMemo(() => {
    if (!archiveTarget) {
      return { activeCount: 0, archivedCount: 0, subcategoryCount: 0 };
    }
    const p = countProductsForCategory(archiveTarget, products);
    const s = countSubcategoriesForCategory(archiveTarget.id, subcategories);
    return {
      activeCount: p.activeCount,
      archivedCount: p.archivedCount,
      subcategoryCount: s,
    };
  }, [archiveTarget, products, subcategories]);

  const handleOpenDetails = useCallback(
    (category: CategoryRecord) => {
      navigate(`/categories/${encodeURIComponent(category.id)}`);
    },
    [navigate],
  );

  const openCreateModal = useCallback(() => {
    setActionError(null);
    setFormModalState({ open: true, mode: "create", category: null });
  }, []);

  const openEditModal = useCallback((category: CategoryRecord) => {
    setActionError(null);
    setFormModalState({ open: true, mode: "edit", category });
  }, []);

  const closeFormModal = useCallback(() => {
    setFormModalState((prev) => ({ ...prev, open: false }));
  }, []);

  const handleSaveCategory = useCallback(
    async (
      values: CategoryFormSubmitValues,
      options: { addAnother: boolean },
    ) => {
      if (formModalState.mode === "create") {
        const created = await createCategory(values);
        setToastMessage(`Category "${created.name}" added.`);
        if (!options.addAnother) {
          closeFormModal();
        }
        return;
      }

      if (!formModalState.category) return;
      const updated = await updateCategory({
        id: formModalState.category.id,
        ...values,
      });
      await refreshCatalog();
      setToastMessage(`Category "${updated.name}" updated.`);
      closeFormModal();
    },
    [
      closeFormModal,
      createCategory,
      formModalState.category,
      formModalState.mode,
      refreshCatalog,
      updateCategory,
    ],
  );

  const handleViewProducts = useCallback(
    (category: CategoryRecord) => {
      navigate(`/inventory?category=${encodeURIComponent(category.id)}`);
    },
    [navigate],
  );

  const handleConfirmArchive = useCallback(
    async (category: CategoryRecord) => {
      setArchiveBusy(true);
      setArchiveError(null);
      try {
        await archiveCategory(category.id);
        setArchiveTarget(null);
        setToastMessage(`Category "${category.name}" archived.`);
      } catch (err) {
        setArchiveError(
          err instanceof CategoryRepositoryError
            ? err.userMessage
            : "Unable to archive category. Please try again.",
        );
      } finally {
        setArchiveBusy(false);
      }
    },
    [archiveCategory],
  );

  const handleRestore = useCallback(
    async (category: CategoryRecord) => {
      setActionError(null);
      try {
        await restoreCategory(category.id);
        setToastMessage(`Category "${category.name}" restored.`);
      } catch (err) {
        setActionError(
          err instanceof CategoryRepositoryError
            ? err.userMessage
            : "Unable to restore category. Please try again.",
        );
      }
    },
    [restoreCategory],
  );

  const clearFilters = () => {
    setQuery("");
    setStatusFilter("all");
  };

  const hasFilters = query.trim().length > 0 || statusFilter !== "all";
  const totalCountLabel =
    statusCounts.all === 1 ? "1 Category" : `${statusCounts.all} Categories`;

  return (
    <div
      data-testid="categories-page"
      className="mx-auto flex w-full max-w-5xl flex-col gap-4 pb-6"
    >
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold leading-7 tracking-[-0.015em] text-fg-primary">
            Categories
          </h1>
          <p
            data-testid="categories-total-count"
            className="ds-numeric mt-0.5 text-[13px] leading-[18px] text-fg-secondary"
          >
            {isLoading ? "Loading..." : totalCountLabel}
          </p>
        </div>

        <Button
          variant="primary"
          leadingIcon={<Plus />}
          onClick={openCreateModal}
          data-testid="add-category-btn"
        >
          Add Category
        </Button>
      </div>

      {/* Action error banner */}
      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-error-border bg-error-soft px-3.5 py-2.5 text-[13px] font-medium leading-[18px] text-error-text"
        >
          <AlertCircle
            size={16}
            strokeWidth={2}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />
          <span className="min-w-0 flex-1 break-words">{actionError}</span>
        </div>
      )}

      {/* Search, Filter & Sort Controls */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="w-full lg:max-w-sm">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search categories"
            data-testid="categories-search-input"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div
            role="group"
            aria-label="Filter categories by status"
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
            ).map((filter) => {
              const selected = statusFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  aria-pressed={selected}
                  data-testid={`categories-filter-${filter.id}`}
                  onClick={() => setStatusFilter(filter.id)}
                  className={[
                    "ds-focus-ring inline-flex min-h-touch shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 text-[12px] font-semibold leading-none transition-colors duration-100 sm:gap-1.5 sm:px-3.5 sm:text-[13px]",
                    selected
                      ? "border-brand-primary bg-brand-primary text-fg-inverse shadow-xs"
                      : "border-edge-default bg-surface text-fg-secondary hover:border-edge-strong hover:bg-surface-subtle hover:text-fg-primary",
                  ].join(" ")}
                >
                  <span>{filter.label}</span>
                  <span
                    className={[
                      "ds-numeric text-[11px] sm:text-[12px]",
                      selected ? "text-fg-inverse/90" : "text-fg-muted",
                    ].join(" ")}
                  >
                    {filter.count}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() =>
              setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"))
            }
            aria-label={`Sort alphabetically: currently ${sortDirection === "asc" ? "A to Z" : "Z to A"}`}
            data-testid="categories-sort-toggle"
            className="ds-focus-ring inline-flex min-h-touch shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-edge-default bg-surface px-2.5 text-[12px] font-semibold text-fg-secondary shadow-xs transition-colors duration-100 hover:bg-surface-subtle hover:text-fg-primary sm:gap-1.5 sm:px-3 sm:text-[13px]"
          >
            <ArrowUpDown size={14} strokeWidth={2} aria-hidden="true" />
            <span>{sortDirection === "asc" ? "A–Z" : "Z–A"}</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {isLoading ? (
        <CategoriesSkeleton />
      ) : storageError ? (
        <div
          role="alert"
          data-testid="categories-error-state"
          className="flex flex-col items-center gap-3 rounded-lg border border-error-border bg-surface px-5 py-10 text-center"
        >
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-error-soft text-error-text">
            <AlertCircle size={24} strokeWidth={1.9} aria-hidden="true" />
          </span>
          <div className="max-w-xs">
            <h2 className="text-[16px] font-semibold text-fg-primary">
              Unable to load categories
            </h2>
            <p className="mt-1 text-[13px] leading-[18px] text-fg-secondary">
              {storageError}
            </p>
          </div>
          <Button
            variant="outline"
            leadingIcon={<RefreshCw />}
            onClick={() => void refreshCategories()}
          >
            Retry
          </Button>
        </div>
      ) : categories.length === 0 ? (
        <div
          data-testid="categories-empty-state"
          className="flex flex-col items-center gap-3 rounded-lg border border-edge-subtle bg-surface px-5 py-12 text-center"
        >
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-brand-primary-soft text-brand-primary">
            <Tags size={24} strokeWidth={1.85} aria-hidden="true" />
          </span>
          <div className="max-w-xs">
            <h2 className="text-[16px] font-semibold text-fg-primary">
              No categories yet
            </h2>
            <p className="mt-1 text-[13px] leading-[18px] text-fg-secondary">
              Add your first category to organize spare parts in your inventory.
            </p>
          </div>
          <Button
            variant="primary"
            leadingIcon={<Plus />}
            onClick={openCreateModal}
          >
            Add Category
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <div
          data-testid="categories-no-results"
          className="flex flex-col items-center gap-3 rounded-lg border border-edge-subtle bg-surface px-5 py-12 text-center"
        >
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-bg-subtle text-fg-muted">
            <SearchX size={24} strokeWidth={1.85} aria-hidden="true" />
          </span>
          <div className="max-w-xs">
            <h2 className="text-[16px] font-semibold text-fg-primary">
              No categories found
            </h2>
            <p className="mt-1 text-[13px] leading-[18px] text-fg-secondary">
              {query.trim()
                ? `No categories match "${query.trim()}".`
                : `No ${statusFilter} categories available.`}
            </p>
          </div>
          {hasFilters && (
            <Button variant="outline" onClick={clearFilters}>
              Clear Filters
            </Button>
          )}
        </div>
      ) : (
        <>
          {/* Mobile Compact Cards (< md) */}
          <ul
            data-testid="categories-mobile-list"
            className="flex flex-col gap-2 md:hidden"
          >
            {rows.map(
              ({
                record,
                activeProducts,
                archivedProducts,
                subcategoryCount,
              }) => (
                <li
                  key={record.id}
                  data-testid={`category-card-${record.id}`}
                  className={[
                    "flex items-start gap-3 rounded-lg border border-edge-subtle bg-surface p-3 shadow-xs transition-colors duration-100",
                    record.archived && "bg-surface-subtle/80",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <button
                    type="button"
                    data-testid={`open-category-${record.id}`}
                    onClick={() => handleOpenDetails(record)}
                    className="ds-focus-ring flex min-w-0 flex-1 items-start gap-3 rounded-md text-left"
                  >
                    <span
                      className={[
                        "mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                        record.archived
                          ? "bg-bg-subtle text-fg-muted"
                          : "bg-brand-primary-soft text-brand-primary",
                      ].join(" ")}
                    >
                      <CategoryIcon iconKey={record.iconKey} size={20} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h2 className="min-w-0 break-words text-[15px] font-semibold leading-5 text-fg-primary">
                          {record.name}
                        </h2>
                        <CategoryStatusBadge archived={record.archived} />
                      </div>

                      {record.description && (
                        <p className="mt-0.5 line-clamp-2 text-[12px] leading-[17px] text-fg-secondary">
                          {record.description}
                        </p>
                      )}

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] leading-4 text-fg-muted">
                        <span className="ds-numeric whitespace-nowrap">
                          {activeProducts}{" "}
                          {activeProducts === 1 ? "product" : "products"}
                          {archivedProducts > 0
                            ? ` (+${archivedProducts} archived)`
                            : ""}
                        </span>
                        <span className="ds-numeric whitespace-nowrap">
                          {subcategoryCount}{" "}
                          {subcategoryCount === 1
                            ? "subcategory"
                            : "subcategories"}
                        </span>
                      </div>
                    </div>
                  </button>

                  <CategoryActionMenu
                    category={record}
                    productCount={activeProducts}
                    onOpenDetails={handleOpenDetails}
                    onEdit={openEditModal}
                    onViewProducts={handleViewProducts}
                    onArchiveRequest={(cat) => {
                      setArchiveError(null);
                      setArchiveTarget(cat);
                    }}
                    onRestore={(cat) => void handleRestore(cat)}
                  />
                </li>
              ),
            )}
          </ul>

          {/* Tablet & Desktop Clean Table (>= md) */}
          <div
            data-testid="categories-desktop-table"
            className="hidden overflow-x-auto rounded-lg border border-edge-subtle bg-surface shadow-xs md:block"
          >
            <table className="w-full table-fixed border-collapse text-left">
              <thead>
                <tr className="border-b border-edge-subtle bg-surface-subtle text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-secondary">
                  <th scope="col" className="px-4 py-3">
                    Category
                  </th>
                  <th
                    scope="col"
                    className="w-[88px] px-3 py-3 text-right lg:w-[116px] lg:px-4"
                  >
                    Products
                  </th>
                  <th
                    scope="col"
                    className="w-[124px] px-3 py-3 text-right lg:w-[140px] lg:px-4"
                  >
                    Subcategories
                  </th>
                  <th
                    scope="col"
                    className="w-[112px] px-3 py-3 lg:w-[128px] lg:px-4"
                  >
                    Status
                  </th>
                  <th
                    scope="col"
                    className="w-[56px] px-2 py-3 text-right lg:w-[68px] lg:px-3"
                  >
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge-subtle">
                {rows.map(
                  ({
                    record,
                    activeProducts,
                    archivedProducts,
                    subcategoryCount,
                  }) => (
                    <tr
                      key={record.id}
                      data-testid={`category-row-${record.id}`}
                      className={[
                        "transition-colors duration-100 hover:bg-surface-subtle/70",
                        record.archived && "bg-surface-subtle/40",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          data-testid={`open-category-${record.id}`}
                          onClick={() => handleOpenDetails(record)}
                          className="ds-focus-ring flex w-full min-w-0 items-center gap-3 rounded-md text-left"
                        >
                          <span
                            className={[
                              "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                              record.archived
                                ? "bg-bg-subtle text-fg-muted"
                                : "bg-brand-primary-soft text-brand-primary",
                            ].join(" ")}
                          >
                            <CategoryIcon iconKey={record.iconKey} size={18} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[14px] font-semibold leading-5 text-fg-primary">
                              {record.name}
                            </p>
                            {record.description && (
                              <p className="truncate text-[12px] leading-4 text-fg-muted">
                                {record.description}
                              </p>
                            )}
                          </div>
                        </button>
                      </td>
                      <td className="px-3 py-3 text-right lg:px-4">
                        <span className="ds-numeric text-[14px] font-medium text-fg-primary">
                          {activeProducts}
                        </span>
                        {archivedProducts > 0 && (
                          <span className="ds-numeric block text-[11px] leading-3.5 text-fg-muted">
                            +{archivedProducts} archived
                          </span>
                        )}
                      </td>
                      <td className="ds-numeric px-3 py-3 text-right text-[14px] font-medium text-fg-primary lg:px-4">
                        {subcategoryCount}
                      </td>
                      <td className="px-3 py-3 lg:px-4">
                        <CategoryStatusBadge archived={record.archived} />
                      </td>
                      <td className="px-2 py-2 text-right lg:px-3">
                        <CategoryActionMenu
                          category={record}
                          productCount={activeProducts}
                          onOpenDetails={handleOpenDetails}
                          onEdit={openEditModal}
                          onViewProducts={handleViewProducts}
                          onArchiveRequest={(cat) => {
                            setArchiveError(null);
                            setArchiveTarget(cat);
                          }}
                          onRestore={(cat) => void handleRestore(cat)}
                        />
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Add / Edit Category Modal (mobile sheet / desktop modal) */}
      <CategoryFormModal
        open={formModalState.open}
        mode={formModalState.mode}
        initialCategory={formModalState.category}
        existingCategories={categories}
        onClose={closeFormModal}
        onSave={handleSaveCategory}
      />

      {/* Archive Confirmation Dialog */}
      <ArchiveCategoryDialog
        category={archiveTarget}
        productCount={archiveTargetCounts.activeCount}
        archivedProductCount={archiveTargetCounts.archivedCount}
        subcategoryCount={archiveTargetCounts.subcategoryCount}
        busy={archiveBusy}
        error={archiveError}
        onCancel={() => {
          if (!archiveBusy) {
            setArchiveTarget(null);
            setArchiveError(null);
          }
        }}
        onConfirm={(cat) => void handleConfirmArchive(cat)}
      />

      {/* Success Toast */}
      <CategoryToast
        message={toastMessage}
        onDismiss={() => setToastMessage(null)}
      />
    </div>
  );
}
