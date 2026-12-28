export {
  APARTS_DB_NAME,
  ApartsDatabase,
  getApartsDb,
  type CatalogProductRecord,
  type CategoryRecord,
  type CustomFieldOption,
  type CustomFieldRecord,
  type CustomFieldType,
  type InitialPriceHistoryRecord,
  type LegacyDemoRow,
  type PersistedProductPhotoRecord,
  type ProductCostRecord,
  type ProductCustomFieldMeta,
  type ProductSubmissionRecord,
  type StockMovementRecord,
  type SubcategoryRecord,
} from "./apartsDb";
export {
  CategoryCatalogProvider,
  useCategoryCatalog,
  type CategoryCatalogContextValue,
  type CategoryCatalogProviderProps,
} from "./CategoryCatalogContext";
export {
  CustomFieldCatalogProvider,
  useCustomFieldCatalog,
  type CustomFieldCatalogContextValue,
  type CustomFieldCatalogProviderProps,
} from "./CustomFieldCatalogContext";
export {
  CategoryRepositoryError,
  createCategoryAtomic,
  seedCategoriesIfNeeded,
  setCategoryArchivedAtomic,
  updateCategoryAtomic,
  type CategoryRepositoryErrorCode,
  type CreateCategoryInput,
  type UpdateCategoryInput,
} from "./categoryRepository";
export {
  createCustomFieldAtomic,
  duplicateCustomFieldAtomic,
  reorderCustomFieldsAtomic,
  seedCustomFieldsIfNeeded,
  setCustomFieldArchivedAtomic,
  updateCustomFieldAtomic,
  type CreateCustomFieldInput,
  type UpdateCustomFieldInput,
} from "./customFieldRepository";
export {
  createSubcategoryAtomic,
  seedSubcategoriesIfNeeded,
  setSubcategoryArchivedAtomic,
  updateSubcategoryAtomic,
  type CreateSubcategoryInput,
  type UpdateSubcategoryInput,
} from "./subcategoryRepository";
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
