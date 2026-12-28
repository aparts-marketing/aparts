export { CustomersPage, type CustomersPageProps } from "./CustomersPage";
export {
  CustomerActionMenu,
  type CustomerActionMenuProps,
} from "./components/CustomerActionMenu";
export {
  CustomerArchiveDialog,
  type CustomerArchiveDialogProps,
} from "./components/CustomerArchiveDialog";
export {
  CustomerBalanceBadge,
  type CustomerBalanceBadgeProps,
} from "./components/CustomerBalanceBadge";
export {
  CustomerCard,
  type CustomerCardProps,
} from "./components/CustomerCard";
export {
  CustomerEmptyState,
  type CustomerEmptyStateProps,
} from "./components/CustomerEmptyState";
export {
  CustomerFilterSortSheet,
  type CustomerFilterSortSheetProps,
} from "./components/CustomerFilterSortSheet";
export {
  CustomerForm,
  type CustomerFormProps,
} from "./components/CustomerForm";
export {
  CustomerHighlightText,
  type CustomerHighlightTextProps,
} from "./components/CustomerHighlightText";
export {
  CustomerQuickView,
  type CustomerQuickViewProps,
} from "./components/CustomerQuickView";
export {
  CustomerSearch,
  type CustomerSearchProps,
} from "./components/CustomerSearch";
export {
  CustomerSelector,
  type CustomerSelectorProps,
} from "./components/CustomerSelector";
export {
  CustomerSummaryStrip,
  type CustomerSummaryStripProps,
} from "./components/CustomerSummaryStrip";
export {
  CustomerTable,
  type CustomerTableProps,
} from "./components/CustomerTable";
export {
  CustomerTypeBadge,
  type CustomerTypeBadgeProps,
} from "./components/CustomerTypeBadge";
export {
  useCustomers,
  type UseCustomersOptions,
  type UseCustomersResult,
} from "./hooks/useCustomers";
export {
  createCustomerRepository,
  CUSTOMERS_PREVIEW_STORAGE_KEY,
  type CustomerRepository,
} from "./repository/customerRepository";
export { SAMPLE_CUSTOMERS } from "./data/sampleCustomers";
export { SAMPLE_CUSTOMER_TRANSACTIONS } from "./data/sampleFinancialFixtures";
export {
  detectDuplicateCustomers,
  normalizeCompareText,
} from "./services/customerDuplicateService";
export {
  CUSTOMER_BALANCE_FILTERS,
  CUSTOMER_SORT_OPTIONS,
  countActiveCustomerFilters,
  DEFAULT_CUSTOMER_FILTER_STATE,
  filterAndSortCustomers,
  getAvailableSortOptions,
  resolveEffectiveBalanceFilter,
  resolveEffectiveSort,
} from "./services/customerFilterSortService";
export {
  buildCustomerViewItems,
  computeCustomerFinancialSummaries,
  computeCustomerSummaryMetrics,
  createEmptyFinancialSummary,
} from "./services/customerFinancialService";
export {
  createStableEntityId,
  CUSTOMER_REF_PREFIX,
  formatCustomerReference,
  getNextCustomerReference,
  parseCustomerReferenceNumber,
} from "./services/customerIdService";
export {
  getHighlightSegments,
  getSearchTokens,
  matchesCustomerQuery,
} from "./services/customerSearchService";
export {
  createEmptyCustomerFormValues,
  customerRecordToFormValues,
  hasCustomerFormChanges,
  trimCustomerFormValues,
  validateCustomerForm,
} from "./services/customerValidationService";
export {
  formatCustomerDate,
  formatCustomerRupees,
  getCustomerDisplayName,
  getCustomerInitials,
  MASKED_CUSTOMER_AMOUNT,
} from "./utils/customerFormatters";
export {
  extractPhoneDigits,
  formatIndianPhoneDisplay,
  isValidEmail,
  isValidIndianPhone,
  isValidPinCode,
  maskPhoneNumber,
  normalizeIndianPhone,
} from "./utils/phoneValidation";
export {
  CustomerDetailsPage,
  type CustomerDetailsPageProps,
} from "./components/details/CustomerDetailsPage";
export {
  CustomerFinancialSummaryCard,
  type CustomerFinancialSummaryCardProps,
} from "./components/details/CustomerFinancialSummaryCard";
export {
  AddOpeningBalanceSheet,
  type AddOpeningBalanceSheetProps,
} from "./components/details/AddOpeningBalanceSheet";
export {
  BillDetailsSheet,
  type BillDetailsSheetProps,
} from "./components/details/BillDetailsSheet";
export {
  OutstandingBreakdownSheet,
  type OutstandingBreakdownSheetProps,
} from "./components/details/OutstandingBreakdownSheet";
export {
  CustomerOverviewTab,
  type CustomerOverviewTabProps,
} from "./components/details/CustomerOverviewTab";
export {
  CustomerBillsTab,
  type CustomerBillsTabProps,
} from "./components/details/CustomerBillsTab";
export {
  CustomerPaymentsTab,
  type CustomerPaymentsTabProps,
} from "./components/details/CustomerPaymentsTab";
export {
  CustomerLedgerTab,
  type CustomerLedgerTabProps,
} from "./components/details/CustomerLedgerTab";
export {
  CustomerProductsTab,
  type CustomerProductsTabProps,
} from "./components/details/CustomerProductsTab";
export {
  CustomerPartThumb,
  type CustomerPartThumbProps,
} from "./components/details/CustomerPartThumb";
export {
  SAMPLE_BILLS,
  SAMPLE_LEDGER_DATASET,
  SAMPLE_OPENING_BALANCES,
  SAMPLE_OTHER_CREDITS,
  SAMPLE_RECEIPTS,
} from "./data/sampleLedgerData";
export {
  createCustomerLedgerRepository,
  CUSTOMER_LEDGER_STORAGE_KEY,
  getNextOpeningBalanceReference,
  getNextReceiptReference,
  validateOpeningBalanceInput,
  type AddOpeningBalanceInput,
  type CustomerLedgerRepository,
  type OpeningBalanceValidationResult,
  type RecordPaymentInput,
} from "./repository/customerLedgerRepository";
export {
  ReceivePaymentSheet,
  type ReceivePaymentSheetProps,
} from "./components/payments/ReceivePaymentSheet";
export {
  ReceiptDetailsSheet,
  type ReceiptDetailsSheetProps,
} from "./components/payments/ReceiptDetailsSheet";
export {
  buildAutoAllocationPreview,
  buildManualAllocationPreview,
  distributeAcrossSelectedDebts,
  getEligibleDebtsForDate,
  hasDuplicateUpiReference,
  parsePaymentAmountToPaise,
  validatePaymentDate,
  type AllocationMode,
  type AllocationPreviewRow,
  type AmountParseResult,
} from "./services/customerPaymentService";
export {
  allocatePaymentOldestFirst,
  computeCustomerDetailsFinancials,
  filterLedgerByDateRange,
  getTodayLocalDateKey,
  ledgerDatasetToTransactionFixtures,
  resolveLedgerDateRange,
} from "./services/customerLedgerEngine";
export {
  OutstandingPage,
  DEFAULT_OUTSTANDING_FILTERS,
  type OutstandingFilterState,
  type OutstandingPageProps,
} from "./components/outstanding/OutstandingPage";
export {
  CollectionsPage,
  DEFAULT_COLLECTIONS_FILTERS,
  type CollectionsFilterState,
  type CollectionsPageProps,
} from "./components/collections/CollectionsPage";
export {
  classifyDebtAgeBucket,
  computeDebtAgingReport,
  daysBetweenLocalDates,
  DEBT_AGE_BUCKETS,
  type AgedCustomerGroup,
  type AgedDebtEntry,
  type DebtAgeBucketDef,
  type DebtAgeBucketId,
  type DebtAgeBucketSummary,
  type DebtAgingReport,
} from "./services/customerAgingService";
export {
  COLLECTION_DATE_PRESETS,
  computeCollectionsSummary,
  getReceiptLocalDateKey,
  isEligibleDebtCollectionReceipt,
  resolveCollectionDateRange,
  type CollectionDatePreset,
  type CollectionPeriodTotals,
  type CollectionSortOption,
  type CollectionsSummaryResult,
} from "./services/customerCollectionsService";
export {
  reconcileCustomerAccounts,
  type ReconciliationIssue,
  type ReconciliationIssueCode,
  type ReconciliationReport,
} from "./services/customerReconciliationService";
export { generateLargeCustomerBenchmarkDataset } from "./services/customerPerformanceFixture";
export type { CustomerModuleSection } from "./CustomersPage";
export type * from "./types/customerLedgerTypes";
export type * from "./types/customerTypes";
