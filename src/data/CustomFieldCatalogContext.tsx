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
  buildSeedCustomFieldRecords,
  getEffectiveCustomFields,
  projectCustomFieldsToAttributeDefinitions,
  type EffectiveCustomFieldEntry,
} from "../categories/customFieldRules";
import type { AttributeFieldDefinition } from "../products/CategoryAttributeConfig";
import {
  getApartsDb,
  type ApartsDatabase,
  type CustomFieldRecord,
} from "./apartsDb";
import { useCategoryCatalog } from "./CategoryCatalogContext";
import {
  createCustomFieldAtomic,
  duplicateCustomFieldAtomic,
  reorderCustomFieldsAtomic,
  seedCustomFieldsIfNeeded,
  setCustomFieldArchivedAtomic,
  updateCustomFieldAtomic,
  type CreateCustomFieldInput,
  type UpdateCustomFieldInput,
} from "./customFieldRepository";

const CUSTOM_FIELDS_SYNC_CHANNEL = "aparts-custom-fields-sync";

const FALLBACK_CUSTOM_FIELDS: readonly CustomFieldRecord[] =
  buildSeedCustomFieldRecords();

function sortFieldRecords(
  records: readonly CustomFieldRecord[],
): CustomFieldRecord[] {
  return [...records].sort(
    (a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name),
  );
}

export interface CustomFieldCatalogContextValue {
  /** All persisted custom fields (active + archived), sorted by displayOrder. */
  customFields: CustomFieldRecord[];
  isLoading: boolean;
  storageError: string | null;
  refreshCustomFields: () => Promise<void>;
  createCustomField: (
    input: CreateCustomFieldInput,
  ) => Promise<CustomFieldRecord>;
  updateCustomField: (
    input: UpdateCustomFieldInput,
  ) => Promise<CustomFieldRecord>;
  duplicateCustomField: (id: string) => Promise<CustomFieldRecord>;
  reorderCustomFields: (orderedIds: readonly string[]) => Promise<void>;
  archiveCustomField: (id: string) => Promise<CustomFieldRecord>;
  restoreCustomField: (id: string) => Promise<CustomFieldRecord>;
  getEffectiveFields: (
    categoryId: string | null,
    subcategoryId: string | null,
    options?: { includeArchived?: boolean },
  ) => EffectiveCustomFieldEntry[];
  getAttributeDefinitions: (
    categoryId: string | null,
    subcategoryId: string | null,
  ) => AttributeFieldDefinition[];
}

const defaultContextValue: CustomFieldCatalogContextValue = {
  customFields: [...FALLBACK_CUSTOM_FIELDS],
  isLoading: false,
  storageError: null,
  refreshCustomFields: async () => {},
  createCustomField: async () => {
    throw new Error("CustomFieldCatalogProvider is not mounted.");
  },
  updateCustomField: async () => {
    throw new Error("CustomFieldCatalogProvider is not mounted.");
  },
  duplicateCustomField: async () => {
    throw new Error("CustomFieldCatalogProvider is not mounted.");
  },
  reorderCustomFields: async () => {
    throw new Error("CustomFieldCatalogProvider is not mounted.");
  },
  archiveCustomField: async () => {
    throw new Error("CustomFieldCatalogProvider is not mounted.");
  },
  restoreCustomField: async () => {
    throw new Error("CustomFieldCatalogProvider is not mounted.");
  },
  getEffectiveFields: (categoryId, subcategoryId, options) =>
    getEffectiveCustomFields(
      categoryId,
      subcategoryId,
      FALLBACK_CUSTOM_FIELDS,
      options,
    ),
  getAttributeDefinitions: (categoryId, subcategoryId) =>
    projectCustomFieldsToAttributeDefinitions(
      FALLBACK_CUSTOM_FIELDS,
      categoryId,
      subcategoryId,
    ),
};

const CustomFieldCatalogContext =
  createContext<CustomFieldCatalogContextValue>(defaultContextValue);

export interface CustomFieldCatalogProviderProps {
  db?: ApartsDatabase;
  children: ReactNode;
}

/**
 * Single live source of truth for Custom Fields & Dynamic Specifications
 * persisted in IndexedDB (`aparts-prototype` v5).
 * Syncs across tabs via BroadcastChannel without reopening Dexie on updates.
 */
