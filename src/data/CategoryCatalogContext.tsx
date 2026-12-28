import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_SEED_CATEGORIES,
  filterAndSortCategories,
  normalizeCategoryNameKey,
} from "../categories/categoryRules";
import {
  buildCategoryCatalogWithSubcategories,
  DEFAULT_SEED_SUBCATEGORIES,
  filterAndSortSubcategories,
  normalizeSubcategoryNameKey,
} from "../categories/subcategoryRules";
import {
  defaultCategoryCatalog,
  type CategoryCatalog,
} from "../products/categoryData";
import {
  getApartsDb,
  type ApartsDatabase,
  type CategoryRecord,
  type SubcategoryRecord,
} from "./apartsDb";
import {
  createCategoryAtomic,
  seedCategoriesIfNeeded,
  setCategoryArchivedAtomic,
  updateCategoryAtomic,
  type CreateCategoryInput,
  type UpdateCategoryInput,
} from "./categoryRepository";
import {
  createSubcategoryAtomic,
  seedSubcategoriesIfNeeded,
  setSubcategoryArchivedAtomic,
  updateSubcategoryAtomic,
  type CreateSubcategoryInput,
  type UpdateSubcategoryInput,
} from "./subcategoryRepository";

const CATEGORY_SYNC_CHANNEL = "aparts-categories-sync";

function buildFallbackCategories(): CategoryRecord[] {
  const now = new Date(0).toISOString();
  return DEFAULT_SEED_CATEGORIES.map((item) => ({
    id: item.id,
    name: item.name,
    nameKey: normalizeCategoryNameKey(item.name),
    iconKey: item.iconKey,
    description: item.description,
    archived: false,
    isDefault: true,
    version: 1,
    createdAt: now,
    updatedAt: now,
  }));
}

function buildFallbackSubcategories(): SubcategoryRecord[] {
  const now = new Date(0).toISOString();
  return DEFAULT_SEED_SUBCATEGORIES.map((item) => ({
    id: item.id,
    parentId: item.parentId,
    name: item.name,
    nameKey: normalizeSubcategoryNameKey(item.name),
    iconKey: item.iconKey,
    description: item.description,
    archived: false,
    isDefault: true,
    version: 1,
    createdAt: now,
    updatedAt: now,
  }));
}

const FALLBACK_CATEGORY_RECORDS: readonly CategoryRecord[] =
  buildFallbackCategories();
const FALLBACK_SUBCATEGORY_RECORDS: readonly SubcategoryRecord[] =
  buildFallbackSubcategories();

export interface CategoryCatalogContextValue {
  /** All persisted categories (active + archived), sorted alphabetically. */
  categories: CategoryRecord[];
  /** Active (non-archived) categories sorted alphabetically. */
  activeCategories: CategoryRecord[];
  /** Active category names prefixed with "All" for Inventory quick chips & filters. */
  inventoryCategoryNames: string[];
  /** Lookup map from stable category ID -> live CategoryRecord. */
  categoryById: ReadonlyMap<string, CategoryRecord>;
  /** Lookup map from stable category ID -> live category name. */
  categoryNameById: ReadonlyMap<string, string>;
  /** All persisted subcategories (active + archived), sorted alphabetically. */
  subcategories: SubcategoryRecord[];
  /** Lookup map from parent category ID -> child SubcategoryRecords. */
  subcategoriesByParentId: ReadonlyMap<string, SubcategoryRecord[]>;
  /** Lookup map from stable subcategory ID -> live SubcategoryRecord. */
  subcategoryById: ReadonlyMap<string, SubcategoryRecord>;
  /** Lookup map from stable subcategory ID -> live subcategory name. */
  subcategoryNameById: ReadonlyMap<string, string>;
  /** Live CategoryCatalog (categories + subcategories with parent-archive inheritance). */
  categoryCatalog: CategoryCatalog;
  /** True only during initial IndexedDB read/seed. */
  isLoading: boolean;
  /** Non-fatal error message when IndexedDB read fails. */
  storageError: string | null;
  refreshCategories: () => Promise<void>;
  createCategory: (input: CreateCategoryInput) => Promise<CategoryRecord>;
  updateCategory: (input: UpdateCategoryInput) => Promise<CategoryRecord>;
  archiveCategory: (id: string) => Promise<CategoryRecord>;
  restoreCategory: (id: string) => Promise<CategoryRecord>;
  createSubcategory: (
    input: CreateSubcategoryInput,
  ) => Promise<SubcategoryRecord>;
  updateSubcategory: (
    input: UpdateSubcategoryInput,
  ) => Promise<SubcategoryRecord>;
  archiveSubcategory: (id: string) => Promise<SubcategoryRecord>;
  restoreSubcategory: (id: string) => Promise<SubcategoryRecord>;
}

