import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getDefaultSupplierRepository,
  SupplierRepositoryError,
} from "../services/supplierRepository";
import type {
  CreateSupplierInput,
  SupplierFilterState,
  SupplierFinancialSummary,
  SupplierRecord,
  SupplierRepository,
  SupplierSortOption,
  SupplierViewItem,
  SupplierViewerRole,
  UpdateSupplierInput,
} from "../types/supplier";
import {
  computeSupplierDirectorySummary,
  countActiveSupplierFilters,
  createDefaultSupplierFilters,
  extractAvailableDistricts,
  getAvailableSupplierSortOptions,
  querySuppliers,
  resolveEffectiveSupplierSort,
} from "../utils/supplierQuery";

export interface UseSuppliersOptions {
  repository?: SupplierRepository;
  role: SupplierViewerRole;
}

export function useSuppliers({ repository, role }: UseSuppliersOptions) {
  const repo = useMemo(
    () => repository ?? getDefaultSupplierRepository(),
    [repository],
  );

  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [financialMap, setFinancialMap] = useState<
    Record<string, SupplierFinancialSummary>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState<SupplierFilterState>(
    createDefaultSupplierFilters,
  );
  const [sortBy, setSortBy] = useState<SupplierSortOption>("name_asc");
  const feedbackTimerRef = useRef<number | null>(null);

  const showFeedback = useCallback(
    (kind: "success" | "error", message: string) => {
      setFeedback({ kind, message });
      if (feedbackTimerRef.current) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      feedbackTimerRef.current = window.setTimeout(() => {
        setFeedback(null);
        feedbackTimerRef.current = null;
      }, 3600);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await repo.listSuppliers();
      setSuppliers(list);
      if (role === "owner") {
        const summaries = await repo.getFinancialSummaries(
          list.map((s) => s.id),
        );
        setFinancialMap(summaries);
      } else {
        // Strictly omit financial records from state when viewing as employee.
        setFinancialMap({});
      }
    } catch {
      setError("Unable to load suppliers right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [repo, role]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Reset restricted sort/filter values automatically if role drops to employee.
  const effectiveSort = useMemo(
    () => resolveEffectiveSupplierSort(sortBy, role),
    [role, sortBy],
  );
  const effectiveFilters = useMemo<SupplierFilterState>(
    () => (role === "owner" ? filters : { ...filters, balanceStatus: "all" }),
    [filters, role],
  );

  const allItems = useMemo<SupplierViewItem[]>(
    () =>
      suppliers.map((supplier) => ({
        supplier,
        ...(role === "owner" ? { financials: financialMap[supplier.id] } : {}),
      })),
    [financialMap, role, suppliers],
  );

  const filteredItems = useMemo(
    () =>
      querySuppliers(allItems, {
        query: searchQuery,
        filters: effectiveFilters,
        sortBy: effectiveSort,
        role,
      }),
    [allItems, effectiveFilters, effectiveSort, role, searchQuery],
  );

  const summary = useMemo(
    () => computeSupplierDirectorySummary(allItems, role),
    [allItems, role],
  );

  const availableDistricts = useMemo(
    () => extractAvailableDistricts(allItems),
    [allItems],
  );

  const sortOptions = useMemo(
    () => getAvailableSupplierSortOptions(role),
    [role],
  );

  const activeFilterCount = useMemo(
    () => countActiveSupplierFilters(effectiveFilters, role),
    [effectiveFilters, role],
  );

  const clearAllFilters = useCallback(() => {
    setSearchQuery("");
    setFilters((prev) => ({
      ...createDefaultSupplierFilters(),
      status: prev.status,
    }));
  }, []);

  const createSupplier = useCallback(
    async (input: CreateSupplierInput) => {
      if (role !== "owner") {
        throw new SupplierRepositoryError(
          "VALIDATION",
          "Only the shop owner can add suppliers.",
        );
      }
      const created = await repo.createSupplier(input);
      await loadData();
      showFeedback("success", `Added "${created.businessName}".`);
      return created;
    },
    [loadData, repo, role, showFeedback],
  );

  const updateSupplier = useCallback(
    async (input: UpdateSupplierInput) => {
      if (role !== "owner") {
        throw new SupplierRepositoryError(
          "VALIDATION",
          "Only the shop owner can edit suppliers.",
        );
      }
      const updated = await repo.updateSupplier(input);
      await loadData();
      showFeedback("success", `Updated "${updated.businessName}".`);
      return updated;
    },
    [loadData, repo, role, showFeedback],
  );

  const archiveSupplier = useCallback(
    async (id: string) => {
      if (role !== "owner") return;
      const updated = await repo.archiveSupplier(id);
      await loadData();
      showFeedback("success", `Archived "${updated.businessName}".`);
    },
    [loadData, repo, role, showFeedback],
  );

  const restoreSupplier = useCallback(
    async (id: string) => {
      if (role !== "owner") return;
      const updated = await repo.restoreSupplier(id);
      await loadData();
      showFeedback("success", `Restored "${updated.businessName}".`);
    },
    [loadData, repo, role, showFeedback],
  );

  return {
    suppliers,
    allItems,
    filteredItems,
    summary,
    availableDistricts,
    sortOptions,
    activeFilterCount,
    loading,
    error,
    feedback,
    dismissFeedback: () => setFeedback(null),
    showFeedback,
    searchQuery,
    setSearchQuery,
    filters: effectiveFilters,
    setFilters,
    sortBy: effectiveSort,
    setSortBy,
    clearAllFilters,
    reload: loadData,
    createSupplier,
    updateSupplier,
    archiveSupplier,
    restoreSupplier,
  };
}
