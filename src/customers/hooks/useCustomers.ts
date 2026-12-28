import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createCustomerLedgerRepository,
  type AddOpeningBalanceInput,
  type CustomerLedgerRepository,
  type RecordPaymentInput,
} from "../repository/customerLedgerRepository";
import {
  createCustomerRepository,
  type CustomerRepository,
} from "../repository/customerRepository";
import {
  buildCustomerViewItems,
  computeCustomerSummaryMetrics,
} from "../services/customerFinancialService";
import {
  countActiveCustomerFilters,
  DEFAULT_CUSTOMER_FILTER_STATE,
  filterAndSortCustomers,
  getAvailableSortOptions,
  resolveEffectiveBalanceFilter,
  resolveEffectiveSort,
} from "../services/customerFilterSortService";
import { ledgerDatasetToTransactionFixtures } from "../services/customerLedgerEngine";
import type {
  CustomerReceiptRecord,
  LedgerDataset,
} from "../types/customerLedgerTypes";
import type {
  CustomerBalanceFilter,
  CustomerFilterState,
  CustomerFormValues,
  CustomerRecord,
  CustomerSortOption,
  CustomerStatusFilter,
  CustomerSummaryMetrics,
  CustomerTypeFilter,
  CustomerUserRole,
  CustomerViewItem,
} from "../types/customerTypes";

export interface UseCustomersOptions {
  role: CustomerUserRole;
  repository?: CustomerRepository;
  ledgerRepository?: CustomerLedgerRepository;
}

export interface UseCustomersResult {
  allCustomers: CustomerRecord[];
  allViewItems: CustomerViewItem[];
  filteredItems: CustomerViewItem[];
  summary: CustomerSummaryMetrics;
  filters: CustomerFilterState;
  activeFilterCount: number;
  availableSortOptions: ReturnType<typeof getAvailableSortOptions>;
  ledgerDataset: LedgerDataset;
  isLoading: boolean;
  errorMessage: string | null;
  toastMessage: string | null;
  showToast: (message: string) => void;
  clearToast: () => void;
  setQuery: (query: string) => void;
  setTypeFilter: (type: CustomerTypeFilter) => void;
  setStatusFilter: (status: CustomerStatusFilter) => void;
  setBalanceFilter: (balance: CustomerBalanceFilter) => void;
  setSort: (sort: CustomerSortOption) => void;
  clearFilters: () => void;
  createCustomer: (values: CustomerFormValues) => CustomerRecord;
  updateCustomer: (
    accountId: string,
    values: CustomerFormValues,
  ) => CustomerRecord;
  archiveCustomer: (accountId: string) => CustomerRecord;
  restoreCustomer: (accountId: string) => CustomerRecord;
  addOpeningBalance: (input: AddOpeningBalanceInput) => void;
  recordPayment: (input: RecordPaymentInput) => {
    receipt: CustomerReceiptRecord;
    duplicateIgnored: boolean;
  };
  hasTransactions: (accountId: string) => boolean;
  copyPhoneNumber: (phone: string) => Promise<boolean>;
  resetDemoData: () => void;
}