const defaultFallbackNameMap = new Map(
  FALLBACK_CATEGORY_RECORDS.map((c) => [c.id, c.name]),
);
const defaultFallbackRecordMap = new Map(
  FALLBACK_CATEGORY_RECORDS.map((c) => [c.id, c]),
);
const defaultFallbackSubMap = new Map(
  FALLBACK_SUBCATEGORY_RECORDS.map((s) => [s.id, s]),
);
const defaultFallbackSubNameMap = new Map(
  FALLBACK_SUBCATEGORY_RECORDS.map((s) => [s.id, s.name]),
);
const defaultFallbackSubsByParent = new Map<string, SubcategoryRecord[]>();
for (const sub of FALLBACK_SUBCATEGORY_RECORDS) {
  const arr = defaultFallbackSubsByParent.get(sub.parentId) ?? [];
  arr.push(sub);
  defaultFallbackSubsByParent.set(sub.parentId, arr);
}

const defaultContextValue: CategoryCatalogContextValue = {
  categories: [...FALLBACK_CATEGORY_RECORDS],
  activeCategories: [...FALLBACK_CATEGORY_RECORDS],
  inventoryCategoryNames: [
    "All",
    ...FALLBACK_CATEGORY_RECORDS.map((c) => c.name),
  ],
  categoryById: defaultFallbackRecordMap,
  categoryNameById: defaultFallbackNameMap,
  subcategories: [...FALLBACK_SUBCATEGORY_RECORDS],
  subcategoriesByParentId: defaultFallbackSubsByParent,
  subcategoryById: defaultFallbackSubMap,
  subcategoryNameById: defaultFallbackSubNameMap,
  categoryCatalog: defaultCategoryCatalog,
  isLoading: false,
  storageError: null,
  refreshCategories: async () => {},
  createCategory: async () => {
    throw new Error("CategoryCatalogProvider is not mounted.");
  },
  updateCategory: async () => {
    throw new Error("CategoryCatalogProvider is not mounted.");
  },
  archiveCategory: async () => {
    throw new Error("CategoryCatalogProvider is not mounted.");
  },
  restoreCategory: async () => {
    throw new Error("CategoryCatalogProvider is not mounted.");
  },
  createSubcategory: async () => {
    throw new Error("CategoryCatalogProvider is not mounted.");
  },
  updateSubcategory: async () => {
    throw new Error("CategoryCatalogProvider is not mounted.");
  },
  archiveSubcategory: async () => {
    throw new Error("CategoryCatalogProvider is not mounted.");
  },
  restoreSubcategory: async () => {
    throw new Error("CategoryCatalogProvider is not mounted.");
  },
};

const CategoryCatalogContext =
  createContext<CategoryCatalogContextValue>(defaultContextValue);

export interface CategoryCatalogProviderProps {
  db?: ApartsDatabase;
  children: ReactNode;
}

/**
 * Single live source of truth for categories & subcategories persisted in
 * IndexedDB (`aparts-prototype` v4). Broadcasts updates across tabs so
 * Category Management, Category Details, Inventory, and Add Product stay synced.
 */
