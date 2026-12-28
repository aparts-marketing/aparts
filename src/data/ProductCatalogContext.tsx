import { projectStock, receiptProducts } from "../integration/records";
import { demoCatalog, demoCatalogChange } from "../product-details/catalogDemo";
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
  sampleInventoryProducts,
  type InventoryProduct,
} from "../inventory/inventoryData";
import { resolveProductCategoryId } from "../categories/categoryRules";
import { resolveProductSubcategoryId } from "../categories/subcategoryRules";
import { buildSearchableCustomAttributes } from "../categories/customFieldRules";
import { getApartsDb, type ApartsDatabase } from "./apartsDb";
import { useCategoryCatalog } from "./CategoryCatalogContext";
import { useCustomFieldCatalog } from "./CustomFieldCatalogContext";
import {
  projectCatalogProductToInventory,
  recordOpeningStockAtomic,
  saveNewProductAtomic,
  type ManagedPhotoUrlEntry,
  type RecordOpeningStockInput,
  type RecordOpeningStockResult,
  type SaveNewProductInput,
  type SaveNewProductResult,
} from "./productRepository";

const SYNC_CHANNEL_NAME = "aparts-catalog-sync";

export interface ProductCatalogContextValue {
  /** Unified live product catalog (IndexedDB persisted + sample preview items). */
  products: InventoryProduct[];
  /** True only during initial IndexedDB read on startup. */
  isLoading: boolean;
  /** Non-fatal read error message if IndexedDB cannot be opened. */
  storageError: string | null;
  refreshCatalog: () => Promise<void>;
  saveNewProduct: (input: SaveNewProductInput) => Promise<SaveNewProductResult>;
  recordOpeningStock: (
    input: RecordOpeningStockInput,
  ) => Promise<RecordOpeningStockResult>;
  findProductBySku: (sku: string) => InventoryProduct | undefined;
}

const defaultContextValue: ProductCatalogContextValue = {
  products: [...sampleInventoryProducts],
  isLoading: false,
  storageError: null,
  refreshCatalog: async () => {},
  saveNewProduct: async () => {
    throw new Error("ProductCatalogProvider is not mounted.");
  },
  recordOpeningStock: async () => {
    throw new Error("ProductCatalogProvider is not mounted.");
  },
  findProductBySku: (sku: string) =>
    sampleInventoryProducts.find(
      (p) => p.sku.toLowerCase() === sku.toLowerCase(),
    ),
};

const ProductCatalogContext =
  createContext<ProductCatalogContextValue>(defaultContextValue);

export interface ProductCatalogProviderProps {
  routeKey?: string;
  /** Optional database instance override (defaults to shared `aparts-prototype` v3). */
  db?: ApartsDatabase;
  /** Base preview sample products preserved alongside real saved items. */
  seedProducts?: readonly InventoryProduct[];
  children: ReactNode;
}

/**
 * Single unified product data source powering Inventory List/Grid, Global Search,
 * Search/Filters/Sorting, Low Stock Alerts, Product Details, Category Management,
 * and Add Product.
 *
 * - Persists new products & Blob photos genuinely in IndexedDB (`aparts-prototype` v3).
 * - Resolves live category names from `categoryId` so renames reflect immediately.
 * - Manages object URLs once per photoId and revokes them only when obsolete or unmounted.
 * - Never exposes purchase prices in ordinary `products` projections.
 */
