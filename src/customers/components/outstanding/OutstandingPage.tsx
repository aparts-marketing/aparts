import {
  AlertTriangle,
  Banknote,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Button, SearchInput } from "../../../design-system";
import { BottomSheet } from "../../../layout";
import {
  DEBT_AGE_BUCKETS,
  type DebtAgeBucketId,
  type DebtAgingReport,
} from "../../services/customerAgingService";
import type { CollectionPeriodTotals } from "../../services/customerCollectionsService";
import type { ReconciliationReport } from "../../services/customerReconciliationService";
import { matchesCustomerQuery } from "../../services/customerSearchService";
import type {
  CustomerDetailsFinancials,
  CustomerDetailsTab,
} from "../../types/customerLedgerTypes";
import type { CustomerRecord, CustomerType } from "../../types/customerTypes";
import {
  formatCustomerDate,
  formatCustomerRupees,
  getCustomerDisplayName,
  MASKED_CUSTOMER_AMOUNT,
} from "../../utils/customerFormatters";
import { formatIndianPhoneDisplay } from "../../utils/phoneValidation";
import { CustomerTypeBadge } from "../CustomerTypeBadge";

export interface OutstandingFilterState {
  query: string;
  type: "all" | CustomerType;
  minRupees: string;
  maxRupees: string;
  ageBucket: "all" | DebtAgeBucketId;
  location: string;
  openingDueOnly: boolean;
  partiallyPaidOnly: boolean;
  unpaidOnly: boolean;
  noPaymentsOnly: boolean;
  includeArchived: boolean;
  archivedOnly: boolean;
  sort:
    | "highest_outstanding"
    | "lowest_outstanding"
    | "oldest_outstanding"
    | "latest_payment"
    | "name_asc"
    | "most_unsettled_bills";
}

export const DEFAULT_OUTSTANDING_FILTERS: OutstandingFilterState = {
  query: "",
  type: "all",
  minRupees: "",
  maxRupees: "",
  ageBucket: "all",
  location: "",
  openingDueOnly: false,
  partiallyPaidOnly: false,
  unpaidOnly: false,
  noPaymentsOnly: false,
  includeArchived: true,
  archivedOnly: false,
  sort: "highest_outstanding",
};

interface OutstandingRow {
  customer: CustomerRecord;
  displayName: string;
  financials: CustomerDetailsFinancials;
  oldestDays: number;
  billNumbers: string[];
  hasPartiallyPaidBill: boolean;
  hasUnpaidBill: boolean;
  bucketIds: Set<DebtAgeBucketId>;
}

export interface OutstandingPageProps {
  customers: readonly CustomerRecord[];
  financialsByAccount: ReadonlyMap<string, CustomerDetailsFinancials>;
  agingReport: DebtAgingReport;
  reconciliation: ReconciliationReport;
  todayCollections: CollectionPeriodTotals;
  monthCollections: CollectionPeriodTotals;
  hideAmounts?: boolean;
  filters: OutstandingFilterState;
  onChangeFilters: (next: OutstandingFilterState) => void;
  onOpenCustomer: (customer: CustomerRecord, tab?: CustomerDetailsTab) => void;
  onReceivePayment: (accountId: string | null) => void;
}

const SORT_LABELS: Record<OutstandingFilterState["sort"], string> = {
  highest_outstanding: "Highest Outstanding",
  lowest_outstanding: "Lowest Outstanding",
  oldest_outstanding: "Oldest Outstanding",
  latest_payment: "Latest Payment",
  name_asc: "Name A–Z",
  most_unsettled_bills: "Most Unsettled Bills",
};

