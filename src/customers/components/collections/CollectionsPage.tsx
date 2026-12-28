import { Banknote, Smartphone } from "lucide-react";
import { useMemo, useState } from "react";
import { Button, SearchInput } from "../../../design-system";
import {
  COLLECTION_DATE_PRESETS,
  computeCollectionsSummary,
  resolveCollectionDateRange,
  type CollectionDatePreset,
  type CollectionSortOption,
} from "../../services/customerCollectionsService";
import { matchesCustomerQuery } from "../../services/customerSearchService";
import type {
  CustomerDetailsTab,
  CustomerReceiptRecord,
  ReceiptPaymentMethod,
} from "../../types/customerLedgerTypes";
import type { CustomerRecord } from "../../types/customerTypes";
import {
  formatCustomerDate,
  formatCustomerRupees,
  getCustomerDisplayName,
  MASKED_CUSTOMER_AMOUNT,
} from "../../utils/customerFormatters";

export interface CollectionsFilterState {
  preset: CollectionDatePreset;
  customFrom: string;
  customTo: string;
  query: string;
  method: "all" | ReceiptPaymentMethod;
  sort: CollectionSortOption;
}

export const DEFAULT_COLLECTIONS_FILTERS: CollectionsFilterState = {
  preset: "this_month",
  customFrom: "",
  customTo: "",
  query: "",
  method: "all",
  sort: "latest",
};

export interface CollectionsPageProps {
  customers: readonly CustomerRecord[];
  receipts: readonly CustomerReceiptRecord[];
  hideAmounts?: boolean;
  filters: CollectionsFilterState;
  onChangeFilters: (next: CollectionsFilterState) => void;
  onOpenReceipt: (receipt: CustomerReceiptRecord) => void;
  onOpenCustomer: (customer: CustomerRecord, tab?: CustomerDetailsTab) => void;
  onReceivePayment: () => void;
}

/**
 * Owner-only Customer Debt Collections page.
 * Shows Daily Collection Summary (Cash/UPI/Total/Receipts/Unique Customers),
 * period summary, Indian FY date filters, and searchable collection receipts.
 * Strictly excludes immediate checkout sales receipts, drafts, failed, reversed,
 * and historical reference-only imports.
 */