export function CustomFieldCatalogProvider({
  db: providedDb,
  children,
}: CustomFieldCatalogProviderProps) {
  const db = useMemo(() => providedDb ?? getApartsDb(), [providedDb]);
  const { isLoading: categoriesLoading } = useCategoryCatalog();
  const channelRef = useRef<BroadcastChannel | null>(null);

  const [rawFields, setRawFields] = useState<CustomFieldRecord[]>(() =>
    typeof indexedDB === "undefined" ? [...FALLBACK_CUSTOM_FIELDS] : [],
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => typeof indexedDB !== "undefined",
  );
  const [storageError, setStorageError] = useState<string | null>(null);

  const broadcastUpdate = useCallback(() => {
    try {
      channelRef.current?.postMessage({
        type: "custom-fields-updated",
        ts: Date.now(),
      });
    } catch {
      // BroadcastChannel unavailable.
    }
  }, []);

  const refreshCustomFields = useCallback(async () => {
    if (typeof indexedDB === "undefined") {
      setIsLoading(false);
      return;
    }
    try {
      const records = await seedCustomFieldsIfNeeded(db);
      setRawFields(sortFieldRecords(records));
      setStorageError(null);
    } catch {
      setStorageError("Unable to load custom fields from this device.");
    } finally {
      setIsLoading(false);
    }
  }, [db]);

  useEffect(() => {
    // Wait until categories & subcategories finish seeding so FK checks pass.
    if (categoriesLoading) return;
    void refreshCustomFields();
  }, [categoriesLoading, refreshCustomFields]);

  useEffect(() => {
    if (typeof BroadcastChannel !== "undefined") {
      try {
        const ch = new BroadcastChannel(CUSTOM_FIELDS_SYNC_CHANNEL);
        channelRef.current = ch;
        ch.onmessage = () => {
          void refreshCustomFields();
        };
      } catch {
        channelRef.current = null;
      }
    }
    return () => {
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, [refreshCustomFields]);

  const customFields = useMemo(() => sortFieldRecords(rawFields), [rawFields]);

  const createCustomField = useCallback(
    async (input: CreateCustomFieldInput) => {
      const created = await createCustomFieldAtomic(db, input);
      setRawFields((prev) => sortFieldRecords([...prev, created]));
      setStorageError(null);
      broadcastUpdate();
      return created;
    },
    [broadcastUpdate, db],
  );

  const updateCustomField = useCallback(
    async (input: UpdateCustomFieldInput) => {
      const updated = await updateCustomFieldAtomic(db, input);
      setRawFields((prev) =>
        sortFieldRecords(
          prev.map((item) => (item.id === updated.id ? updated : item)),
        ),
      );
      setStorageError(null);
      broadcastUpdate();
      return updated;
    },
    [broadcastUpdate, db],
  );

  const duplicateCustomField = useCallback(
    async (id: string) => {
      const copy = await duplicateCustomFieldAtomic(db, id);
      setRawFields((prev) => sortFieldRecords([...prev, copy]));
      setStorageError(null);
      broadcastUpdate();
      return copy;
    },
    [broadcastUpdate, db],
  );

  const reorderCustomFields = useCallback(
    async (orderedIds: readonly string[]) => {
      // Optimistically update local order while committing to Dexie.
      const orderMap = new Map<string, number>();
      orderedIds.forEach((id, idx) => orderMap.set(id, (idx + 1) * 10));
      setRawFields((prev) =>
        sortFieldRecords(
          prev.map((item) =>
            orderMap.has(item.id)
              ? { ...item, displayOrder: orderMap.get(item.id)! }
              : item,
          ),
        ),
      );
      await reorderCustomFieldsAtomic(db, orderedIds);
      broadcastUpdate();
    },
    [broadcastUpdate, db],
  );

  const archiveCustomField = useCallback(
    async (id: string) => {
      const updated = await setCustomFieldArchivedAtomic(db, id, true);
      setRawFields((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      broadcastUpdate();
      return updated;
    },
    [broadcastUpdate, db],
  );

  const restoreCustomField = useCallback(
    async (id: string) => {
      const updated = await setCustomFieldArchivedAtomic(db, id, false);
      setRawFields((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      broadcastUpdate();
      return updated;
    },
    [broadcastUpdate, db],
  );

  const getEffectiveFields = useCallback(
    (
      categoryId: string | null,
      subcategoryId: string | null,
      options?: { includeArchived?: boolean },
    ) =>
      getEffectiveCustomFields(
        categoryId,
        subcategoryId,
        customFields,
        options,
      ),
    [customFields],
  );

  const getAttributeDefinitions = useCallback(
    (categoryId: string | null, subcategoryId: string | null) =>
      projectCustomFieldsToAttributeDefinitions(
        customFields,
        categoryId,
        subcategoryId,
      ),
    [customFields],
  );

  const value = useMemo<CustomFieldCatalogContextValue>(
    () => ({
      customFields,
      isLoading,
      storageError,
      refreshCustomFields,
      createCustomField,
      updateCustomField,
      duplicateCustomField,
      reorderCustomFields,
      archiveCustomField,
      restoreCustomField,
      getEffectiveFields,
      getAttributeDefinitions,
    }),
    [
      archiveCustomField,
      createCustomField,
      customFields,
      duplicateCustomField,
      getAttributeDefinitions,
      getEffectiveFields,
      isLoading,
      refreshCustomFields,
      reorderCustomFields,
      restoreCustomField,
      storageError,
      updateCustomField,
    ],
  );

  return (
    <CustomFieldCatalogContext.Provider value={value}>
      {children}
    </CustomFieldCatalogContext.Provider>
  );
}

export function useCustomFieldCatalog(): CustomFieldCatalogContextValue {
  return useContext(CustomFieldCatalogContext);
}
