export {
  StockManagementApp,
  type StockManagementAppProps,
} from "./StockManagementApp";
export {
  StockAdjustmentModal,
  type StockAdjustmentModalProps,
} from "./StockAdjustmentModal";
export {
  AdjustmentDetailSheet,
  type AdjustmentDetailSheetProps,
} from "./AdjustmentDetailSheet";
export {
  DamagedStockModal,
  type DamagedStockModalProps,
} from "./DamagedStockModal";
export {
  DamageDetailSheet,
  type DamageDetailSheetProps,
} from "./DamageDetailSheet";
export {
  StockMovementHistoryView,
  type StockMovementHistoryViewProps,
} from "./StockMovementHistoryView";
export {
  MovementDetailSheet,
  type MovementDetailSheetProps,
} from "./MovementDetailSheet";
export {
  StockReconciliationView,
  type StockReconciliationViewProps,
} from "./StockReconciliationView";
export {
  parseStockLaunchParams,
  type InventoryStockBridge,
  type ProductDetailsStockBridge,
  type PurchaseStockEvent,
  type SalesStockEvent,
  type StockManagementLaunchParams,
} from "./integration";
export {
  adjustmentTypeToMovementType,
  applyReconciliationAtomic,
  applyStockAdjustmentAtomic,
  buildMovementFromAdjustment,
  canPerformStockAdjustment,
  canRecordDamage,
  canResolveDamage,
  computeAdjustmentPreview,
  computeDamagedStatus,
  computeReconciliationPreview,
  filterAdjustments,
  filterDamages,
  filterMovements,
  formatReference,
  formatTimestampIST,
  formatTrackedStockShort,
  getMovementDateKeyIST,
  recordDamagedStockAtomic,
  resolveDamagedStockAtomic,
} from "./stockRules";
export {
  STOCK_MANAGEMENT_STORAGE_KEY,
  compressDamagePhotoFile,
  createOperationId,
  createSeedStockManagementState,
  loadStockManagementState,
  resetStockManagementState,
  saveStockManagementState,
} from "./storage";
export {
  ADJUSTMENT_REASONS,
  ADJUSTMENT_TYPE_LABELS,
  DAMAGED_STATUS_LABELS,
  DAMAGE_ACTION_LABELS,
  DAMAGE_REASONS,
  STOCK_MOVEMENT_LABELS,
} from "./types";
export type {
  AdjustmentReason,
  AdjustmentType,
  ApplyReconciliationInput,
  DamagePhotoItem,
  DamageReason,
  DamageResolutionAction,
  DamageResolutionEntry,
  DamagedStockRecord,
  DamagedStockStatus,
  ReconciliationDraftItem,
  ReconciliationPreviewRow,
  RecordDamageInput,
  ResolveDamageInput,
  StockAdjustmentInput,
  StockAdjustmentRecord,
  StockManagedProduct,
  StockManagementCallbacks,
  StockManagementInitialAction,
  StockManagementState,
  StockManagementTab,
  StockMovementRecord,
  StockMovementSource,
  StockMovementType,
  StockPermissionRole,
} from "./types";
