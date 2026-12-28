import type {
  SupplierDirectorySummary,
  SupplierFilterState,
  SupplierSortOption,
  SupplierViewItem,
  SupplierViewerRole,
} from "../types/supplier.ts";
import { normalizeSupplierText } from "./supplierValidation.ts";

export interface SupplierSortOptionMeta {
  value: SupplierSortOption;
  label: string;
  ownerOnly?: boolean;
}

export const SUPPLIER_SORT_OPTIONS: readonly SupplierSortOptionMeta[] = [
  { value: "name_asc", label: "Name A–Z" },
  { value: "name_desc", label: "Name Z–A" },
  { value: "recently_added", label: "Recently Added" },
  { value: "recently_purchased", label: "Recently Purchased", ownerOnly: true },
  {
    value: "highest_due",
    label: "Highest Outstanding Due",
    ownerOnly: true,
  },
];

export function createDefaultSupplierFilters(): SupplierFilterState {
  return {
    status: "active",
    balanceStatus: "all",
    district: "",
  };
}

export function getAvailableSupplierSortOptions(
  role: SupplierViewerRole,
): SupplierSortOptionMeta[] {
  if (role === "owner") {
    return [...SUPPLIER_SORT_OPTIONS];
  }
  return SUPPLIER_SORT_OPTIONS.filter((opt) => !opt.ownerOnly);
}

/**
 * Ensures unauthorized roles cannot bypass restrictions via stale sort state.
 */
export function resolveEffectiveSupplierSort(
  sortBy: SupplierSortOption,
  role: SupplierViewerRole,
): SupplierSortOption {
  if (
    role !== "owner" &&
    (sortBy === "highest_due" || sortBy === "recently_purchased")
  ) {
    return "name_asc";
  }
  return sortBy;
}

export function countActiveSupplierFilters(
  filters: SupplierFilterState,
  role: SupplierViewerRole,
): number {
  let count = 0;
  if (role === "owner" && filters.balanceStatus !== "all") count += 1;
  if (filters.district.trim()) count += 1;
  return count;
}

/**
 * Computes compact header summary without exposing financial data to employees.
 */
export function computeSupplierDirectorySummary(
  items: readonly SupplierViewItem[],
  role: SupplierViewerRole,
): SupplierDirectorySummary {
  let activeSuppliers = 0;
  let archivedSuppliers = 0;
  let suppliersWithDuesCount = 0;
  let totalOutstandingPaise = 0;

  for (const item of items) {
    if (item.supplier.archived) {
      archivedSuppliers += 1;
    } else {
      activeSuppliers += 1;
      if (role === "owner" && item.financials) {
        if (item.financials.outstandingPaise > 0) {
          suppliersWithDuesCount += 1;
          totalOutstandingPaise += item.financials.outstandingPaise;
        }
      }
    }
  }

  if (role !== "owner") {
    return {
      totalSuppliers: items.length,
      activeSuppliers,
      archivedSuppliers,
    };
  }

  return {
    totalSuppliers: items.length,
    activeSuppliers,
    archivedSuppliers,
    suppliersWithDuesCount,
    totalOutstandingPaise,
  };
}

/**
 * Filters and sorts supplier view items safely respecting role permissions.
 *
 * Searches: supplier/business name, contact person, phone (normalized digits),
 * alternative phone, and location/district. Never indexes balances or notes cost.
 */
export function querySuppliers(
  items: readonly SupplierViewItem[],
  options: {
    query: string;
    filters: SupplierFilterState;
    sortBy: SupplierSortOption;
    role: SupplierViewerRole;
  },
): SupplierViewItem[] {
  const { query, filters, role } = options;
  const effectiveSort = resolveEffectiveSupplierSort(options.sortBy, role);
  const normQuery = normalizeSupplierText(query);
  const queryDigits = query.replace(/\D/g, "");

  const filtered = items.filter(({ supplier, financials }) => {
    // Active / Archived filter
    if (filters.status === "active" && supplier.archived) return false;
    if (filters.status === "archived" && !supplier.archived) return false;

    // District filter
    if (filters.district.trim()) {
      const targetDistrict = normalizeSupplierText(filters.district);
      const itemDistrict = normalizeSupplierText(
        supplier.district || supplier.location,
      );
      if (itemDistrict !== targetDistrict) return false;
    }

    // Balance status filter (Owner-only — ignored completely for employees)
    if (role === "owner" && filters.balanceStatus !== "all") {
      if (!financials || financials.status !== filters.balanceStatus) {
        return false;
      }
    }

    // Search query
    if (normQuery || queryDigits) {
      const searchableText = normalizeSupplierText(
        [
          supplier.businessName,
          supplier.contactPerson ?? "",
          supplier.location,
          supplier.district ?? "",
          supplier.state ?? "",
        ].join(" "),
      );
      const textHit = normQuery ? searchableText.includes(normQuery) : false;
      const altDigits = (supplier.alternativePhone ?? "").replace(/\D/g, "");
      const phoneHit =
        queryDigits.length >= 2 &&
        (supplier.primaryPhoneKey.includes(queryDigits) ||
          altDigits.includes(queryDigits));
      if (!textHit && !phoneHit) return false;
    }

    return true;
  });

  const nameCollator = new Intl.Collator("en");

  return [...filtered].sort((a, b) => {
    switch (effectiveSort) {
      case "name_asc":
        return nameCollator.compare(
          a.supplier.businessName,
          b.supplier.businessName,
        );
      case "name_desc":
        return nameCollator.compare(
          b.supplier.businessName,
          a.supplier.businessName,
        );
      case "recently_added":
        return b.supplier.createdAt.localeCompare(a.supplier.createdAt);
      case "recently_purchased": {
        const aDate = a.financials?.lastPurchaseDate ?? "";
        const bDate = b.financials?.lastPurchaseDate ?? "";
        if (aDate === bDate) {
          return nameCollator.compare(
            a.supplier.businessName,
            b.supplier.businessName,
          );
        }
        if (!aDate) return 1;
        if (!bDate) return -1;
        return bDate.localeCompare(aDate);
      }
      case "highest_due": {
        const aDue = a.financials?.outstandingPaise ?? 0;
        const bDue = b.financials?.outstandingPaise ?? 0;
        if (aDue !== bDue) return bDue - aDue;
        return nameCollator.compare(
          a.supplier.businessName,
          b.supplier.businessName,
        );
      }
    }
  });
}

export function extractAvailableDistricts(
  items: readonly SupplierViewItem[],
): string[] {
  const seen = new Set<string>();
  const districts: string[] = [];
  for (const item of items) {
    const label = (item.supplier.district || item.supplier.location).trim();
    const key = normalizeSupplierText(label);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    districts.push(label);
  }
  return districts.sort((a, b) => a.localeCompare(b, "en"));
}
