import {
  AlertCircle,
  ArrowLeft,
  ArrowUpDown,
  Layers,
  Pencil,
  Plus,
  SearchX,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { hasInternalHistory } from "../app/routes";
import type { SubcategoryRecord } from "../data/apartsDb";
import { useCategoryCatalog } from "../data/CategoryCatalogContext";
import { useCustomFieldCatalog } from "../data/CustomFieldCatalogContext";
import { useProductCatalog } from "../data/ProductCatalogContext";
import { CategoryRepositoryError } from "../data/categoryRepository";
import { Button, SearchInput } from "../design-system/components";
import { ArchiveSubcategoryDialog } from "./ArchiveSubcategoryDialog";
import {
  CategoryFormModal,
  type CategoryFormSubmitValues,
} from "./CategoryFormModal";
import { CategoryIcon } from "./CategoryIcon";
import {
  countProductsForCategory,
  type CategorySortDirection,
  type CategoryStatusFilter,
} from "./categoryRules";
import { CategoryStatusBadge } from "./CategoryStatusBadge";
import { CategoryToast } from "./CategoryToast";
import { CustomFieldsTab } from "./CustomFieldsTab";
import { SubcategoryActionMenu } from "./SubcategoryActionMenu";
import {
  SubcategoryFormModal,
  type SubcategoryFormSubmitValues,
} from "./SubcategoryFormModal";
import {
  countProductsForSubcategory,
  filterAndSortSubcategories,
} from "./subcategoryRules";

interface SubcategoryRowData {
  record: SubcategoryRecord;
  activeProducts: number;
  archivedProducts: number;
  totalProducts: number;
}

/**
 * Category Details & Subcategory Management screen (`/categories/:categoryId`).
 */
export function CategoryDetailsPage() {
  const { categoryId = "" } = useParams<{ categoryId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    categories,
    categoryById,
    subcategories,
    isLoading,
    updateCategory,
    createSubcategory,
    updateSubcategory,
    archiveSubcategory,
    restoreSubcategory,
  } = useCategoryCatalog();
  const { customFields } = useCustomFieldCatalog();
  const { products, refreshCatalog } = useProductCatalog();

  const category = categoryById.get(categoryId);
  const activeTab: "subcategories" | "custom-fields" =
    searchParams.get("tab") === "custom-fields"
      ? "custom-fields"
      : "subcategories";
  const selectedSubcategoryFilter = searchParams.get("subcategory") || "all";

  const categoryFieldCount = useMemo(
    () =>
      category
        ? customFields.filter((f) => f.categoryId === category.id).length
        : 0,
    [category, customFields],
  );

  const handleTabChange = useCallback(
    (tab: "subcategories" | "custom-fields", subFilter?: string) => {
      const next = new URLSearchParams(searchParams);
      if (tab === "subcategories") {
        next.delete("tab");
        next.delete("subcategory");
      } else {
        next.set("tab", "custom-fields");
        if (subFilter && subFilter !== "all") {
          next.set("subcategory", subFilter);
        } else if (subFilter === "all") {
          next.delete("subcategory");
        }
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const handleManageCustomFields = useCallback(
    (subcategory: SubcategoryRecord) => {
      handleTabChange("custom-fields", subcategory.id);
    },
    [handleTabChange],
  );

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<CategoryStatusFilter>("all");
  const [sortDirection, setSortDirection] =
    useState<CategorySortDirection>("asc");

  const [editCategoryOpen, setEditCategoryOpen] = useState(false);
  const [subModalState, setSubModalState] = useState<{
    open: boolean;
    mode: "create" | "edit";
    subcategory: SubcategoryRecord | null;
  }>({ open: false, mode: "create", subcategory: null });

  const [archiveTarget, setArchiveTarget] = useState<SubcategoryRecord | null>(
    null,
  );
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (category) {
      document.title = `${category.name} | APARTS Marketing`;
    }
  }, [category]);

  const categoryProductCounts = useMemo(
    () =>
      category
        ? countProductsForCategory(category, products)
        : { activeCount: 0, archivedCount: 0, totalCount: 0 },
    [category, products],
  );

  const categorySubcategories = useMemo(
    () =>
      category
        ? subcategories.filter((sub) => sub.parentId === category.id)
        : [],
    [category, subcategories],
  );

  const statusCounts = useMemo(() => {
    let active = 0;
    let archived = 0;
    for (const sub of categorySubcategories) {
      if (sub.archived) archived += 1;
      else active += 1;
    }
    return { all: categorySubcategories.length, active, archived };
  }, [categorySubcategories]);

  const filteredSubcategories = useMemo(
    () =>
      category
        ? filterAndSortSubcategories(categorySubcategories, {
            query,
            status: statusFilter,
            sortDirection,
          })
        : [],
    [category, categorySubcategories, query, sortDirection, statusFilter],
  );

  const rows = useMemo<SubcategoryRowData[]>(
    () =>
      filteredSubcategories.map((record) => {
        const counts = countProductsForSubcategory(record, products);
        return {
          record,
          activeProducts: counts.activeCount,
          archivedProducts: counts.archivedCount,
          totalProducts: counts.totalCount,
        };
      }),
    [filteredSubcategories, products],
  );

  const editSubLinkedCount = useMemo(() => {
    if (!subModalState.subcategory) return 0;
    return countProductsForSubcategory(subModalState.subcategory, products)
      .totalCount;
  }, [products, subModalState.subcategory]);

  const archiveTargetCounts = useMemo(() => {
    if (!archiveTarget) {
      return { activeCount: 0, archivedCount: 0, totalCount: 0 };
    }
    return countProductsForSubcategory(archiveTarget, products);
  }, [archiveTarget, products]);

  const handleBack = () => {
    if (hasInternalHistory()) {
      navigate(-1);
      return;
    }
    navigate("/categories", { replace: true });
  };

  const handleSaveCategory = useCallback(
    async (values: CategoryFormSubmitValues) => {
      if (!category) return;
      const updated = await updateCategory({ id: category.id, ...values });
      await refreshCatalog();
      setEditCategoryOpen(false);
      setToastMessage(`Category "${updated.name}" updated.`);
    },
    [category, refreshCatalog, updateCategory],
  );

  const handleSaveSubcategory = useCallback(
    async (
      values: SubcategoryFormSubmitValues,
      options: { addAnother: boolean },
    ) => {
      if (subModalState.mode === "create") {
        const created = await createSubcategory(values);
        setToastMessage(`Subcategory "${created.name}" added.`);
        if (!options.addAnother) {
          setSubModalState((prev) => ({ ...prev, open: false }));
        }
        return;
      }

      if (!subModalState.subcategory) return;
      const updated = await updateSubcategory({
        id: subModalState.subcategory.id,
        ...values,
        linkedProductCount: editSubLinkedCount,
      });
      await refreshCatalog();
      setSubModalState((prev) => ({ ...prev, open: false }));
      setToastMessage(`Subcategory "${updated.name}" updated.`);
    },
    [
      createSubcategory,
      editSubLinkedCount,
      refreshCatalog,
      subModalState.mode,
      subModalState.subcategory,
      updateSubcategory,
    ],
  );

  const handleViewSubcategoryProducts = useCallback(
    (subcategory: SubcategoryRecord) => {
      navigate(
        `/inventory?category=${encodeURIComponent(subcategory.parentId)}&subcategory=${encodeURIComponent(subcategory.id)}`,
      );
    },
    [navigate],
  );

  const handleConfirmArchive = useCallback(
    async (subcategory: SubcategoryRecord) => {
      setArchiveBusy(true);
      setArchiveError(null);
      try {
        await archiveSubcategory(subcategory.id);
        setArchiveTarget(null);
        setToastMessage(`Subcategory "${subcategory.name}" archived.`);
      } catch (err) {
        setArchiveError(
          err instanceof CategoryRepositoryError
            ? err.userMessage
            : "Unable to archive subcategory. Please try again.",
        );
      } finally {
        setArchiveBusy(false);
      }
    },
    [archiveSubcategory],
  );

  const handleRestore = useCallback(
    async (subcategory: SubcategoryRecord) => {
      setActionError(null);
      try {
        await restoreSubcategory(subcategory.id);
        setToastMessage(`Subcategory "${subcategory.name}" restored.`);
      } catch (err) {
        setActionError(
          err instanceof CategoryRepositoryError
            ? err.userMessage
            : "Unable to restore subcategory. Please try again.",
        );
      }
    },
    [restoreSubcategory],
  );

  if (isLoading) {
    return (
      <div
        aria-busy="true"
        className="mx-auto flex w-full max-w-5xl flex-col gap-4 pb-6"
      >
        <div className="h-10 w-32 animate-pulse rounded bg-bg-subtle" />
        <div className="h-24 animate-pulse rounded-lg border border-edge-subtle bg-surface" />
        <div className="h-48 animate-pulse rounded-lg border border-edge-subtle bg-surface" />
      </div>
    );
  }

  if (!category) {
    return (
      <div
        data-testid="category-not-found"
        className="mx-auto flex w-full max-w-lg flex-col items-center gap-3 rounded-lg border border-edge-subtle bg-surface px-6 py-12 text-center"
      >
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-bg-subtle text-fg-muted">
          <AlertCircle size={24} strokeWidth={1.85} aria-hidden="true" />
        </span>
        <h1 className="text-[18px] font-bold text-fg-primary">
          Category not found
        </h1>
        <p className="text-[14px] leading-5 text-fg-secondary">
          The category you opened does not exist or could not be loaded.
        </p>
        <Button
          variant="primary"
          leadingIcon={<ArrowLeft />}
          onClick={handleBack}
        >
          Back to Categories
        </Button>
      </div>
    );
  }

  const hasFilters = query.trim().length > 0 || statusFilter !== "all";

  return (
    <div
      data-testid="category-details-page"
      className="mx-auto flex w-full max-w-5xl flex-col gap-4 pb-6"
    >
      {/* Top Back Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleBack}
          data-testid="category-details-back"
          className="ds-focus-ring -ml-2 inline-flex min-h-touch items-center gap-1.5 rounded-md px-2 text-[14px] font-semibold text-fg-secondary transition-colors duration-100 hover:bg-bg-subtle hover:text-fg-primary"
        >
          <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
          <span>Categories</span>
        </button>

        <Button
          variant="outline"
          leadingIcon={<Pencil />}
          onClick={() => setEditCategoryOpen(true)}
          data-testid="edit-category-btn"
        >
          Edit Category
        </Button>
      </div>

      {/* Category Summary Header Card */}
      <div className="flex flex-col gap-3 rounded-lg border border-edge-subtle bg-surface p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={[
              "inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl",
              category.archived
                ? "bg-bg-subtle text-fg-muted"
                : "bg-brand-primary-soft text-brand-primary",
            ].join(" ")}
          >
            <CategoryIcon iconKey={category.iconKey} size={24} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1
                data-testid="category-details-title"
                className="break-words text-[20px] font-bold leading-6 tracking-[-0.015em] text-fg-primary"
              >
                {category.name}
              </h1>
              <CategoryStatusBadge archived={category.archived} />
            </div>
            {category.description && (
              <p className="mt-1 text-[13px] leading-[18px] text-fg-secondary">
                {category.description}
              </p>
            )}
          </div>
        </div>

        <div className="grid shrink-0 grid-cols-2 gap-3 border-t border-edge-subtle pt-3 sm:flex sm:items-center sm:gap-5 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
          <div>
            <p className="text-[12px] leading-4 text-fg-muted">Products</p>
            <p
              data-testid="category-details-product-count"
              className="ds-numeric text-[18px] font-bold leading-6 text-fg-primary"
            >
              {categoryProductCounts.activeCount}
            </p>
          </div>
          <div>
            <p className="text-[12px] leading-4 text-fg-muted">Subcategories</p>
            <p
              data-testid="category-details-subcategory-count"
              className="ds-numeric text-[18px] font-bold leading-6 text-fg-primary"
            >
              {statusCounts.all}
            </p>
          </div>
        </div>
      </div>

      {/* Parent archived notice */}
      {category.archived && (
        <div
          role="status"
          data-testid="parent-category-archived-banner"
          className="flex items-start gap-2 rounded-lg border border-warning-border bg-warning-soft/70 px-3.5 py-2.5 text-[13px] leading-[18px] text-warning-text"
        >
          <AlertCircle
            size={16}
            strokeWidth={2}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />
          <span>
            This category is archived. Its subcategories are hidden from new
            product selection until the category is restored. Individual
            subcategory archive states remain preserved.
          </span>
        </div>
      )}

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

      {/* Section Tabs: Subcategories | Custom Fields */}
      <div
        role="tablist"
        aria-label="Category management sections"
        data-testid="category-details-tabs"
        className="flex border-b border-edge-subtle"
      >
        {(
          [
            {
              id: "subcategories",
              label: "Subcategories",
              count: statusCounts.all,
            },
            {
              id: "custom-fields",
              label: "Custom Fields",
              count: categoryFieldCount,
            },
          ] as const
        ).map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              data-testid={`category-tab-${tab.id}`}
              onClick={() => handleTabChange(tab.id)}
              className={[
                "ds-focus-ring inline-flex min-h-[46px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap border-b-2 px-3 text-[14px] font-semibold transition-colors sm:flex-none sm:px-5",
                selected
                  ? "border-brand-primary text-fg-brand"
                  : "border-transparent text-fg-secondary hover:text-fg-primary",
              ].join(" ")}
            >
              <span>{tab.label}</span>
              <span
                className={[
                  "ds-numeric rounded-full px-1.5 py-0.5 text-[11px] leading-none",
                  selected
                    ? "bg-brand-primary-soft text-fg-brand"
                    : "bg-bg-subtle text-fg-muted",
                ].join(" ")}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {activeTab === "custom-fields" ? (
        <CustomFieldsTab
          category={category}
          subcategories={subcategories}
          selectedSubcategoryFilter={selectedSubcategoryFilter}
          onChangeSubcategoryFilter={(next) =>
            handleTabChange("custom-fields", next)
          }
          onToast={(msg) => setToastMessage(msg)}
        />
      ) : (
        <>
          {/* Subcategories Section Heading + Add CTA */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <h2 className="text-[16px] font-semibold leading-6 text-fg-primary">
              Subcategories
            </h2>
            <Button
              variant="primary"
              leadingIcon={<Plus />}
              onClick={() =>
                setSubModalState({
                  open: true,
                  mode: "create",
                  subcategory: null,
                })
              }
              data-testid="add-subcategory-btn"
            >
              Add Subcategory
            </Button>
          </div>

          {/* Search, Filter & Sort Controls */}
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="w-full lg:max-w-sm">
              <SearchInput
                value={query}
                onChange={setQuery}
                placeholder="Search subcategories"
                data-testid="subcategories-search-input"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <div
                role="group"
                aria-label="Filter subcategories by status"
                className="flex flex-wrap items-center gap-1.5"
              >
                {(
                  [
                    { id: "all", label: "All", count: statusCounts.all },
                    {
                      id: "active",
                      label: "Active",
                      count: statusCounts.active,
                    },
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
                      data-testid={`subcategories-filter-${filter.id}`}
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
                data-testid="subcategories-sort-toggle"
                className="ds-focus-ring inline-flex min-h-touch shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-edge-default bg-surface px-2.5 text-[12px] font-semibold text-fg-secondary shadow-xs transition-colors duration-100 hover:bg-surface-subtle hover:text-fg-primary sm:gap-1.5 sm:px-3 sm:text-[13px]"
              >
                <ArrowUpDown size={14} strokeWidth={2} aria-hidden="true" />
                <span>{sortDirection === "asc" ? "A–Z" : "Z–A"}</span>
              </button>
            </div>
          </div>

          {/* Subcategory List / Empty States */}
          {categorySubcategories.length === 0 ? (
            <div
              data-testid="subcategories-empty-state"
              className="flex flex-col items-center gap-3 rounded-lg border border-edge-subtle bg-surface px-5 py-12 text-center"
            >
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-brand-primary-soft text-brand-primary">
                <Layers size={24} strokeWidth={1.85} aria-hidden="true" />
              </span>
              <div className="max-w-xs">
                <h3 className="text-[16px] font-semibold text-fg-primary">
                  No subcategories yet
                </h3>
                <p className="mt-1 text-[13px] leading-[18px] text-fg-secondary">
                  Add subcategories under {category.name} to organize parts
                  faster.
                </p>
              </div>
              <Button
                variant="primary"
                leadingIcon={<Plus />}
                onClick={() =>
                  setSubModalState({
                    open: true,
                    mode: "create",
                    subcategory: null,
                  })
                }
              >
                Add Subcategory
              </Button>
            </div>
          ) : rows.length === 0 ? (
            <div
              data-testid="subcategories-no-results"
              className="flex flex-col items-center gap-3 rounded-lg border border-edge-subtle bg-surface px-5 py-12 text-center"
            >
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-bg-subtle text-fg-muted">
                <SearchX size={24} strokeWidth={1.85} aria-hidden="true" />
              </span>
              <div className="max-w-xs">
                <h3 className="text-[16px] font-semibold text-fg-primary">
                  No subcategories found
                </h3>
                <p className="mt-1 text-[13px] leading-[18px] text-fg-secondary">
                  {query.trim()
                    ? `No subcategories match "${query.trim()}".`
                    : `No ${statusFilter} subcategories in ${category.name}.`}
                </p>
              </div>
              {hasFilters && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setQuery("");
                    setStatusFilter("all");
                  }}
                >
                  Clear Filters
                </Button>
              )}
            </div>
          ) : (
            <>
              {/* Mobile Compact Cards (< md) */}
              <ul
                data-testid="subcategories-mobile-list"
                className="flex flex-col gap-2 md:hidden"
              >
                {rows.map(({ record, activeProducts, archivedProducts }) => (
                  <li
                    key={record.id}
                    data-testid={`subcategory-card-${record.id}`}
                    className={[
                      "flex items-start gap-3 rounded-lg border border-edge-subtle bg-surface p-3 shadow-xs",
                      record.archived && "bg-surface-subtle/80",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    <span
                      className={[
                        "mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                        record.archived
                          ? "bg-bg-subtle text-fg-muted"
                          : "bg-brand-primary-soft text-brand-primary",
                      ].join(" ")}
                    >
                      <CategoryIcon iconKey={record.iconKey} size={19} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h3 className="min-w-0 break-words text-[15px] font-semibold leading-5 text-fg-primary">
                          {record.name}
                        </h3>
                        <CategoryStatusBadge archived={record.archived} />
                      </div>
                      {record.description && (
                        <p className="mt-0.5 line-clamp-2 text-[12px] leading-[17px] text-fg-secondary">
                          {record.description}
                        </p>
                      )}
                      <p className="ds-numeric mt-1.5 text-[12px] leading-4 text-fg-muted">
                        {activeProducts}{" "}
                        {activeProducts === 1 ? "product" : "products"}
                        {archivedProducts > 0
                          ? ` (+${archivedProducts} archived)`
                          : ""}
                      </p>
                    </div>

                    <SubcategoryActionMenu
                      subcategory={record}
                      productCount={activeProducts}
                      onEdit={(sub) =>
                        setSubModalState({
                          open: true,
                          mode: "edit",
                          subcategory: sub,
                        })
                      }
                      onViewProducts={handleViewSubcategoryProducts}
                      onManageCustomFields={handleManageCustomFields}
                      onArchiveRequest={(sub) => {
                        setArchiveError(null);
                        setArchiveTarget(sub);
                      }}
                      onRestore={(sub) => void handleRestore(sub)}
                    />
                  </li>
                ))}
              </ul>

              {/* Tablet & Desktop Table (>= md) */}
              <div
                data-testid="subcategories-desktop-table"
                className="hidden overflow-x-auto rounded-lg border border-edge-subtle bg-surface shadow-xs md:block"
              >
                <table className="w-full table-fixed border-collapse text-left">
                  <thead>
                    <tr className="border-b border-edge-subtle bg-surface-subtle text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-secondary">
                      <th scope="col" className="px-4 py-3">
                        Subcategory
                      </th>
                      <th
                        scope="col"
                        className="w-[100px] px-3 py-3 text-right lg:w-[120px] lg:px-4"
                      >
                        Products
                      </th>
                      <th
                        scope="col"
                        className="w-[116px] px-3 py-3 lg:w-[128px] lg:px-4"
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
                      ({ record, activeProducts, archivedProducts }) => (
                        <tr
                          key={record.id}
                          data-testid={`subcategory-row-${record.id}`}
                          className={[
                            "transition-colors duration-100 hover:bg-surface-subtle/70",
                            record.archived && "bg-surface-subtle/40",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        >
                          <td className="px-4 py-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <span
                                className={[
                                  "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                                  record.archived
                                    ? "bg-bg-subtle text-fg-muted"
                                    : "bg-brand-primary-soft text-brand-primary",
                                ].join(" ")}
                              >
                                <CategoryIcon
                                  iconKey={record.iconKey}
                                  size={18}
                                />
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
                            </div>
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
                          <td className="px-3 py-3 lg:px-4">
                            <CategoryStatusBadge archived={record.archived} />
                          </td>
                          <td className="px-2 py-2 text-right lg:px-3">
                            <SubcategoryActionMenu
                              subcategory={record}
                              productCount={activeProducts}
                              onEdit={(sub) =>
                                setSubModalState({
                                  open: true,
                                  mode: "edit",
                                  subcategory: sub,
                                })
                              }
                              onViewProducts={handleViewSubcategoryProducts}
                              onManageCustomFields={handleManageCustomFields}
                              onArchiveRequest={(sub) => {
                                setArchiveError(null);
                                setArchiveTarget(sub);
                              }}
                              onRestore={(sub) => void handleRestore(sub)}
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
        </>
      )}

      {/* Edit Parent Category Modal */}
      <CategoryFormModal
        open={editCategoryOpen}
        mode="edit"
        initialCategory={category}
        existingCategories={categories}
        onClose={() => setEditCategoryOpen(false)}
        onSave={handleSaveCategory}
      />

      {/* Add / Edit Subcategory Modal */}
      <SubcategoryFormModal
        open={subModalState.open}
        mode={subModalState.mode}
        categories={categories}
        existingSubcategories={subcategories}
        defaultParentId={category.id}
        initialSubcategory={subModalState.subcategory}
        linkedProductCount={editSubLinkedCount}
        onClose={() => setSubModalState((prev) => ({ ...prev, open: false }))}
        onSave={handleSaveSubcategory}
      />

      {/* Archive Subcategory Confirmation Dialog */}
      <ArchiveSubcategoryDialog
        subcategory={archiveTarget}
        parentCategoryName={category.name}
        productCount={archiveTargetCounts.activeCount}
        archivedProductCount={archiveTargetCounts.archivedCount}
        busy={archiveBusy}
        error={archiveError}
        onCancel={() => {
          if (!archiveBusy) {
            setArchiveTarget(null);
            setArchiveError(null);
          }
        }}
        onConfirm={(sub) => void handleConfirmArchive(sub)}
      />

      {/* Toast Feedback */}
      <CategoryToast
        message={toastMessage}
        onDismiss={() => setToastMessage(null)}
      />
    </div>
  );
}
