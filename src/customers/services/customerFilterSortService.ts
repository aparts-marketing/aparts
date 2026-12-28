import type {
  CustomerBalanceFilter,
  CustomerFilterState,
  CustomerSortOption,
  CustomerUserRole,
  CustomerViewItem,
} from "../types/customerTypes.ts";
import { matchesCustomerQuery } from "./customerSearchService.ts";

/**
 * Pure filter & sort service enforcing owner-only financial controls.
 * Employees ("admin") cannot filter by balance status or sort by outstanding dues.
 */

export const DEFAULT_CUSTOMER_FILTER_STATE: CustomerFilterState = {
  query: "",
  type: "all",
  status: "active",
  balance: "all",
  sort: "name_asc",
};

export interface SortOptionMeta {
  value: CustomerSortOption;
  label: string;
  ownerOnly?: boolean;
}

export const CUSTOMER_SORT_OPTIONS: readonly SortOptionMeta[] = [
  { value: "name_asc", label: "Name A–Z" },
  { value: "name_desc", label: "Name Z–A" },
  { value: "recently_added", label: "Recently Added" },
  { value: "recently_purchased", label: "Recently Purchased", ownerOnly: true },
  {
    value: "highest_outstanding",
    label: "Highest Outstanding",
    ownerOnly: true,
  },
  {
    value: "lowest_outstanding",
    label: "Lowest Outstanding",
    ownerOnly: true,
  },
];

export const CUSTOMER_BALANCE_FILTERS: readonly {
  value: CustomerBalanceFilter;
  label: string;
}[] = [
  { value: "all", label: "All Balances" },
  { value: "outstanding", label: "Outstanding" },
  { value: "settled", label: "Fully Settled" },
  { value: "credit_review", label: "Credit Review" },
  { value: "no_transactions", label: "No Transactions" },
];

export function getAvailableSortOptions(
  role: CustomerUserRole,
): SortOptionMeta[] {
  if (role === "owner") return [...CUSTOMER_SORT_OPTIONS];
  return CUSTOMER_SORT_OPTIONS.filter((opt) => !opt.ownerOnly);
}

export function resolveEffectiveSort(
  sort: CustomerSortOption,
  role: CustomerUserRole,
): CustomerSortOption {
  const allowed = getAvailableSortOptions(role);
  return allowed.some((opt) => opt.value === sort) ? sort : "name_asc";
}

export function resolveEffectiveBalanceFilter(
  balance: CustomerBalanceFilter,
  role: CustomerUserRole,
): CustomerBalanceFilter {
  return role === "owner" ? balance : "all";
}

const nameCollator = new Intl.Collator("en", { sensitivity: "base" });

export function filterAndSortCustomers(
  items: readonly CustomerViewItem[],
  state: CustomerFilterState,
  role: CustomerUserRole,
): CustomerViewItem[] {
  const effectiveBalance = resolveEffectiveBalanceFilter(state.balance, role);
  const effectiveSort = resolveEffectiveSort(state.sort, role);

  const filtered = items.filter((item) => {
    const c = item.customer;
    if (state.status !== "all" && c.status !== state.status) {
      return false;
    }
    if (state.type !== "all" && c.customerType !== state.type) {
      return false;
    }
    if (effectiveBalance !== "all") {
      if (
        !item.financial ||
        item.financial.balanceStatus !== effectiveBalance
      ) {
        return false;
      }
    }
    if (
      state.query.trim().length > 0 &&
      !matchesCustomerQuery(item, state.query)
    ) {
      return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    switch (effectiveSort) {
      case "name_desc": {
        const cmp = nameCollator.compare(b.displayName, a.displayName);
        return cmp !== 0
          ? cmp
          : nameCollator.compare(a.customer.reference, b.customer.reference);
      }
      case "recently_added": {
        const ta = Date.parse(a.customer.createdAt) || 0;
        const tb = Date.parse(b.customer.createdAt) || 0;
        return tb !== ta
          ? tb - ta
          : nameCollator.compare(a.displayName, b.displayName);
      }
      case "recently_purchased": {
        const ta = a.financial?.lastPurchaseAt
          ? Date.parse(a.financial.lastPurchaseAt)
          : -Infinity;
        const tb = b.financial?.lastPurchaseAt
          ? Date.parse(b.financial.lastPurchaseAt)
          : -Infinity;
        if (ta !== tb) return tb - ta; // missing dates stay LAST
        return nameCollator.compare(a.displayName, b.displayName);
      }
      case "highest_outstanding": {
        const ba = a.financial?.outstandingPaise ?? 0;
        const bb = b.financial?.outstandingPaise ?? 0;
        if (ba !== bb) return bb - ba;
        return nameCollator.compare(a.displayName, b.displayName);
      }
      case "lowest_outstanding": {
        const aHasTx = Boolean(a.financial?.hasTransactions);
        const bHasTx = Boolean(b.financial?.hasTransactions);
        if (aHasTx !== bHasTx) return aHasTx ? -1 : 1; // no-transaction items stay LAST
        const ba = a.financial?.outstandingPaise ?? 0;
        const bb = b.financial?.outstandingPaise ?? 0;
        if (ba !== bb) return ba - bb;
        return nameCollator.compare(a.displayName, b.displayName);
      }
      case "name_asc":
      default: {
        const cmp = nameCollator.compare(a.displayName, b.displayName);
        return cmp !== 0
          ? cmp
          : nameCollator.compare(a.customer.reference, b.customer.reference);
      }
    }
  });

  return filtered;
}

export function countActiveCustomerFilters(
  state: CustomerFilterState,
  role: CustomerUserRole,
): number {
  let count = 0;
  if (state.type !== "all") count += 1;
  if (state.status !== "active") count += 1;
  if (role === "owner" && state.balance !== "all") count += 1;
  if (resolveEffectiveSort(state.sort, role) !== "name_asc") count += 1;
  return count;
}
