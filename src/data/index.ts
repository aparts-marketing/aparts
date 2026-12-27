export {
  APARTS_DB_NAME,
  ApartsDatabase,
  getApartsDb,
  type CatalogProductRecord,
  type InitialPriceHistoryRecord,
  type LegacyDemoRow,
  type PersistedProductPhotoRecord,
  type ProductCostRecord,
  type ProductSubmissionRecord,
  type StockMovementRecord,
} from "./apartsDb";
export {
  ProductCatalogProvider,
  useProductCatalog,
  type ProductCatalogContextValue,
  type ProductCatalogProviderProps,
} from "./ProductCatalogContext";
export {
  ProductRepositoryError,
  projectCatalogProductToInventory,
  recordOpeningStockAtomic,
  saveNewProductAtomic,
  type ManagedPhotoUrlEntry,
  type ProductSaveErrorCode,
  type RecordOpeningStockInput,
  type RecordOpeningStockResult,
  type SaveNewProductInput,
  type SaveNewProductResult,
} from "./productRepository";