export function OutstandingPage({
  customers,
  financialsByAccount,
  agingReport,
  reconciliation,
  todayCollections,
  monthCollections,
  hideAmounts = false,
  filters,
  onChangeFilters,
  onOpenCustomer,
  onReceivePayment,
}: OutstandingPageProps) {
  const [agingExpanded, setAgingExpanded] = useState(true);
  const [selectedBucketId, setSelectedBucketId] =
    useState<DebtAgeBucketId | null>(null);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  const money = (paise: number) =>
    hideAmounts ? MASKED_CUSTOMER_AMOUNT : formatCustomerRupees(paise);

  // Build map of bucket IDs per customer from aging report
  const bucketIdsByAccount = useMemo(() => {
    const map = new Map<string, Set<DebtAgeBucketId>>();
    for (const bucket of agingReport.buckets) {
      for (const group of bucket.customerGroups) {
        let set = map.get(group.accountId);
        if (!set) {
          set = new Set();
          map.set(group.accountId, set);
        }
        set.add(bucket.id);
      }
    }
    return map;
  }, [agingReport]);

  const allOutstandingRows = useMemo<OutstandingRow[]>(() => {
    const rows: OutstandingRow[] = [];
    for (const customer of customers) {
      const fin = financialsByAccount.get(customer.accountId);
      if (!fin || fin.outstandingPaise <= 0) continue;
      const unsettledBills = fin.bills.filter(
        (b) => b.status === "posted" && b.remainingBalancePaise > 0,
      );
      const oldestDays = fin.outstandingItems.reduce(
        (max, d) => (d.daysOutstanding > max ? d.daysOutstanding : max),
        0,
      );
      rows.push({
        customer,
        displayName: getCustomerDisplayName(customer),
        financials: fin,
        oldestDays,
        billNumbers: unsettledBills.map((b) => b.billNumber.toLowerCase()),
        hasPartiallyPaidBill: unsettledBills.some(
          (b) => b.paymentStatus === "partially_paid",
        ),
        hasUnpaidBill: unsettledBills.some((b) => b.paymentStatus === "unpaid"),
        bucketIds: bucketIdsByAccount.get(customer.accountId) ?? new Set(),
      });
    }
    return rows;
  }, [customers, financialsByAccount, bucketIdsByAccount]);

  const globalTotals = useMemo(() => {
    let totalOutstandingPaise = 0;
    let unsettledBills = 0;
    let remainingOpeningDuesPaise = 0;
    const locations = new Set<string>();
    for (const r of allOutstandingRows) {
      totalOutstandingPaise += r.financials.outstandingPaise;
      unsettledBills += r.financials.outstandingBillCount;
      remainingOpeningDuesPaise += r.financials.remainingOpeningDuePaise;
      if (r.customer.location) locations.add(r.customer.location);
    }
    return {
      totalOutstandingPaise,
      customerCount: allOutstandingRows.length,
      unsettledBills,
      remainingOpeningDuesPaise,
      locations: Array.from(locations).sort(),
    };
  }, [allOutstandingRows]);

  const filteredRows = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    const minPaise =
      filters.minRupees.trim() !== "" &&
      !Number.isNaN(Number(filters.minRupees))
        ? Math.round(Number(filters.minRupees) * 100)
        : null;
    const maxPaise =
      filters.maxRupees.trim() !== "" &&
      !Number.isNaN(Number(filters.maxRupees))
        ? Math.round(Number(filters.maxRupees) * 100)
        : null;

    const list = allOutstandingRows.filter((row) => {
      if (filters.archivedOnly && row.customer.status !== "archived") {
        return false;
      }
      if (!filters.includeArchived && row.customer.status === "archived") {
        return false;
      }
      if (
        filters.type !== "all" &&
        row.customer.customerType !== filters.type
      ) {
        return false;
      }
      if (filters.location && row.customer.location !== filters.location) {
        return false;
      }
      if (minPaise !== null && row.financials.outstandingPaise < minPaise) {
        return false;
      }
      if (maxPaise !== null && row.financials.outstandingPaise > maxPaise) {
        return false;
      }
      if (
        filters.ageBucket !== "all" &&
        !row.bucketIds.has(filters.ageBucket)
      ) {
        return false;
      }
      if (
        filters.openingDueOnly &&
        row.financials.remainingOpeningDuePaise <= 0
      ) {
        return false;
      }
      if (filters.partiallyPaidOnly && !row.hasPartiallyPaidBill) {
        return false;
      }
      if (filters.unpaidOnly && !row.hasUnpaidBill) {
        return false;
      }
      if (filters.noPaymentsOnly && row.financials.totalReceivedPaise > 0) {
        return false;
      }
      if (q) {
        const customerMatch = matchesCustomerQuery(
          {
            customer: row.customer,
            displayName: row.displayName,
            financial: null,
          },
          filters.query,
        );
        const billMatch = row.billNumbers.some((bn) => bn.includes(q));
        if (!customerMatch && !billMatch) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      switch (filters.sort) {
        case "lowest_outstanding":
          return (
            a.financials.outstandingPaise - b.financials.outstandingPaise ||
            a.displayName.localeCompare(b.displayName)
          );
        case "oldest_outstanding": {
          const ad = a.financials.oldestOutstandingDate ?? "9999-99-99";
          const bd = b.financials.oldestOutstandingDate ?? "9999-99-99";
          return (
            ad.localeCompare(bd) || a.displayName.localeCompare(b.displayName)
          );
        }
        case "latest_payment": {
          const ap = a.financials.lastPaymentAt ?? "";
          const bp = b.financials.lastPaymentAt ?? "";
          return (
            bp.localeCompare(ap) || a.displayName.localeCompare(b.displayName)
          );
        }
        case "name_asc":
          return a.displayName.localeCompare(b.displayName);
        case "most_unsettled_bills":
          return (
            b.financials.outstandingBillCount -
              a.financials.outstandingBillCount ||
            b.financials.outstandingPaise - a.financials.outstandingPaise
          );
        case "highest_outstanding":
        default:
          return (
            b.financials.outstandingPaise - a.financials.outstandingPaise ||
            a.displayName.localeCompare(b.displayName)
          );
      }
    });

    return list;
  }, [allOutstandingRows, filters]);

  const matchingSubtotalPaise = useMemo(
    () =>
      filteredRows.reduce((sum, r) => sum + r.financials.outstandingPaise, 0),
    [filteredRows],
  );

  const activeChips: Array<{ key: string; label: string; clear: () => void }> =
    [];
  if (filters.type !== "all") {
    activeChips.push({
      key: "type",
      label: filters.type === "wholesale" ? "Wholesale" : "Retail",
      clear: () => onChangeFilters({ ...filters, type: "all" }),
    });
  }
  if (filters.ageBucket !== "all") {
    const label =
      DEBT_AGE_BUCKETS.find((b) => b.id === filters.ageBucket)?.label ??
      filters.ageBucket;
    activeChips.push({
      key: "age",
      label: `Age: ${label}`,
      clear: () => onChangeFilters({ ...filters, ageBucket: "all" }),
    });
  }
  if (filters.location) {
    activeChips.push({
      key: "loc",
      label: filters.location,
      clear: () => onChangeFilters({ ...filters, location: "" }),
    });
  }
  if (filters.minRupees.trim()) {
    activeChips.push({
      key: "min",
      label: hideAmounts ? "Min set" : `Min ₹${filters.minRupees}`,
      clear: () => onChangeFilters({ ...filters, minRupees: "" }),
    });
  }
  if (filters.maxRupees.trim()) {
    activeChips.push({
      key: "max",
      label: hideAmounts ? "Max set" : `Max ₹${filters.maxRupees}`,
      clear: () => onChangeFilters({ ...filters, maxRupees: "" }),
    });
  }
  if (filters.openingDueOnly) {
    activeChips.push({
      key: "ob",
      label: "Opening dues pending",
      clear: () => onChangeFilters({ ...filters, openingDueOnly: false }),
    });
  }
  if (filters.partiallyPaidOnly) {
    activeChips.push({
      key: "part",
      label: "Partially paid bills",
      clear: () => onChangeFilters({ ...filters, partiallyPaidOnly: false }),
    });
  }
  if (filters.unpaidOnly) {
    activeChips.push({
      key: "unpaid",
      label: "Unpaid bills",
      clear: () => onChangeFilters({ ...filters, unpaidOnly: false }),
    });
  }
  if (filters.noPaymentsOnly) {
    activeChips.push({
      key: "nopay",
      label: "No payments received",
      clear: () => onChangeFilters({ ...filters, noPaymentsOnly: false }),
    });
  }
  if (filters.archivedOnly) {
    activeChips.push({
      key: "archonly",
      label: "Archived with dues",
      clear: () => onChangeFilters({ ...filters, archivedOnly: false }),
    });
  } else if (!filters.includeArchived) {
    activeChips.push({
      key: "no-arch",
      label: "Active only",
      clear: () => onChangeFilters({ ...filters, includeArchived: true }),
    });
  }

  const hasAnyFilter =
    activeChips.length > 0 || filters.query.trim().length > 0;
  const selectedBucket = selectedBucketId
    ? (agingReport.buckets.find((b) => b.id === selectedBucketId) ?? null)
    : null;

  return (
    <div
      data-testid="outstanding-page"
      className="mx-auto flex w-full max-w-6xl flex-col gap-3.5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold leading-7 tracking-[-0.025em] text-fg-primary sm:text-[24px]">
            Outstanding
          </h1>
          <p className="text-[13px] text-fg-secondary">
            Track pending customer receivables and oldest unsettled dues
          </p>
        </div>

        <Button
          variant="primary"
          data-testid="outstanding-receive-payment"
          leadingIcon={<Banknote aria-hidden="true" />}
          onClick={() => onReceivePayment(null)}
          className="shrink-0"
        >
          Receive Payment
        </Button>
      </div>

      {/* Reconciliation Warning (if any account inconsistency exists) */}
      {!reconciliation.ok && (
        <div
          role="alert"
          data-testid="reconciliation-warning-banner"
          className="flex items-start gap-2.5 rounded-lg border border-error-border bg-error-soft p-3 text-[13px] text-error-text"
        >
          <AlertTriangle
            size={18}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="font-semibold">
              Account reconciliation warning ({reconciliation.issues.length})
            </p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[12px]">
              {reconciliation.issues.slice(0, 4).map((iss, idx) => (
                <li key={`${iss.code}-${iss.recordReference ?? idx}`}>
                  {iss.message}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Compact Summary Strip */}
      <section className="rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs sm:p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-edge-subtle pb-3">
          <div>
            <p className="text-[12px] font-semibold text-fg-secondary">
              Total Outstanding
            </p>
            <p
              data-testid="outstanding-total-amount"
              className="ds-numeric text-[26px] font-bold leading-8 tracking-[-0.02em] text-warning-text"
            >
              {money(globalTotals.totalOutstandingPaise)}
            </p>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-fg-secondary">
            <span>
              Today:{" "}
              <strong
                data-testid="outstanding-today-collections"
                className="ds-numeric text-success-text"
              >
                {money(todayCollections.totalPaise)}
              </strong>
            </span>
            <span>
              This Month:{" "}
              <strong
                data-testid="outstanding-month-collections"
                className="ds-numeric text-fg-primary"
              >
                {money(monthCollections.totalPaise)}
              </strong>
            </span>
          </div>
        </div>

        <dl className="mt-3 grid grid-cols-3 gap-2.5 text-[12px] sm:gap-4">
          <div>
            <dt className="text-fg-muted">Customers with Dues</dt>
            <dd
              data-testid="outstanding-customer-count"
              className="ds-numeric mt-0.5 text-[16px] font-bold text-fg-primary"
            >
              {globalTotals.customerCount}
            </dd>
          </div>
          <div>
            <dt className="text-fg-muted">Unsettled Bills</dt>
            <dd
              data-testid="outstanding-bill-count"
              className="ds-numeric mt-0.5 text-[16px] font-bold text-fg-primary"
            >
              {globalTotals.unsettledBills}
            </dd>
          </div>
          <div>
            <dt className="text-fg-muted">Opening Dues</dt>
            <dd
              data-testid="outstanding-opening-dues"
              className="ds-numeric mt-0.5 text-[16px] font-bold text-fg-primary"
            >
              {money(globalTotals.remainingOpeningDuesPaise)}
            </dd>
          </div>
        </dl>
      </section>

      {/* Expandable Debt Aging Section */}
      <section className="overflow-hidden rounded-xl border border-edge-subtle bg-surface shadow-xs">
        <button
          type="button"
          aria-expanded={agingExpanded}
          data-testid="toggle-debt-aging"
          onClick={() => setAgingExpanded((v) => !v)}
          className="ds-focus-ring flex min-h-touch w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-surface-subtle"
        >
          <div>
            <span className="text-[14px] font-semibold text-fg-primary">
              Outstanding by Age
            </span>
            <span className="ml-2 text-[12px] text-fg-muted">
              Per individual debt entry
            </span>
          </div>
          <ChevronDown
            size={18}
            className={
              agingExpanded
                ? "rotate-180 text-fg-secondary transition-transform"
                : "text-fg-secondary transition-transform"
            }
            aria-hidden="true"
          />
        </button>

        {agingExpanded && (
          <div className="border-t border-edge-subtle">
            <ul className="divide-y divide-edge-subtle">
              {agingReport.buckets.map((bucket) => (
                <li key={bucket.id}>
                  <button
                    type="button"
                    data-testid={`aging-bucket-${bucket.id}`}
                    onClick={() =>
                      bucket.debtCount > 0 && setSelectedBucketId(bucket.id)
                    }
                    className="ds-focus-ring flex min-h-touch w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-surface-subtle disabled:opacity-60"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-medium text-fg-primary">
                        {bucket.label}
                      </span>
                      <span className="ds-numeric text-[11px] text-fg-muted">
                        ({bucket.debtCount}{" "}
                        {bucket.debtCount === 1 ? "debt" : "debts"})
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span
                        data-testid={`aging-bucket-amount-${bucket.id}`}
                        className="ds-numeric text-[14px] font-semibold text-fg-primary"
                      >
                        {money(bucket.totalPaise)}
                      </span>
                      {bucket.debtCount > 0 && (
                        <ChevronRight
                          size={16}
                          className="text-fg-muted"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  </button>
                </li>
              ))}
              <li className="flex items-center justify-between bg-surface-subtle px-3.5 py-2.5 text-[13px] font-bold">
                <span className="text-fg-primary">Total</span>
                <span
                  data-testid="aging-total-amount"
                  className="ds-numeric text-warning-text"
                >
                  {money(agingReport.totalPaise)}
                </span>
              </li>
            </ul>
          </div>
        )}
      </section>

      {/* Search, Filter & Sort Controls */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchInput
            value={filters.query}
            onChange={(query) => onChangeFilters({ ...filters, query })}
            placeholder="Search customer, phone, location, or bill #"
            aria-label="Search outstanding customers"
            data-testid="outstanding-search-input"
            className="min-w-0 flex-1"
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="outstanding-filter-button"
              onClick={() => setFilterSheetOpen(true)}
              className="ds-focus-ring inline-flex min-h-touch flex-1 items-center justify-center gap-1.5 rounded-md border border-edge-default bg-surface px-3 text-[13px] font-semibold text-fg-primary hover:bg-surface-subtle sm:flex-none"
            >
              <SlidersHorizontal size={16} aria-hidden="true" />
              <span>Filter</span>
              {activeChips.length > 0 && (
                <span className="ds-numeric inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-primary px-1 text-[11px] font-bold text-fg-inverse">
                  {activeChips.length}
                </span>
              )}
            </button>

            <select
              aria-label="Sort outstanding customers"
              data-testid="outstanding-sort-select"
              value={filters.sort}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  sort: e.target.value as OutstandingFilterState["sort"],
                })
              }
              className="min-h-touch flex-1 rounded-md border border-edge-default bg-surface px-2.5 text-[13px] font-medium text-fg-primary sm:flex-none"
            >
              {(
                Object.keys(SORT_LABELS) as OutstandingFilterState["sort"][]
              ).map((key) => (
                <option key={key} value={key}>
                  {SORT_LABELS[key]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Active Filter Chips */}
        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.clear}
                className="ds-focus-ring inline-flex min-h-[34px] items-center gap-1 rounded-full border border-brand-primary-border bg-brand-primary-soft/65 px-2.5 text-[12px] font-semibold text-fg-brand"
              >
                <span>{chip.label}</span>
                <X size={13} aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              data-testid="outstanding-clear-filters"
              onClick={() => onChangeFilters(DEFAULT_OUTSTANDING_FILTERS)}
              className="ds-focus-ring inline-flex min-h-[34px] items-center gap-1 rounded-full px-2.5 text-[12px] font-semibold text-fg-secondary hover:bg-surface-subtle"
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>Clear All</span>
            </button>
          </div>
        )}

        {/* Matching Count & Subtotal (strictly separate from global totals) */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-fg-muted">
          <span data-testid="outstanding-matching-count" className="ds-numeric">
            {filteredRows.length}{" "}
            {filteredRows.length === 1 ? "customer" : "customers"} with dues
            {hasAnyFilter ? " (filtered)" : ""}
          </span>
          {hasAnyFilter && (
            <span className="ds-numeric font-semibold text-fg-primary">
              Matching Subtotal: {money(matchingSubtotalPaise)}
            </span>
          )}
        </div>
      </div>

      {/* Outstanding Customer List / Table */}
      {filteredRows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-edge-default bg-surface-subtle px-4 py-10 text-center text-[13px] text-fg-secondary">
          <p className="font-semibold text-fg-primary">
            {allOutstandingRows.length === 0
              ? "All customers are fully settled."
              : "No customers match your filters."}
          </p>
          {hasAnyFilter && (
            <Button
              variant="outline"
              className="mt-3"
              onClick={() => onChangeFilters(DEFAULT_OUTSTANDING_FILTERS)}
            >
              Clear All Filters
            </Button>
          )}
        </div>
      ) : (
        <>
          {/* Mobile / Tablet Compact Cards */}
          <ul
            data-testid="outstanding-mobile-list"
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:hidden"
          >
            {filteredRows.map((row) => {
              const isBlocked = reconciliation.inconsistentAccountIds.has(
                row.customer.accountId,
              );
              return (
                <li
                  key={row.customer.accountId}
                  data-testid={`outstanding-card-${row.customer.reference}`}
                  className="flex flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenCustomer(row.customer, "overview")}
                        className="ds-focus-ring rounded text-left text-[14px] font-bold leading-5 text-fg-primary hover:text-fg-brand"
                      >
                        {row.displayName}
                      </button>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <CustomerTypeBadge type={row.customer.customerType} />
                        {row.customer.status === "archived" && (
                          <span className="rounded-full border border-neutral-border bg-neutral-soft px-2 py-0.5 text-[10px] font-semibold text-neutral-text">
                            Archived
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[12px] text-fg-muted">
                        {[
                          row.customer.location,
                          row.customer.primaryPhone
                            ? formatIndianPhoneDisplay(
                                row.customer.primaryPhone,
                              )
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="ds-numeric text-[16px] font-bold text-warning-text">
                        {money(row.financials.outstandingPaise)}
                      </p>
                      <p className="ds-numeric text-[11px] text-fg-muted">
                        {row.oldestDays}d oldest
                      </p>
                    </div>
                  </div>

                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1 border-t border-edge-subtle pt-2 text-[11px] text-fg-secondary">
                    <div>
                      <dt className="text-fg-muted">Open Bills</dt>
                      <dd className="ds-numeric font-semibold text-fg-primary">
                        {row.financials.outstandingBillCount}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-fg-muted">Opening Dues Left</dt>
                      <dd className="ds-numeric font-semibold text-fg-primary">
                        {money(row.financials.remainingOpeningDuePaise)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-fg-muted">Oldest Due</dt>
                      <dd className="ds-numeric font-medium">
                        {formatCustomerDate(
                          row.financials.oldestOutstandingDate,
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-fg-muted">Last Payment</dt>
                      <dd className="ds-numeric font-medium">
                        {formatCustomerDate(row.financials.lastPaymentAt)}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap items-center gap-1.5 border-t border-edge-subtle pt-2">
                    <Button
                      variant="primary"
                      disabled={isBlocked}
                      data-testid={`outstanding-pay-${row.customer.reference}`}
                      onClick={() => onReceivePayment(row.customer.accountId)}
                      className="flex-1"
                    >
                      Receive Payment
                    </Button>
                    <button
                      type="button"
                      onClick={() => onOpenCustomer(row.customer, "bills")}
                      className="ds-focus-ring inline-flex min-h-touch items-center rounded-md border border-edge-default px-2.5 text-[12px] font-semibold text-fg-secondary hover:bg-surface-subtle"
                    >
                      Bills
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenCustomer(row.customer, "ledger")}
                      className="ds-focus-ring inline-flex min-h-touch items-center rounded-md border border-edge-default px-2.5 text-[12px] font-semibold text-fg-secondary hover:bg-surface-subtle"
                    >
                      Ledger
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Desktop Aligned Table */}
          <div
            data-testid="outstanding-desktop-table"
            className="hidden overflow-x-auto rounded-xl border border-edge-subtle bg-surface shadow-xs lg:block"
          >
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-edge-subtle bg-surface-subtle text-[12px] font-semibold text-fg-secondary">
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-3 py-3">Location</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">
                    Outstanding
                  </th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">
                    Open Bills
                  </th>
                  <th className="px-3 py-3 whitespace-nowrap">Oldest Due</th>
                  <th className="px-3 py-3 whitespace-nowrap">Last Payment</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge-subtle">
                {filteredRows.map((row) => {
                  const isBlocked = reconciliation.inconsistentAccountIds.has(
                    row.customer.accountId,
                  );
                  return (
                    <tr
                      key={row.customer.accountId}
                      data-testid={`outstanding-row-${row.customer.reference}`}
                      className="hover:bg-surface-subtle/60"
                    >
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenCustomer(row.customer, "overview")
                          }
                          className="ds-focus-ring rounded text-left font-semibold text-fg-primary hover:text-fg-brand"
                        >
                          {row.displayName}
                        </button>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <span className="ds-numeric text-[11px] text-fg-muted">
                            {row.customer.reference}
                          </span>
                          <CustomerTypeBadge type={row.customer.customerType} />
                          {row.customer.status === "archived" && (
                            <span className="rounded-full border border-neutral-border bg-neutral-soft px-1.5 py-0.5 text-[10px] font-semibold text-neutral-text">
                              Archived
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-fg-secondary">
                        {row.customer.location || "—"}
                      </td>
                      <td className="ds-numeric px-3 py-3 text-right font-bold text-warning-text">
                        {money(row.financials.outstandingPaise)}
                        {row.financials.remainingOpeningDuePaise > 0 && (
                          <div className="text-[11px] font-normal text-fg-muted">
                            OB: {money(row.financials.remainingOpeningDuePaise)}
                          </div>
                        )}
                      </td>
                      <td className="ds-numeric px-3 py-3 text-right font-medium text-fg-primary">
                        {row.financials.outstandingBillCount}
                      </td>
                      <td className="ds-numeric px-3 py-3 whitespace-nowrap text-fg-secondary">
                        {formatCustomerDate(
                          row.financials.oldestOutstandingDate,
                        )}
                        <span className="ml-1 text-[11px] text-fg-muted">
                          ({row.oldestDays}d)
                        </span>
                      </td>
                      <td className="ds-numeric px-3 py-3 whitespace-nowrap text-fg-secondary">
                        {formatCustomerDate(row.financials.lastPaymentAt)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBlocked}
                            onClick={() =>
                              onReceivePayment(row.customer.accountId)
                            }
                            className="ds-focus-ring inline-flex min-h-[36px] items-center rounded-md bg-brand-primary px-2.5 text-[12px] font-semibold text-fg-inverse hover:opacity-95 disabled:opacity-50"
                          >
                            Pay
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenCustomer(row.customer, "bills")
                            }
                            className="ds-focus-ring inline-flex min-h-[36px] items-center rounded-md border border-edge-default px-2 text-[12px] font-medium text-fg-secondary hover:bg-surface-subtle"
                          >
                            Bills
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenCustomer(row.customer, "ledger")
                            }
                            className="ds-focus-ring inline-flex min-h-[36px] items-center rounded-md border border-edge-default px-2 text-[12px] font-medium text-fg-secondary hover:bg-surface-subtle"
                          >
                            Ledger
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Aging Bucket Drilldown Sheet */}
      <BottomSheet
        open={Boolean(selectedBucket)}
        title={
          selectedBucket ? `${selectedBucket.label} Debts` : "Debts by Age"
        }
        onClose={() => setSelectedBucketId(null)}
      >
        {selectedBucket && (
          <div
            data-testid="aging-drilldown-sheet"
            className="flex max-h-[75dvh] flex-col gap-3 overflow-y-auto pr-0.5 text-[13px]"
          >
            <div className="flex items-center justify-between rounded-lg border border-edge-subtle bg-surface-subtle p-3">
              <span className="font-medium text-fg-secondary">
                Bucket Total ({selectedBucket.debtCount} debts)
              </span>
              <span className="ds-numeric text-[16px] font-bold text-warning-text">
                {money(selectedBucket.totalPaise)}
              </span>
            </div>

            <ul className="flex flex-col gap-2.5">
              {selectedBucket.customerGroups.map((grp) => (
                <li
                  key={grp.accountId}
                  className="rounded-lg border border-edge-subtle bg-surface p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-fg-primary">
                        {grp.customerName}
                      </p>
                      <p className="text-[11px] text-fg-muted">
                        {grp.customerReference}
                        {grp.location ? ` · ${grp.location}` : ""}
                        {grp.customerStatus === "archived" ? " · Archived" : ""}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="ds-numeric font-bold text-warning-text">
                        {money(grp.matchingAmountPaise)}
                      </p>
                      <p className="ds-numeric text-[11px] text-fg-muted">
                        Total Due: {money(grp.fullCustomerOutstandingPaise)}
                      </p>
                    </div>
                  </div>
                  <ul className="mt-2 divide-y divide-edge-subtle border-t border-edge-subtle pt-1 text-[12px]">
                    {grp.debts.map((d) => (
                      <li
                        key={`${d.targetType}-${d.targetId}`}
                        className="flex items-center justify-between py-1"
                      >
                        <span className="text-fg-secondary">
                          {d.reference} · {d.daysAge}d
                        </span>
                        <span className="ds-numeric font-semibold text-fg-primary">
                          {money(d.remainingPaise)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        )}
      </BottomSheet>

      {/* Filters Sheet */}
      <BottomSheet
        open={filterSheetOpen}
        title="Filter Outstanding"
        onClose={() => setFilterSheetOpen(false)}
      >
        <div className="flex max-h-[75dvh] flex-col gap-3.5 overflow-y-auto pr-0.5 text-[13px]">
          <div>
            <span className="text-[12px] font-semibold text-fg-secondary">
              Customer Type
            </span>
            <div className="mt-1.5 flex gap-2">
              {(
                [
                  ["all", "All"],
                  ["wholesale", "Wholesale"],
                  ["retail", "Retail"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={filters.type === val}
                  onClick={() => onChangeFilters({ ...filters, type: val })}
                  className={[
                    "ds-focus-ring min-h-touch flex-1 rounded-md border text-[13px] font-semibold",
                    filters.type === val
                      ? "border-brand-primary bg-brand-primary text-fg-inverse"
                      : "border-edge-default bg-surface text-fg-secondary",
                  ].join(" ")}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex flex-col gap-1 text-[12px] font-semibold text-fg-secondary">
            Debt Age
            <select
              value={filters.ageBucket}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  ageBucket: e.target.value as "all" | DebtAgeBucketId,
                })
              }
              className="min-h-touch rounded-md border border-edge-default bg-surface px-3 text-[13px] text-fg-primary"
            >
              <option value="all">All Ages</option>
              {DEBT_AGE_BUCKETS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-[12px] font-semibold text-fg-secondary">
            Location
            <select
              value={filters.location}
              onChange={(e) =>
                onChangeFilters({ ...filters, location: e.target.value })
              }
              className="min-h-touch rounded-md border border-edge-default bg-surface px-3 text-[13px] text-fg-primary"
            >
              <option value="">All Locations</option>
              {globalTotals.locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-[12px] font-semibold text-fg-secondary">
              Min Amount (₹)
              <input
                type="number"
                min="0"
                inputMode="decimal"
                value={filters.minRupees}
                onChange={(e) =>
                  onChangeFilters({ ...filters, minRupees: e.target.value })
                }
                placeholder="0"
                className="min-h-touch rounded-md border border-edge-default bg-surface px-3 text-[13px] text-fg-primary"
              />
            </label>
            <label className="flex flex-col gap-1 text-[12px] font-semibold text-fg-secondary">
              Max Amount (₹)
              <input
                type="number"
                min="0"
                inputMode="decimal"
                value={filters.maxRupees}
                onChange={(e) =>
                  onChangeFilters({ ...filters, maxRupees: e.target.value })
                }
                placeholder="Any"
                className="min-h-touch rounded-md border border-edge-default bg-surface px-3 text-[13px] text-fg-primary"
              />
            </label>
          </div>

          <div className="flex flex-col gap-2">
            {(
              [
                ["openingDueOnly", "Opening dues pending"],
                ["partiallyPaidOnly", "Partially paid bills"],
                ["unpaidOnly", "Completely unpaid bills"],
                ["noPaymentsOnly", "No payments received"],
                ["includeArchived", "Include archived customers with dues"],
                ["archivedOnly", "Archived customers with dues only"],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex min-h-[38px] cursor-pointer items-center gap-2.5 text-[13px] text-fg-primary"
              >
                <input
                  type="checkbox"
                  checked={filters[key]}
                  onChange={(e) =>
                    onChangeFilters({ ...filters, [key]: e.target.checked })
                  }
                  className="h-4 w-4 accent-brand-primary"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <div className="flex gap-2 pt-1">
            <Button
              variant="outline"
              fullWidth
              onClick={() => onChangeFilters(DEFAULT_OUTSTANDING_FILTERS)}
            >
              Clear All
            </Button>
            <Button
              variant="primary"
              fullWidth
              onClick={() => setFilterSheetOpen(false)}
            >
              Apply
            </Button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