export function CategoryCatalogProvider({
  db: providedDb,
  children,
}: CategoryCatalogProviderProps) {
  const db = useMemo(() => providedDb ?? getApartsDb(), [providedDb]);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const [rawCategories, setRawCategories] = useState<CategoryRecord[]>(() =>
    typeof indexedDB === "undefined" ? [...FALLBACK_CATEGORY_RECORDS] : [],
  );
  const [rawSubcategories, setRawSubcategories] = useState<SubcategoryRecord[]>(
    () =>
      typeof indexedDB === "undefined" ? [...FALLBACK_SUBCATEGORY_RECORDS] : [],
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => typeof indexedDB !== "undefined",
  );
  const [storageError, setStorageError] = useState<string | null>(null);

  const broadcastUpdate = useCallback(() => {
    try {
      channelRef.current?.postMessage({
        type: "categories-updated",
        ts: Date.now(),
      });
    } catch {
      // BroadcastChannel unavailable in restricted environments.
    }
  }, []);

  const refreshCategories = useCallback(async () => {
    if (typeof indexedDB === "undefined") {
      setIsLoading(false);
      return;
    }
    try {
      const catRecords = await seedCategoriesIfNeeded(db);
      const subRecords = await seedSubcategoriesIfNeeded(db);
      setRawCategories(
        filterAndSortCategories(catRecords, {
          status: "all",
          sortDirection: "asc",
        }),
      );
      setRawSubcategories(
        filterAndSortSubcategories(subRecords, {
          status: "all",
          sortDirection: "asc",
        }),
      );
      setStorageError(null);
    } catch {
      setStorageError("Unable to load categories from this device.");
    } finally {
      setIsLoading(false);
    }
  }, [db]);

  useEffect(() => {
    void refreshCategories();

    if (typeof BroadcastChannel !== "undefined") {
      try {
        const ch = new BroadcastChannel(CATEGORY_SYNC_CHANNEL);
        channelRef.current = ch;
        ch.onmessage = () => {
          void refreshCategories();
        };
      } catch {
        channelRef.current = null;
      }
    }

    return () => {
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, [refreshCategories]);

  const categories = useMemo(
    () =>
      filterAndSortCategories(rawCategories, {
        status: "all",
        sortDirection: "asc",
      }),
    [rawCategories],
  );

  const subcategories = useMemo(
    () =>
      filterAndSortSubcategories(rawSubcategories, {
        status: "all",
        sortDirection: "asc",
      }),
    [rawSubcategories],
  );

  const activeCategories = useMemo(
    () => categories.filter((c) => !c.archived),
    [categories],
  );

  const inventoryCategoryNames = useMemo(
    () => ["All", ...activeCategories.map((c) => c.name)],
    [activeCategories],
  );

  const categoryById = useMemo<ReadonlyMap<string, CategoryRecord>>(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const categoryNameById = useMemo<ReadonlyMap<string, string>>(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );

  const subcategoryById = useMemo<ReadonlyMap<string, SubcategoryRecord>>(
    () => new Map(subcategories.map((s) => [s.id, s])),
    [subcategories],
  );

  const subcategoryNameById = useMemo<ReadonlyMap<string, string>>(
    () => new Map(subcategories.map((s) => [s.id, s.name])),
    [subcategories],
  );

  const subcategoriesByParentId = useMemo<
    ReadonlyMap<string, SubcategoryRecord[]>
  >(() => {
    const map = new Map<string, SubcategoryRecord[]>();
    for (const sub of subcategories) {
      const list = map.get(sub.parentId);
      if (list) list.push(sub);
      else map.set(sub.parentId, [sub]);
    }
    return map;
  }, [subcategories]);

  const categoryCatalog = useMemo<CategoryCatalog>(() => {
    if (categories.length === 0 && isLoading) {
      return defaultCategoryCatalog;
    }
    return buildCategoryCatalogWithSubcategories(categories, subcategories);
  }, [categories, isLoading, subcategories]);

  const createCategory = useCallback(
    async (input: CreateCategoryInput): Promise<CategoryRecord> => {
      const created = await createCategoryAtomic(db, input);
      setRawCategories((prev) =>
        filterAndSortCategories([...prev, created], {
          status: "all",
          sortDirection: "asc",
        }),
      );
      setStorageError(null);
      broadcastUpdate();
      return created;
    },
    [broadcastUpdate, db],
  );

  const updateCategory = useCallback(
    async (input: UpdateCategoryInput): Promise<CategoryRecord> => {
      const updated = await updateCategoryAtomic(db, input);
      setRawCategories((prev) =>
        filterAndSortCategories(
          prev.map((item) => (item.id === updated.id ? updated : item)),
          { status: "all", sortDirection: "asc" },
        ),
      );
      setStorageError(null);
      broadcastUpdate();
      return updated;
    },
    [broadcastUpdate, db],
  );

  const archiveCategory = useCallback(
    async (id: string): Promise<CategoryRecord> => {
      const updated = await setCategoryArchivedAtomic(db, id, true);
      setRawCategories((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setStorageError(null);
      broadcastUpdate();
      return updated;
    },
    [broadcastUpdate, db],
  );

  const restoreCategory = useCallback(
    async (id: string): Promise<CategoryRecord> => {
      const updated = await setCategoryArchivedAtomic(db, id, false);
      setRawCategories((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setStorageError(null);
      broadcastUpdate();
      return updated;
    },
    [broadcastUpdate, db],
  );

  const createSubcategory = useCallback(
    async (input: CreateSubcategoryInput): Promise<SubcategoryRecord> => {
      const created = await createSubcategoryAtomic(db, input);
      setRawSubcategories((prev) =>
        filterAndSortSubcategories([...prev, created], {
          status: "all",
          sortDirection: "asc",
        }),
      );
      setStorageError(null);
      broadcastUpdate();
      return created;
    },
    [broadcastUpdate, db],
  );

  const updateSubcategory = useCallback(
    async (input: UpdateSubcategoryInput): Promise<SubcategoryRecord> => {
      const updated = await updateSubcategoryAtomic(db, input);
      setRawSubcategories((prev) =>
        filterAndSortSubcategories(
          prev.map((item) => (item.id === updated.id ? updated : item)),
          { status: "all", sortDirection: "asc" },
        ),
      );
      setStorageError(null);
      broadcastUpdate();
      return updated;
    },
    [broadcastUpdate, db],
  );

  const archiveSubcategory = useCallback(
    async (id: string): Promise<SubcategoryRecord> => {
      const updated = await setSubcategoryArchivedAtomic(db, id, true);
      setRawSubcategories((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setStorageError(null);
      broadcastUpdate();
      return updated;
    },
    [broadcastUpdate, db],
  );

  const restoreSubcategory = useCallback(
    async (id: string): Promise<SubcategoryRecord> => {
      const updated = await setSubcategoryArchivedAtomic(db, id, false);
      setRawSubcategories((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setStorageError(null);
      broadcastUpdate();
      return updated;
    },
    [broadcastUpdate, db],
  );

  const value = useMemo<CategoryCatalogContextValue>(
    () => ({
      categories,
      activeCategories,
      inventoryCategoryNames,
      categoryById,
      categoryNameById,
      subcategories,
      subcategoriesByParentId,
      subcategoryById,
      subcategoryNameById,
      categoryCatalog,
      isLoading,
      storageError,
      refreshCategories,
      createCategory,
      updateCategory,
      archiveCategory,
      restoreCategory,
      createSubcategory,
      updateSubcategory,
      archiveSubcategory,
      restoreSubcategory,
    }),
    [
      activeCategories,
      archiveCategory,
      archiveSubcategory,
      categories,
      categoryById,
      categoryCatalog,
      categoryNameById,
      createCategory,
      createSubcategory,
      inventoryCategoryNames,
      isLoading,
      refreshCategories,
      restoreCategory,
      restoreSubcategory,
      storageError,
      subcategories,
      subcategoriesByParentId,
      subcategoryById,
      subcategoryNameById,
      updateCategory,
      updateSubcategory,
    ],
  );

  return (
    <CategoryCatalogContext.Provider value={value}>
      {children}
    </CategoryCatalogContext.Provider>
  );
}

export function useCategoryCatalog(): CategoryCatalogContextValue {
  return useContext(CategoryCatalogContext);
}
