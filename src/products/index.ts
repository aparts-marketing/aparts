export { AddProductPage, type AddProductPageProps } from "./AddProductPage";
export {
  buildDefaultCategoryCatalog,
  deduplicateCategories,
  deduplicateSubcategories,
  defaultCategoryCatalog,
  filterSelectableItems,
  findCategoryById,
  findSubcategoryById,
  getSelectableCategories,
  getSelectableSubcategories,
  isValidCategorySubcategoryPair,
  type CategoryCatalog,
  type ProductCategory,
  type ProductSubcategory,
} from "./categoryData";
export {
  DiscardChangesDialog,
  type DiscardChangesDialogProps,
} from "./DiscardChangesDialog";
export { ProductForm, type ProductFormProps } from "./ProductForm";
export {
  ProductFormActions,
  type ProductFormActionsProps,
} from "./ProductFormActions";
export {
  ProductFormHeader,
  type ProductFormHeaderProps,
} from "./ProductFormHeader";
export {
  ProductFormSection,
  type ProductFormSectionProps,
} from "./ProductFormSection";
export {
  createEmptyProductFormValues,
  hasMeaningfulFormChanges,
  validateProductForm,
  validateProductName,
  type ProductFormMode,
  type ProductFormPhoto,
  type ProductFormPricing,
  type ProductFormSpecifications,
  type ProductFormStock,
  type ProductFormValidationErrors,
  type ProductFormValues,
  type ProductStockTrackingMode,
} from "./productFormTypes";
export {
  ProductNameField,
  type ProductNameFieldProps,
} from "./ProductNameField";
export {
  ProductSKUDisplay,
  type ProductSKUDisplayProps,
} from "./ProductSKUDisplay";
export {
  SearchableSelectionSheet,
  type SearchableSelectionSheetProps,
  type SelectionSheetOption,
} from "./SearchableSelectionSheet";
export {
  allocateNextSku,
  computeNextAvailableSku,
  formatSku,
  isSkuInUse,
  parseSkuNumber,
  SKU_ASSIGNED_ON_SAVE_LABEL,
  SKU_PREFIX,
  SKU_START_NUMBER,
  type SkuRecordLike,
  type SkuReservationState,
} from "./skuGenerator";
export {
  CategorySelector,
  type CategorySelectorProps,
} from "./CategorySelector";
export {
  SubcategorySelector,
  type SubcategorySelectorProps,
} from "./SubcategorySelector";
export {
  useProductForm,
  type ExistingProductReference,
  type UseProductFormOptions,
  type UseProductFormResult,
} from "./useProductForm";
export {
  useUnsavedChangesGuard,
  type UseUnsavedChangesGuardOptions,
  type UseUnsavedChangesGuardResult,
} from "./useUnsavedChangesGuard";
export {
  CameraCaptureButton,
  type CameraCaptureButtonProps,
} from "./CameraCaptureButton";
export { GalleryPicker, type GalleryPickerProps } from "./GalleryPicker";
export {
  computeFileFingerprint,
  cropPhotoBlob,
  ImageCompressionService,
  processProductPhotoFile,
  rotatePhotoBlob,
} from "./ImageCompressionService";
export { MainPhotoBadge, type MainPhotoBadgeProps } from "./MainPhotoBadge";
export {
  PhotoActionSheet,
  type PhotoActionSheetProps,
} from "./PhotoActionSheet";
export { PhotoCropEditor, type PhotoCropEditorProps } from "./PhotoCropEditor";
export {
  PhotoProcessingIndicator,
  type PhotoProcessingIndicatorProps,
} from "./PhotoProcessingIndicator";
export {
  clampCropRect,
  classifyImageFormat,
  classifyPhotoError,
  computeCompressionPercent,
  computeFitDimensions,
  createDefaultCropRect,
  detectMagicByteFormat,
  formatFileSize,
  getPhotoProcessingLabel,
  hasValidReadyPhoto,
  isDuplicateFingerprint,
  isPhotoProcessingActive,
  isWithinSafeDimensions,
  MAIN_INITIAL_QUALITY,
  MAIN_MIN_QUALITY,
  MAIN_TARGET_MAX_BYTES,
  MAX_MAIN_LONG_EDGE,
  MAX_SOURCE_DIMENSION,
  MAX_SOURCE_PIXELS,
  MAX_THUMBNAIL_LONG_EDGE,
  MIN_CROP_FRACTION,
  nextRotationDegrees,
  PHOTO_ERROR_MESSAGES,
  reconcileMainPhoto,
  rotateDimensions,
  THUMBNAIL_INITIAL_QUALITY,
  THUMBNAIL_MIN_QUALITY,
  THUMBNAIL_TARGET_MAX_BYTES,
  type SupportedFormatCheck,
} from "./photoLogic";
export type {
  CropAspectPreset,
  NormalizedCropRect,
  PhotoBatchProgress,
  PhotoProcessingStatus,
  PhotoRotationDegrees,
  PhotoSourceType,
  ProcessedPhotoPayload,
  ProductPhotoRecord,
  ReadyPhotoPersistenceItem,
} from "./photoTypes";
export {
  ProductPhotoGallery,
  type ProductPhotoGalleryProps,
} from "./ProductPhotoGallery";
export {
  ProductPhotoSection,
  type ProductPhotoSectionProps,
} from "./ProductPhotoSection";
export {
  ProductPhotoThumbnail,
  type ProductPhotoThumbnailProps,
} from "./ProductPhotoThumbnail";
export {
  RemoveLastPhotoDialog,
  type RemoveLastPhotoDialogProps,
} from "./RemoveLastPhotoDialog";
export {
  canvasToBlob,
  generateThumbnailFromSource,
  supportsWebPEncoding,
  ThumbnailGenerator,
  type GeneratedThumbnail,
} from "./ThumbnailGenerator";
export {
  useProductPhotos,
  type PhotoNotice,
  type UseProductPhotosResult,
} from "./useProductPhotos";
export {
  DuplicateProductDetector,
  EXACT_DUPLICATE_MESSAGES,
  normalizeProductNameKey,
  type ExactDuplicateMatch,
  type ProductDuplicateCandidate,
} from "./DuplicateProductDetector";
export {
  DuplicateProductWarning,
  type DuplicateProductWarningProps,
} from "./DuplicateProductWarning";
export {
  EditExistingProductDialog,
  type EditExistingProductDialogProps,
} from "./EditExistingProductDialog";
export {
  ProductNameValidator,
  validateProductNameAuthoritative,
  type AuthoritativeNameValidationResult,
} from "./ProductNameValidator";
export {
  ProductPhotoComparison,
  type ProductPhotoComparisonProps,
} from "./ProductPhotoComparison";
export {
  SimilarProductEngine,
  type SimilarMatchReason,
  type SimilarProductMatch,
} from "./SimilarProductEngine";
export {
  SimilarProductRow,
  type SimilarProductRowProps,
} from "./SimilarProductRow";
export {
  INITIAL_SIMILAR_LIMIT,
  SimilarProductsPanel,
  type SimilarProductsPanelProps,
} from "./SimilarProductsPanel";
export {
  SimilarProductsSheet,
  type SimilarProductsSheetProps,
} from "./SimilarProductsSheet";
export {
  useProductNameValidation,
  type UseProductNameValidationOptions,
  type UseProductNameValidationResult,
} from "./useProductNameValidation";
export { BrandSelector, type BrandSelectorProps } from "./BrandSelector";
export {
  buildFilterableSpecificationsPayload,
  createEmptySpecificationsState,
  deduplicateOptionLabels,
  DEFAULT_ATTRIBUTE_DEFINITIONS,
  formatMeasurementDisplay,
  getFieldsForCategory,
  getIncompatiblePopulatedFields,
  hasSpecificationChanges,
  normalizeCompatibleModelKey,
  pruneIncompatibleAttributes,
  SAMPLE_BRAND_OPTIONS,
  SAMPLE_MATERIAL_OPTIONS,
  validateMeasurementValue,
  type AttributeFieldDefinition,
  type AttributeFieldType,
  type CompatibleModelEntry,
  type CustomAttributeValue,
  type MeasurementValue,
  type ProductSpecificationsState,
} from "./CategoryAttributeConfig";
export {
  CategoryChangeConfirmDialog,
  type CategoryChangeConfirmDialogProps,
} from "./CategoryChangeConfirmDialog";
export {
  CompatibleModelEditor,
  type CompatibleModelEditorProps,
} from "./CompatibleModelEditor";
export {
  CompatibleModelsSection,
  type CompatibleModelsSectionProps,
} from "./CompatibleModelsSection";
export { CurrencyInput, type CurrencyInputProps } from "./CurrencyInput";
export {
  DynamicAttributeField,
  type DynamicAttributeFieldProps,
} from "./DynamicAttributeField";
export {
  DynamicAttributeRenderer,
  type DynamicAttributeRendererProps,
} from "./DynamicAttributeRenderer";
export {
  MaterialSelector,
  type MaterialSelectorProps,
} from "./MaterialSelector";
export {
  MeasurementInput,
  type MeasurementInputProps,
} from "./MeasurementInput";
export {
  getBelowCostWarnings,
  getCollapsedPricingSummary,
  hasPricingChanges,
  MAX_PRICE_PAISE,
  parseOptionalPriceToPaise,
  type ParsedPriceResult,
  type ProductPricingInput,
  type ProductPricingPaise,
  type ProductPricingWarnings,
} from "./productPricing";
export {
  ProductModelField,
  type ProductModelFieldProps,
} from "./ProductModelField";
export {
  ProductPricingSection,
  type ProductPricingSectionProps,
} from "./ProductPricingSection";
export {
  ProductSpecificationsSection,
  type ProductSpecificationsSectionProps,
} from "./ProductSpecificationsSection";
export {
  SearchableOptionField,
  type SearchableOptionFieldProps,
} from "./SearchableOptionField";
export {
  useProductAttributes,
  type UseProductAttributesOptions,
  type UseProductAttributesResult,
} from "./useProductAttributes";
export {
  useProductPricing,
  type PriceFieldKey,
  type UseProductPricingOptions,
  type UseProductPricingResult,
} from "./useProductPricing";
export {
  OpeningStockSheet,
  type OpeningStockSheetProps,
} from "./OpeningStockSheet";
export {
  ProductAddedSuccessSheet,
  type ProductAddedSuccessSheetProps,
} from "./ProductAddedSuccessSheet";
export {
  ProductStockTrackingSection,
  type ProductStockTrackingSectionProps,
} from "./ProductStockTrackingSection";
export {
  buildInitialTrackedStock,
  createDefaultStockTrackingConfig,
  DEFAULT_LOW_STOCK_THRESHOLD,
  hasStockTrackingChanges,
  isStockAlreadyConfigured,
  isValidManualStockLevel,
  MAX_SAFE_STOCK_COUNT,
  validateLowStockThreshold,
  validateOpeningQuantity,
  type StockTrackingConfigState,
  type StockTrackingMode,
  type WholeNumberValidationResult,
} from "./stockTrackingLogic";
export {
  useProductStockTracking,
  type UseProductStockTrackingOptions,
  type UseProductStockTrackingResult,
} from "./useProductStockTracking";
