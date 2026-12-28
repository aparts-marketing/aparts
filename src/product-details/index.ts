export { ProductDetailsScreen } from "./ProductDetailsScreen";
export { EditProductScreen } from "./EditProductScreen";
export { ProductDetailsHeader } from "./components/ProductDetailsHeader";
export { ProductImageGallery } from "./components/ProductImageGallery";
export { ProductStockCard } from "./components/ProductStockCard";
export { ProductPricingCard } from "./components/ProductPricingCard";
export { ProductSpecificationsCard } from "./components/ProductSpecificationsCard";
export { ProductQuickActionsCard } from "./components/ProductQuickActionsCard";
export { ProductMetadataCard } from "./components/ProductMetadataCard";
export { ProductMoreActionsSheet } from "./components/ProductMoreActionsSheet";
export { EditProductPhotoManager } from "./components/EditProductPhotoManager";
export { ProductHistorySection } from "./components/ProductHistorySection";
export {
  ProductActivityDetailModal,
  ActivityTypeIcon,
} from "./components/ProductActivityDetailModal";
export { ProductArchiveConfirmModal } from "./components/ProductArchiveConfirmModal";
export {
  ProductDetailsLoadingSkeleton,
  ProductDetailsErrorState,
  ProductDetailsNotFoundState,
} from "./components/ProductDetailsStates";

export {
  calculateProfitMargin,
  extractProductDynamicAttributes,
  formatOptionalPrice,
  formatProductTimestamp,
  getSyncStatusLabel,
  projectProductDetailsForRole,
  resolveProductGalleryPhotos,
} from "./productDetailsUtils";

export {
  applyEditValuesToRecord,
  findIncompatibleDynamicSpecs,
  getEditableDynamicFieldsForCategory,
  hasEditProductChanges,
  recordToEditFormValues,
  resolveCategoryIdByName,
  resolveSubcategoryIdByName,
  stripDynamicSpecKeys,
  validateEditProductForm,
} from "./editProductUtils";

export {
  ACTIVITY_TYPE_META,
  DEFAULT_HISTORY_FILTERS,
  HISTORY_DATE_PRESETS,
  HISTORY_TAB_OPTIONS,
  PRICE_TYPE_LABELS,
  buildProductUpdateHistoryEntries,
  dedupeHistoryEntries,
  filterAndSortHistoryEntries,
  formatHistoryAmount,
  formatHistoryQuantityDelta,
  formatHistoryTimestamp,
  formatPriceDifference,
  hasActiveHistoryFilters,
  projectHistoryEntryForRole,
  shiftDateKey,
  toIndianDateKey,
} from "./productHistoryUtils";

export {
  PRODUCT_DETAILS_PREVIEW_STORAGE_KEY,
  PRODUCT_HISTORY_PREVIEW_STORAGE_KEY,
  createProductDetailsPreviewRepository,
} from "./productDetailsRepository";

export {
  findSampleProductDetailsBySku,
  sampleProductDetailsList,
} from "./sampleProductDetails";

export { getSampleHistoryBySku } from "./sampleProductHistory";

export type {
  MarginCalculationResult,
  ProductDetailsActionHandlers,
  ProductDetailsRecord,
  ProductDetailsScreenProps,
  ProductDynamicAttributeItem,
  ProductOwnerOnlyDetails,
  ProductSyncStatus,
} from "./types";

export type { EditProductScreenProps } from "./EditProductScreen";

export type {
  EditProductFormValues,
  EditProductPhotoItem,
  EditProductSaveResult,
  EditProductValidationErrors,
} from "./editProductTypes";

export type {
  ProductActivityType,
  ProductArchiveMutationResult,
  ProductHistoryDatePreset,
  ProductHistoryEntry,
  ProductHistoryFieldDiff,
  ProductHistoryFilterResult,
  ProductHistoryFilterState,
  ProductHistorySortOrder,
  ProductHistorySource,
  ProductHistoryTab,
  ProductPriceHistoryType,
} from "./productHistoryTypes";