export function ProductCatalogProvider({
  routeKey,
  db: providedDb,
  seedProducts = sampleInventoryProducts,
  children,
}: ProductCatalogProviderProps) {
  const db = useMemo(() => providedDb ?? getApartsDb(), [providedDb]);
  const { categoryNameById, subcategoryNameById } = useCategoryCatalog();
  const { customFields } = useCustomFieldCatalog();
  const categoryNameByIdRef = useRef(categoryNameById);
  categoryNameByIdRef.current = categoryNameById;
  const subcategoryNameByIdRef = useRef(subcategoryNameById);
  subcategoryNameByIdRef.current = subcategoryNameById;
  const customFieldsRef = useRef(customFields);
  customFieldsRef.current = customFields;
  const urlCacheRef = useRef<Map<string, ManagedPhotoUrlEntry>>(new Map());
  const channelRef = useRef<BroadcastChannel | null>(null);

  const [persistedProducts, setPersistedProducts] = useState<
    InventoryProduct[]
  >([]);
  const [isLoading, setIsLoading] = useState<boolean>(
    () => typeof indexedDB !== "undefined",
  );
  const [storageError, setStorageError] = useState<string | null>(null);

  const broadcastUpdate = useCallback(() => {
    try {
      channelRef.current?.postMessage({
        type: "catalog-updated",
        ts: Date.now(),
      });
    } catch {
      // BroadcastChannel unavailable in restricted environments.
    }
  }, []);

  const refreshCatalog = useCallback(async () => {
    if (typeof indexedDB === "undefined") {
      setIsLoading(false);
      return;
    }
    try {
      const [records, allPhotos] = await Promise.all([
        db.catalogProducts.orderBy("createdAt").reverse().toArray(),
        db.productPhotos.toArray(),
      ]);

      const photosByProduct = new Map<string, typeof allPhotos>();
      const activePhotoIds = new Set<string>();
      for (const photo of allPhotos) {
        activePhotoIds.add(photo.id);
        const list = photosByProduct.get(photo.productId);
        if (list) {
          list.push(photo);
        } else {
          photosByProduct.set(photo.productId, [photo]);
        }
      }

      // Revoke stale object URLs for photos no longer present in DB.
      for (const [photoId, urls] of urlCacheRef.current.entries()) {
        if (!activePhotoIds.has(photoId)) {
          URL.revokeObjectURL(urls.thumbUrl);
          URL.revokeObjectURL(urls.mainUrl);
          urlCacheRef.current.delete(photoId);
        }
      }

      const projected = records.map((record) =>
        projectCatalogProductToInventory(
          record,
          photosByProduct.get(record.id) ?? [],
          urlCacheRef.current,
          categoryNameByIdRef.current,
          subcategoryNameByIdRef.current,
        ),
      );

      setPersistedProducts(projected);
      setStorageError(null);
    } catch {
      setStorageError("Unable to load saved products from this device.");
    } finally {
      setIsLoading(false);
    }
  }, [db]);

  useEffect(() => {
    void refreshCatalog();

    if (typeof BroadcastChannel !== "undefined") {
      try {
        const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
        channelRef.current = ch;
        ch.onmessage = () => {
          void refreshCatalog();
        };
      } catch {
        channelRef.current = null;
      }
    }

    const urlCache = urlCacheRef.current;
    return () => {
      channelRef.current?.close();
      channelRef.current = null;
      for (const urls of urlCache.values()) {
        URL.revokeObjectURL(urls.thumbUrl);
        URL.revokeObjectURL(urls.mainUrl);
      }
      urlCache.clear();
    };
  }, [refreshCatalog]);

  const [demoVersion, bumpDemo] = useState(0);
  useEffect(() => {
    const update = () => bumpDemo((n) => n + 1);
    window.addEventListener(demoCatalogChange, update);
    return () => window.removeEventListener(demoCatalogChange, update);
  }, []);
  const baseProducts = useMemo<InventoryProduct[]>(() => {
    void demoVersion;
    const resolveDisplayClassification = (
      product: InventoryProduct,
    ): InventoryProduct => {
      const stableCategoryId = resolveProductCategoryId(
        product.categoryId,
        product.category,
      );
      const liveCategoryName = stableCategoryId
        ? categoryNameById.get(stableCategoryId)
        : undefined;
      const stableSubcategoryId = product.isPersistedLocal
        ? (product.subcategoryId ?? null)
        : resolveProductSubcategoryId(product.sku, product.subcategoryId);
      const liveSubcategoryName = stableSubcategoryId
        ? subcategoryNameById.get(stableSubcategoryId)
        : undefined;

      const nextCategory = liveCategoryName ?? product.category;
      const nextSubcategory = liveSubcategoryName ?? product.subcategory;

      const enrichedBase = {
        ...product,
        categoryId: stableCategoryId,
        category: nextCategory,
        subcategoryId: stableSubcategoryId,
        subcategory: nextSubcategory,
      };
      const nextSearchable = buildSearchableCustomAttributes(
        enrichedBase,
        customFields,
      );

      if (
        product.categoryId === stableCategoryId &&
        product.subcategoryId === stableSubcategoryId &&
        product.category === nextCategory &&
        product.subcategory === nextSubcategory &&
        nextSearchable.length === 0 &&
        !product.searchableAttributes?.length
      ) {
        return product;
      }
      return {
        ...enrichedBase,
        ...(nextSearchable.length > 0
          ? { searchableAttributes: nextSearchable }
          : {}),
      };
    };

    const overrides = new Map(
      demoCatalog.listProducts().map((r) => [r.product.sku, r.product]),
    );
    const source =
      routeKey && seedProducts === sampleInventoryProducts
        ? [
            ...seedProducts,
            ...receiptProducts().filter(
              (p) => !seedProducts.some((s) => s.sku === p.sku),
            ),
          ]
        : seedProducts;
    const resolvedSeed = source.map((p) =>
      resolveDisplayClassification(
        seedProducts === sampleInventoryProducts
          ? (overrides.get(p.sku) ?? p)
          : p,
      ),
    );
    if (persistedProducts.length === 0) {
      return resolvedSeed;
    }
    const resolvedPersisted = persistedProducts.map(
      resolveDisplayClassification,
    );
    const persistedSkus = new Set(
      resolvedPersisted.map((p) => p.sku.toLowerCase()),
    );
    const remainingSeed = resolvedSeed.filter(
      (p) => !persistedSkus.has(p.sku.toLowerCase()),
    );
    return [...resolvedPersisted, ...remainingSeed];
  }, [
    categoryNameById,
    customFields,
    persistedProducts,
    demoVersion,
    routeKey,
    seedProducts,
    subcategoryNameById,
  ]);

  const products = useMemo(
    () => (routeKey ? projectStock(baseProducts) : baseProducts),
    [baseProducts, routeKey],
  );
  const saveNewProduct = useCallback(
    async (input: SaveNewProductInput): Promise<SaveNewProductResult> => {
      const result = await saveNewProductAtomic(
        db,
        input,
        baseProducts.filter((p) => !p.isPersistedLocal),
      );
      const projected = projectCatalogProductToInventory(
        result.product,
        result.photos,
        urlCacheRef.current,
        categoryNameByIdRef.current,
        subcategoryNameByIdRef.current,
      );
      setPersistedProducts((prev) => {
        const filtered = prev.filter((p) => p.sku !== projected.sku);
        return [projected, ...filtered];
      });
      setStorageError(null);
      broadcastUpdate();
      return result;
    },
    [broadcastUpdate, db, baseProducts],
  );

  const recordOpeningStock = useCallback(
    async (
      input: RecordOpeningStockInput,
    ): Promise<RecordOpeningStockResult> => {
      const result = await recordOpeningStockAtomic(db, input);
      setPersistedProducts((prev) =>
        prev.map((item) =>
          item.sku === result.product.sku
            ? {
                ...item,
                stock: result.product.stock,
                updatedAt: result.product.updatedAt,
              }
            : item,
        ),
      );
      broadcastUpdate();
      return result;
    },
    [broadcastUpdate, db],
  );

  const findProductBySku = useCallback(
    (sku: string): InventoryProduct | undefined => {
      const key = sku.trim().toLowerCase();
      return products.find((p) => p.sku.toLowerCase() === key);
    },
    [products],
  );

  const value = useMemo<ProductCatalogContextValue>(
    () => ({
      products,
      isLoading,
      storageError,
      refreshCatalog,
      saveNewProduct,
      recordOpeningStock,
      findProductBySku,
    }),
    [
      findProductBySku,
      isLoading,
      products,
      recordOpeningStock,
      refreshCatalog,
      saveNewProduct,
      storageError,
    ],
  );

  return (
    <ProductCatalogContext.Provider value={value}>
      {children}
    </ProductCatalogContext.Provider>
  );
}

export function useProductCatalog(): ProductCatalogContextValue {
  return useContext(ProductCatalogContext);
}