export function useCustomers({
  role,
  repository,
  ledgerRepository,
}: UseCustomersOptions): UseCustomersResult {
  const [repo] = useState(() => repository ?? createCustomerRepository());
  const [ledgerRepo] = useState(
    () => ledgerRepository ?? createCustomerLedgerRepository(),
  );

  const [allCustomers, setAllCustomers] = useState<CustomerRecord[]>(() =>
    repo.listCustomers(),
  );
  const [ledgerDataset, setLedgerDataset] = useState<LedgerDataset>(() =>
    ledgerRepo.getDataset(),
  );
  const [filters, setFilters] = useState<CustomerFilterState>(
    DEFAULT_CUSTOMER_FILTER_STATE,
  );
  const [isLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Automatically downgrade restricted financial filters/sorts if role switches to employee.
  useEffect(() => {
    if (role === "owner") return;
    setFilters((prev) => {
      const nextBalance = resolveEffectiveBalanceFilter(prev.balance, role);
      const nextSort = resolveEffectiveSort(prev.sort, role);
      if (nextBalance === prev.balance && nextSort === prev.sort) return prev;
      return { ...prev, balance: nextBalance, sort: nextSort };
    });
  }, [role]);

  // Single source of truth: Directory balances derive directly from LedgerDataset!
  const transactions = useMemo(
    () =>
      role === "owner" ? ledgerDatasetToTransactionFixtures(ledgerDataset) : [],
    [ledgerDataset, role],
  );

  const allViewItems = useMemo(
    () => buildCustomerViewItems(allCustomers, transactions, role),
    [allCustomers, role, transactions],
  );

  const filteredItems = useMemo(
    () => filterAndSortCustomers(allViewItems, filters, role),
    [allViewItems, filters, role],
  );

  const summary = useMemo(
    () => computeCustomerSummaryMetrics(allViewItems, role),
    [allViewItems, role],
  );

  const availableSortOptions = useMemo(
    () => getAvailableSortOptions(role),
    [role],
  );

  const activeFilterCount = useMemo(
    () => countActiveCustomerFilters(filters, role),
    [filters, role],
  );

  const setQuery = useCallback((query: string) => {
    setFilters((prev) => ({ ...prev, query }));
  }, []);

  const setTypeFilter = useCallback((type: CustomerTypeFilter) => {
    setFilters((prev) => ({ ...prev, type }));
  }, []);

  const setStatusFilter = useCallback((status: CustomerStatusFilter) => {
    setFilters((prev) => ({ ...prev, status }));
  }, []);

  const setBalanceFilter = useCallback(
    (balance: CustomerBalanceFilter) => {
      setFilters((prev) => ({
        ...prev,
        balance: resolveEffectiveBalanceFilter(balance, role),
      }));
    },
    [role],
  );

  const setSort = useCallback(
    (sort: CustomerSortOption) => {
      setFilters((prev) => ({
        ...prev,
        sort: resolveEffectiveSort(sort, role),
      }));
    },
    [role],
  );

  const clearFilters = useCallback(() => {
    setFilters(DEFAULT_CUSTOMER_FILTER_STATE);
  }, []);

  const createCustomer = useCallback(
    (values: CustomerFormValues): CustomerRecord => {
      setErrorMessage(null);
      const created = repo.createCustomer(values);
      setAllCustomers(repo.listCustomers());
      showToast(`Customer ${created.reference} saved.`);
      return created;
    },
    [repo, showToast],
  );

  const updateCustomer = useCallback(
    (accountId: string, values: CustomerFormValues): CustomerRecord => {
      setErrorMessage(null);
      const updated = repo.updateCustomer(accountId, values);
      setAllCustomers(repo.listCustomers());
      showToast(`Customer ${updated.reference} updated.`);
      return updated;
    },
    [repo, showToast],
  );

  const archiveCustomer = useCallback(
    (accountId: string): CustomerRecord => {
      setErrorMessage(null);
      const archived = repo.archiveCustomer(accountId);
      setAllCustomers(repo.listCustomers());
      showToast(`Customer ${archived.reference} archived.`);
      return archived;
    },
    [repo, showToast],
  );

  const restoreCustomer = useCallback(
    (accountId: string): CustomerRecord => {
      setErrorMessage(null);
      const restored = repo.restoreCustomer(accountId);
      setAllCustomers(repo.listCustomers());
      showToast(`Customer ${restored.reference} restored.`);
      return restored;
    },
    [repo, showToast],
  );

  const addOpeningBalance = useCallback(
    (input: AddOpeningBalanceInput) => {
      setErrorMessage(null);
      const res = ledgerRepo.addOpeningBalance(input);
      setLedgerDataset(ledgerRepo.getDataset());
      if (res.duplicateIgnored) {
        showToast(`Opening balance ${res.record.reference} already posted.`);
      } else {
        showToast(`Opening balance ${res.record.reference} posted.`);
      }
    },
    [ledgerRepo, showToast],
  );

  const recordPayment = useCallback(
    (input: RecordPaymentInput) => {
      setErrorMessage(null);
      const res = ledgerRepo.recordPayment(input);
      setLedgerDataset(ledgerRepo.getDataset());
      if (res.duplicateIgnored) {
        showToast(`Payment ${res.receipt.reference} already recorded.`);
      } else {
        showToast(`Payment ${res.receipt.reference} recorded.`);
      }
      return res;
    },
    [ledgerRepo, showToast],
  );

  const hasTransactions = useCallback(
    (accountId: string): boolean => {
      return (
        ledgerDataset.openingBalances.some(
          (ob) => ob.accountId === accountId,
        ) ||
        ledgerDataset.bills.some(
          (b) =>
            b.accountId === accountId &&
            b.status === "posted" &&
            !b.isHistoricalReference,
        ) ||
        ledgerDataset.receipts.some(
          (r) => r.accountId === accountId && !r.isHistoricalReference,
        ) ||
        ledgerDataset.otherCredits.some((c) => c.accountId === accountId)
      );
    },
    [ledgerDataset],
  );

  const copyPhoneNumber = useCallback(
    async (phone: string): Promise<boolean> => {
      const cleaned = phone.trim();
      if (!cleaned) {
        showToast("No phone number to copy.");
        return false;
      }
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(cleaned);
        }
        showToast("Phone number copied.");
        return true;
      } catch {
        showToast("Could not copy phone number.");
        return false;
      }
    },
    [showToast],
  );

  const resetDemoData = useCallback(() => {
    setErrorMessage(null);
    const reset = repo.resetDemoData();
    ledgerRepo.resetAddedEntries();
    setAllCustomers(reset);
    setLedgerDataset(ledgerRepo.getDataset());
    setFilters(DEFAULT_CUSTOMER_FILTER_STATE);
    showToast("Sample customers restored.");
  }, [ledgerRepo, repo, showToast]);

  return {
    allCustomers,
    allViewItems,
    filteredItems,
    summary,
    filters,
    activeFilterCount,
    availableSortOptions,
    ledgerDataset,
    isLoading,
    errorMessage,
    toastMessage,
    showToast,
    clearToast: () => setToastMessage(null),
    setQuery,
    setTypeFilter,
    setStatusFilter,
    setBalanceFilter,
    setSort,
    clearFilters,
    createCustomer,
    updateCustomer,
    archiveCustomer,
    restoreCustomer,
    addOpeningBalance,
    recordPayment,
    hasTransactions,
    copyPhoneNumber,
    resetDemoData,
  };
}