export function CollectionsPage({
  customers,
  receipts,
  hideAmounts = false,
  filters,
  onChangeFilters,
  onOpenReceipt,
  onOpenCustomer,
  onReceivePayment,
}: CollectionsPageProps) {
  const [dailyFilterActive, setDailyFilterActive] = useState(false);

  const money = (paise: number) =>
    hideAmounts ? MASKED_CUSTOMER_AMOUNT : formatCustomerRupees(paise);

  const customerByAccount = useMemo(
    () => new Map(customers.map((c) => [c.accountId, c])),
    [customers],
  );

  const range = useMemo(
    () =>
      resolveCollectionDateRange(
        filters.preset,
        filters.customFrom,
        filters.customTo,
      ),
    [filters.preset, filters.customFrom, filters.customTo],
  );

  const summary = useMemo(
    () => computeCollectionsSummary(receipts, range.fromDate, range.toDate),
    [receipts, range.fromDate, range.toDate],
  );

  const filteredReceipts = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    const list = summary.eligibleReceipts.filter((rcp) => {
      if (filters.method !== "all" && rcp.method !== filters.method) {
        return false;
      }
      if (!q) return true;
      const refMatch = rcp.reference.toLowerCase().includes(q);
      const txMatch = (rcp.transactionReference ?? "")
        .toLowerCase()
        .includes(q);
      const customer = customerByAccount.get(rcp.accountId);
      const custMatch = customer
        ? matchesCustomerQuery(
            {
              customer,
              displayName: getCustomerDisplayName(customer),
              financial: null,
            },
            filters.query,
          )
        : (rcp.customerSnapshot?.displayName ?? "").toLowerCase().includes(q);
      return refMatch || txMatch || custMatch;
    });

    list.sort((a, b) => {
      switch (filters.sort) {
        case "oldest":
          return (
            (Date.parse(a.receivedAt) || 0) - (Date.parse(b.receivedAt) || 0)
          );
        case "highest_amount":
          return b.amountPaise - a.amountPaise;
        case "lowest_amount":
          return a.amountPaise - b.amountPaise;
        case "latest":
        default:
          return (
            (Date.parse(b.receivedAt) || 0) - (Date.parse(a.receivedAt) || 0)
          );
      }
    });

    return list;
  }, [
    summary.eligibleReceipts,
    filters.method,
    filters.query,
    filters.sort,
    customerByAccount,
  ]);

  function applyDailyMethodFilter(method: ReceiptPaymentMethod) {
    setDailyFilterActive(true);
    onChangeFilters({
      ...filters,
      preset: "today",
      method,
    });
  }

  return (
    <div
      data-testid="collections-page"
      className="mx-auto flex w-full max-w-6xl flex-col gap-3.5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold leading-7 tracking-[-0.025em] text-fg-primary sm:text-[24px]">
            Collections
          </h1>
          <p className="text-[13px] text-fg-secondary">
            Customer payments received against outstanding dues (separate from
            sales revenue)
          </p>
        </div>

        <Button
          variant="primary"
          data-testid="collections-receive-payment"
          leadingIcon={<Banknote aria-hidden="true" />}
          onClick={onReceivePayment}
          className="shrink-0"
        >
          Receive Payment
        </Button>
      </div>

      {/* Compact Daily Collection Breakdown */}
      <section
        data-testid="daily-collections-card"
        className="rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs sm:p-4"
      >
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[13px] font-semibold text-fg-secondary">
            Today&apos;s Collections
          </h2>
          <span
            data-testid="collections-today-total"
            className="ds-numeric text-[22px] font-bold text-success-text"
          >
            {money(summary.today.totalPaise)}
          </span>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            data-testid="daily-filter-cash"
            onClick={() => applyDailyMethodFilter("Cash")}
            className="ds-focus-ring flex min-h-touch items-center justify-between rounded-lg border border-edge-default bg-surface-subtle px-3 py-2 text-left hover:border-brand-primary-border"
          >
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-fg-secondary">
              <Banknote size={15} aria-hidden="true" />
              Cash
            </span>
            <span
              data-testid="collections-today-cash"
              className="ds-numeric text-[14px] font-bold text-fg-primary"
            >
              {money(summary.today.cashPaise)}
            </span>
          </button>

          <button
            type="button"
            data-testid="daily-filter-upi"
            onClick={() => applyDailyMethodFilter("UPI")}
            className="ds-focus-ring flex min-h-touch items-center justify-between rounded-lg border border-edge-default bg-surface-subtle px-3 py-2 text-left hover:border-brand-primary-border"
          >
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-fg-secondary">
              <Smartphone size={15} aria-hidden="true" />
              UPI
            </span>
            <span
              data-testid="collections-today-upi"
              className="ds-numeric text-[14px] font-bold text-fg-primary"
            >
              {money(summary.today.upiPaise)}
            </span>
          </button>
        </div>

        <p className="ds-numeric mt-2 text-[12px] text-fg-muted">
          Receipts:{" "}
          <strong className="text-fg-primary">
            {summary.today.receiptCount}
          </strong>{" "}
          · Unique Customers:{" "}
          <strong className="text-fg-primary">
            {summary.today.uniqueCustomerCount}
          </strong>
        </p>
      </section>

      {/* Selected Period Summary Strip */}
      <dl className="grid grid-cols-2 gap-2.5 rounded-xl border border-edge-subtle bg-surface p-3.5 text-[12px] sm:grid-cols-4">
        <div>
          <dt className="text-fg-muted">This Month</dt>
          <dd
            data-testid="collections-month-total"
            className="ds-numeric mt-0.5 text-[15px] font-bold text-fg-primary"
          >
            {money(summary.thisMonth.totalPaise)}
          </dd>
        </div>
        <div>
          <dt className="text-fg-muted">Period Cash</dt>
          <dd
            data-testid="collections-period-cash"
            className="ds-numeric mt-0.5 text-[15px] font-bold text-fg-primary"
          >
            {money(summary.period.cashPaise)}
          </dd>
        </div>
        <div>
          <dt className="text-fg-muted">Period UPI</dt>
          <dd
            data-testid="collections-period-upi"
            className="ds-numeric mt-0.5 text-[15px] font-bold text-fg-primary"
          >
            {money(summary.period.upiPaise)}
          </dd>
        </div>
        <div>
          <dt className="text-fg-muted">Receipts</dt>
          <dd
            data-testid="collections-period-count"
            className="ds-numeric mt-0.5 text-[15px] font-bold text-fg-primary"
          >
            {summary.period.receiptCount}
          </dd>
        </div>
      </dl>

      {/* Search, Date Preset, Method & Sort */}
      <div className="flex flex-col gap-2 rounded-xl border border-edge-subtle bg-surface p-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchInput
            value={filters.query}
            onChange={(query) => onChangeFilters({ ...filters, query })}
            placeholder="Search receipt #, customer, phone, or UPI ref"
            aria-label="Search collections"
            data-testid="collections-search-input"
            className="min-w-0 flex-1"
          />

          <select
            aria-label="Select collection date period"
            data-testid="collections-date-preset"
            value={filters.preset}
            onChange={(e) => {
              setDailyFilterActive(false);
              onChangeFilters({
                ...filters,
                preset: e.target.value as CollectionDatePreset,
              });
            }}
            className="min-h-touch rounded-md border border-edge-default bg-surface px-3 text-[13px] font-medium text-fg-primary"
          >
            {COLLECTION_DATE_PRESETS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        {filters.preset === "custom" && (
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-0.5 text-[11px] font-medium text-fg-muted">
              From Date
              <input
                type="date"
                value={filters.customFrom}
                onChange={(e) =>
                  onChangeFilters({ ...filters, customFrom: e.target.value })
                }
                className="min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-[11px] font-medium text-fg-muted">
              To Date
              <input
                type="date"
                value={filters.customTo}
                onChange={(e) =>
                  onChangeFilters({ ...filters, customTo: e.target.value })
                }
                className="min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
              />
            </label>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {(["all", "Cash", "UPI"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={filters.method === m}
                data-testid={`collections-filter-${m.toLowerCase()}`}
                onClick={() => {
                  setDailyFilterActive(false);
                  onChangeFilters({ ...filters, method: m });
                }}
                className={[
                  "ds-focus-ring inline-flex min-h-[38px] items-center rounded-full border px-3 text-[12px] font-semibold",
                  filters.method === m
                    ? "border-brand-primary bg-brand-primary text-fg-inverse"
                    : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle",
                ].join(" ")}
              >
                {m === "all" ? "All" : m}
              </button>
            ))}
          </div>

          <select
            aria-label="Sort collections"
            data-testid="collections-sort-select"
            value={filters.sort}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                sort: e.target.value as CollectionSortOption,
              })
            }
            className="min-h-[38px] rounded-md border border-edge-default bg-surface px-2.5 text-[12px] font-medium text-fg-primary"
          >
            <option value="latest">Latest First</option>
            <option value="oldest">Oldest First</option>
            <option value="highest_amount">Highest Amount</option>
            <option value="lowest_amount">Lowest Amount</option>
          </select>
        </div>

        {dailyFilterActive && (
          <p className="text-[11px] font-medium text-fg-brand">
            Showing today&apos;s {filters.method} collections.
          </p>
        )}
      </div>

      {/* Collection Transactions */}
      {filteredReceipts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-edge-default bg-surface-subtle px-4 py-10 text-center text-[13px] text-fg-secondary">
          No debt collection receipts match the selected period and filters.
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <ul
            data-testid="collections-mobile-list"
            className="flex flex-col gap-2 lg:hidden"
          >
            {filteredReceipts.map((rcp) => {
              const customer = customerByAccount.get(rcp.accountId);
              const custName = customer
                ? getCustomerDisplayName(customer)
                : (rcp.customerSnapshot?.displayName ?? "Customer");
              const allocCount = rcp.allocations.length;
              return (
                <li
                  key={rcp.id}
                  data-testid={`collection-card-${rcp.reference}`}
                >
                  <button
                    type="button"
                    onClick={() => onOpenReceipt(rcp)}
                    className="ds-focus-ring flex w-full flex-col gap-1.5 rounded-xl border border-edge-subtle bg-surface p-3.5 text-left hover:border-edge-default"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="ds-numeric text-[13px] font-bold text-fg-primary">
                          {rcp.reference}
                        </p>
                        <p className="truncate text-[13px] font-medium text-fg-secondary">
                          {custName}
                        </p>
                      </div>
                      <span className="ds-numeric shrink-0 text-[15px] font-bold text-success-text">
                        {money(rcp.amountPaise)}
                      </span>
                    </div>
                    <p className="ds-numeric text-[11px] text-fg-muted">
                      {formatCustomerDate(rcp.receivedAt)} · {rcp.method} ·{" "}
                      {allocCount}{" "}
                      {allocCount === 1 ? "allocation" : "allocations"}
                      {rcp.transactionReference
                        ? ` · ${rcp.transactionReference}`
                        : ""}
                    </p>
                    <p className="text-[11px] text-fg-muted">
                      Recorded by: {rcp.actor ?? "Shop Owner"}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Desktop Table */}
          <div
            data-testid="collections-desktop-table"
            className="hidden overflow-x-auto rounded-xl border border-edge-subtle bg-surface shadow-xs lg:block"
          >
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-edge-subtle bg-surface-subtle text-[12px] font-semibold text-fg-secondary">
                  <th className="px-4 py-3 whitespace-nowrap">Receipt</th>
                  <th className="px-3 py-3">Customer</th>
                  <th className="px-3 py-3 whitespace-nowrap">Date</th>
                  <th className="px-3 py-3 whitespace-nowrap">Method</th>
                  <th className="px-3 py-3 whitespace-nowrap">Reference</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">
                    Debts
                  </th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge-subtle">
                {filteredReceipts.map((rcp) => {
                  const customer = customerByAccount.get(rcp.accountId);
                  const custName = customer
                    ? getCustomerDisplayName(customer)
                    : (rcp.customerSnapshot?.displayName ?? "Customer");
                  return (
                    <tr
                      key={rcp.id}
                      onClick={() => onOpenReceipt(rcp)}
                      className="cursor-pointer hover:bg-surface-subtle/60"
                    >
                      <td className="ds-numeric px-4 py-3 font-semibold text-fg-brand">
                        {rcp.reference}
                      </td>
                      <td className="px-3 py-3">
                        {customer ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenCustomer(customer, "ledger");
                            }}
                            className="ds-focus-ring rounded font-medium text-fg-primary hover:text-fg-brand hover:underline"
                          >
                            {custName}
                          </button>
                        ) : (
                          <span>{custName}</span>
                        )}
                      </td>
                      <td className="ds-numeric px-3 py-3 whitespace-nowrap text-fg-secondary">
                        {formatCustomerDate(rcp.receivedAt)}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span className="rounded-full border border-edge-subtle bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-fg-secondary">
                          {rcp.method}
                        </span>
                      </td>
                      <td className="ds-numeric px-3 py-3 text-fg-muted">
                        {rcp.transactionReference || "—"}
                      </td>
                      <td className="ds-numeric px-3 py-3 text-right text-fg-secondary">
                        {rcp.allocations.length}
                      </td>
                      <td className="ds-numeric px-4 py-3 text-right font-bold text-success-text">
                        {money(rcp.amountPaise)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <p className="text-[11px] text-fg-muted">
        Immediate checkout payments, drafts, failed operations, reversed
        entries, and historical reference-only imports are excluded from debt
        collections.
      </p>
    </div>
  );
}
