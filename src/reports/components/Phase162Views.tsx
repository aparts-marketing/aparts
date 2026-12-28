import { AlertTriangle, Lock, SlidersHorizontal, X } from "lucide-react";
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { SearchInput, StatusBadge } from "../../design-system";
import { formatINRPaise, MASKED_AMOUNT } from "../../home/CurrencyFormatter";
import { formatShortDate } from "../dateUtils";
import {
  AGING_BUCKET_LABELS,
  type AgingBucketKey,
  type AgingBuckets,
  type CustomerOutstandingReportResult,
  type DailyBusinessSummaryResult,
  type DamagedStockReportResult,
  type InventoryReportResult,
  type SupplierOutstandingReportResult,
} from "../phase162Analytics";
import type { ReportInventorySnapshotItem, UserRole } from "../types";

function money(paise: number | null, masked: boolean): string {
  if (paise === null) return "N/A";
  return masked ? MASKED_AMOUNT : formatINRPaise(paise);
}

function OwnerOnlyGuard({ title }: { title: string }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-edge-subtle bg-surface px-5 py-12 text-center">
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-bg-subtle text-fg-muted">
        <Lock size={22} />
      </span>
      <h2 className="mt-3 text-[16px] font-bold text-fg-primary">
        {title} is Owner Only
      </h2>
      <p className="mt-1 max-w-xs text-[13px] text-fg-secondary">
        This financial report is restricted to the shop owner.
      </p>
    </div>
  );
}

function AgingSummaryGrid({
  buckets,
  masked,
}: {
  buckets: AgingBuckets;
  masked: boolean;
}) {
  const keys: AgingBucketKey[] = [
    "0_30",
    "31_60",
    "61_90",
    "90_plus",
    "unknown",
  ];
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {keys.map((key) => (
        <div
          key={key}
          className="rounded-lg border border-edge-subtle bg-surface-subtle p-2.5"
        >
          <dt className="text-[10px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            {AGING_BUCKET_LABELS[key]}
          </dt>
          <dd className="ds-numeric mt-0.5 text-[13px] font-bold text-fg-primary">
            {money(buckets[key], masked)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/* =========================== 1. INVENTORY REPORT =========================== */
type InventoryFilterMode =
  "all" | "low" | "out" | "negative" | "unset" | "manual" | "slow";

export function InventoryReportView({
  report,
  role,
  masked,
}: {
  report: InventoryReportResult;
  role: UserRole;
  masked: boolean;
}) {
  const isOwner = role === "owner";
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<InventoryFilterMode>("all");
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  const filteredItems = useMemo(() => {
    let list: ReportInventorySnapshotItem[] = report.allItems;
    if (filter === "low") list = report.lowStockItems;
    else if (filter === "out") list = report.outOfStockItems;
    else if (filter === "negative") list = report.negativeStockItems;
    else if (filter === "unset") list = report.unconfiguredItems;
    else if (filter === "manual") {
      list = report.allItems.filter((i) => i.trackingMode === "manual");
    } else if (filter === "slow") list = report.slowMovingItems;

    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.sku.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q),
    );
  }, [filter, query, report]);

  const filterLabel: Record<InventoryFilterMode, string> = {
    all: "All Active",
    low: "Low Stock",
    out: "Out of Stock",
    negative: "Negative Stock",
    unset: "Not Set",
    manual: "Manual Only",
    slow: "Slow Moving",
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Compact KPI Row */}
      <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <div className="rounded-xl border border-edge-subtle bg-surface p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Active Products
          </p>
          <p className="ds-numeric mt-1 text-[20px] font-bold text-fg-primary">
            {report.totalActiveProducts}
          </p>
          <p className="text-[11px] text-fg-secondary">
            {report.countedProductsCount} counted · {report.manualProductsCount}{" "}
            manual
          </p>
        </div>

        <div className="rounded-xl border border-edge-subtle bg-surface p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Cost Valuation
          </p>
          <p className="ds-numeric mt-1 text-[19px] font-bold text-fg-brand">
            {isOwner
              ? money(report.purchaseCostValuationPaise, masked)
              : "Owner only"}
          </p>
          <p className="text-[11px] text-fg-secondary">
            {isOwner ? "Known counted qty only" : "Restricted"}
          </p>
        </div>

        <div className="rounded-xl border border-edge-subtle bg-surface p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Potential Retail
          </p>
          <p className="ds-numeric mt-1 text-[19px] font-bold text-fg-primary">
            {money(report.potentialRetailValuePaise, masked)}
          </p>
          <p className="text-[11px] text-fg-secondary">Separate from cost</p>
        </div>

        <div className="rounded-xl border border-edge-subtle bg-surface p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Needs Attention
          </p>
          <p className="ds-numeric mt-1 text-[19px] font-bold text-warning-text">
            {report.lowStockItems.length +
              report.outOfStockItems.length +
              report.negativeStockItems.length}
          </p>
          <p className="text-[11px] text-fg-secondary">
            {report.negativeStockItems.length} neg ·{" "}
            {report.unconfiguredItems.length} unset
          </p>
        </div>
      </section>

      {report.hasIncompleteValuationCoverage && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[12px] leading-5 text-warning-text"
        >
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>
            <strong>Incomplete valuation coverage:</strong>{" "}
            {report.costExcludedCount} products excluded from cost valuation
            (manual status, unset qty, negative qty, or unknown cost). Manual
            stock quantities are never invented.
          </span>
        </div>
      )}

      {/* Search + Filter in One Row */}
      <div className="no-print flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <SearchInput
            placeholder="Search SKU, name, category..."
            value={query}
            onChange={setQuery}
            aria-label="Search inventory report"
          />
        </div>
        <button
          type="button"
          onClick={() => setFilterSheetOpen(true)}
          className="ds-focus-ring inline-flex min-h-touch shrink-0 items-center gap-1.5 rounded-lg border border-edge-default bg-surface px-3 text-[12px] font-semibold text-fg-primary hover:bg-surface-subtle"
        >
          <SlidersHorizontal size={15} />
          <span>{filterLabel[filter]}</span>
        </button>
      </div>

      {/* Stock Item List / Desktop Table */}
      <section className="overflow-hidden rounded-xl border border-edge-subtle bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead>
              <tr className="border-b border-edge-default text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                <th className="px-3 py-2">Product</th>
                <th className="px-2 py-2 text-right">Stock</th>
                {isOwner && (
                  <th className="px-2 py-2 text-right">Avg Cost Val</th>
                )}
                <th className="px-3 py-2 text-right">Retail Val</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge-subtle">
              {filteredItems.map((item) => {
                const isManual = item.trackingMode === "manual";
                const costVal =
                  !isManual &&
                  item.qty !== null &&
                  item.qty > 0 &&
                  item.avgCostPaise !== null
                    ? item.qty * item.avgCostPaise
                    : null;
                const retVal =
                  !isManual &&
                  item.qty !== null &&
                  item.qty > 0 &&
                  item.retailPricePaise !== null
                    ? item.qty * item.retailPricePaise
                    : null;
                return (
                  <tr key={item.sku}>
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-fg-primary">{item.name}</p>
                      <p className="text-[11px] text-fg-muted">
                        {item.sku} · {item.category}
                      </p>
                    </td>
                    <td className="px-2 py-2.5 text-right whitespace-nowrap">
                      {isManual ? (
                        <StatusBadge variant="info">
                          {item.manualLevel ?? "Not set"}
                        </StatusBadge>
                      ) : item.qty === null ? (
                        <StatusBadge variant="neutral">Not set</StatusBadge>
                      ) : item.qty < 0 ? (
                        <StatusBadge variant="error">
                          {item.qty} (Review)
                        </StatusBadge>
                      ) : item.qty === 0 ? (
                        <StatusBadge variant="warning">0 pcs</StatusBadge>
                      ) : (
                        <span className="ds-numeric font-semibold">
                          {item.qty} {item.unit}
                        </span>
                      )}
                    </td>
                    {isOwner && (
                      <td className="ds-numeric px-2 py-2.5 text-right whitespace-nowrap">
                        {money(costVal, masked)}
                      </td>
                    )}
                    <td className="ds-numeric px-3 py-2.5 text-right whitespace-nowrap font-semibold">
                      {money(retVal, masked)}
                    </td>
                  </tr>
                );
              })}
              {filteredItems.length === 0 && (
                <tr>
                  <td
                    colSpan={isOwner ? 4 : 3}
                    className="px-4 py-8 text-center text-fg-muted"
                  >
                    No matching products for this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Category-wise Stock Summary */}
      <section className="rounded-xl border border-edge-subtle bg-surface px-4 py-3">
        <h2 className="mb-2 text-[14px] font-bold text-fg-primary">
          Category-wise Stock
        </h2>
        <dl className="divide-y divide-edge-subtle text-[12px]">
          {report.categoryRows.map((cat) => (
            <div
              key={cat.category}
              className="flex items-center justify-between gap-3 py-2"
            >
              <div>
                <dt className="font-semibold text-fg-primary">
                  {cat.category}
                </dt>
                <dd className="text-[11px] text-fg-secondary">
                  {cat.activeCount} products · {cat.countedQty} counted pcs
                  {cat.manualCount > 0 ? ` · ${cat.manualCount} manual` : ""}
                </dd>
              </div>
              <dd className="ds-numeric text-right font-bold text-fg-primary">
                {isOwner
                  ? money(cat.purchaseCostValuationPaise, masked)
                  : money(cat.potentialRetailValuePaise, masked)}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Stock Adjustment Summary */}
      <section className="rounded-xl border border-edge-subtle bg-surface px-4 py-3">
        <h2 className="mb-1 text-[14px] font-bold text-fg-primary">
          Stock Adjustments (Period)
        </h2>
        {report.adjustmentsInRange.length === 0 ? (
          <p className="py-3 text-[12px] text-fg-muted">
            No stock adjustments in this date range.
          </p>
        ) : (
          <ul className="divide-y divide-edge-subtle text-[12px]">
            {report.adjustmentsInRange.map((adj) => (
              <li
                key={adj.id}
                className="flex items-start justify-between gap-3 py-2"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-fg-primary">
                    {adj.productName}
                  </p>
                  <p className="text-[11px] text-fg-secondary">
                    {formatShortDate(adj.date)} · {adj.kind} · {adj.reason}
                  </p>
                </div>
                <span className="ds-numeric shrink-0 font-bold text-fg-primary">
                  {adj.deltaQty === null
                    ? "—"
                    : adj.deltaQty > 0
                      ? `+${adj.deltaQty}`
                      : String(adj.deltaQty)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Filter Bottom Sheet */}
      {filterSheetOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setFilterSheetOpen(false)}
            className="no-print fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Filter inventory report"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-t-2xl border border-edge-subtle bg-surface p-4 shadow-xl sm:rounded-2xl"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-[16px] font-bold text-fg-primary">
                  Filter Products
                </h3>
                <button
                  type="button"
                  aria-label="Close filters"
                  onClick={() => setFilterSheetOpen(false)}
                  className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(filterLabel) as InventoryFilterMode[]).map(
                  (key) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={filter === key}
                      onClick={() => {
                        setFilter(key);
                        setFilterSheetOpen(false);
                      }}
                      className={[
                        "ds-focus-ring min-h-touch rounded-xl border px-3 text-[12px] font-semibold",
                        filter === key
                          ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                          : "border-edge-default bg-surface text-fg-primary",
                      ].join(" ")}
                    >
                      {filterLabel[key]}
                    </button>
                  ),
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

/* =========================== 2. CUSTOMER OUTSTANDING =========================== */
export function CustomerOutstandingView({
  report,
  role,
  masked,
}: {
  report: CustomerOutstandingReportResult;
  role: UserRole;
  masked: boolean;
}) {
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<"balance" | "name" | "oldest">(
    "balance",
  );

  if (role !== "owner") {
    return <OwnerOnlyGuard title="Customer Outstanding" />;
  }

  const filtered = report.rows
    .filter((r) =>
      r.customerName.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .slice()
    .sort((a, b) => {
      if (sortBy === "name")
        return a.customerName.localeCompare(b.customerName);
      if (sortBy === "oldest") {
        if (!a.oldestUnpaidDate && !b.oldestUnpaidDate) return 0;
        if (!a.oldestUnpaidDate) return -1;
        if (!b.oldestUnpaidDate) return 1;
        return a.oldestUnpaidDate.localeCompare(b.oldestUnpaidDate);
      }
      return b.remainingBalancePaise - a.remainingBalancePaise;
    });

  return (
    <div className="flex flex-col gap-4">
      <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <div className="rounded-xl border border-edge-subtle bg-surface p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Total Receivables
          </p>
          <p className="ds-numeric mt-1 text-[19px] font-bold text-warning-text">
            {money(report.totalReceivablesPaise, masked)}
          </p>
          <p className="text-[11px] text-fg-secondary">
            As of {formatShortDate(report.asOfDate)}
          </p>
        </div>
        <div className="rounded-xl border border-edge-subtle bg-surface p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            With Dues
          </p>
          <p className="ds-numeric mt-1 text-[19px] font-bold text-fg-primary">
            {report.customersWithDueCount}
          </p>
          <p className="text-[11px] text-fg-secondary">Customers</p>
        </div>
        <div className="rounded-xl border border-edge-subtle bg-surface p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Opening Dues
          </p>
          <p className="ds-numeric mt-1 text-[17px] font-bold text-fg-primary">
            {money(report.totalOpeningDuesPaise, masked)}
          </p>
        </div>
        <div className="rounded-xl border border-edge-subtle bg-surface p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Payments Recd.
          </p>
          <p className="ds-numeric mt-1 text-[17px] font-bold text-success-text">
            {money(report.totalPaymentsReceivedAsOfPaise, masked)}
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-edge-subtle bg-surface p-4">
        <h2 className="mb-2 text-[14px] font-bold text-fg-primary">
          Receivables Aging (FIFO per debt)
        </h2>
        <AgingSummaryGrid buckets={report.aging} masked={masked} />
      </section>

      <div className="no-print flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <SearchInput
            placeholder="Search customer..."
            value={query}
            onChange={setQuery}
            aria-label="Search customer outstanding"
          />
        </div>
        <select
          aria-label="Sort customers"
          value={sortBy}
          onChange={(e) =>
            setSortBy(e.target.value as "balance" | "name" | "oldest")
          }
          className="ds-focus-ring min-h-touch rounded-lg border border-edge-default bg-surface px-2.5 text-[12px] font-semibold text-fg-primary"
        >
          <option value="balance">Highest Due</option>
          <option value="oldest">Oldest Bill</option>
          <option value="name">Name A–Z</option>
        </select>
      </div>

      <section className="overflow-hidden rounded-xl border border-edge-subtle bg-surface">
        <ul className="divide-y divide-edge-subtle">
          {filtered.map((row) => (
            <li
              key={row.customerId}
              className="flex items-start justify-between gap-3 px-4 py-3 text-[13px]"
            >
              <div className="min-w-0">
                <p className="font-bold text-fg-primary">{row.customerName}</p>
                <p className="text-[11px] text-fg-secondary">
                  Credit {money(row.creditIssuedAsOfPaise, masked)} · Paid{" "}
                  {money(row.paymentsReceivedAsOfPaise, masked)}
                </p>
                {row.oldestUnpaidLabel && (
                  <p className="text-[11px] text-fg-muted">
                    Oldest: {row.oldestUnpaidLabel} (
                    {row.oldestUnpaidDate
                      ? formatShortDate(row.oldestUnpaidDate)
                      : "Unknown age"}
                    )
                  </p>
                )}
              </div>
              <span
                className={[
                  "ds-numeric shrink-0 font-bold",
                  row.remainingBalancePaise > 0
                    ? "text-warning-text"
                    : "text-success-text",
                ].join(" ")}
              >
                {money(row.remainingBalancePaise, masked)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/* =========================== 3. SUPPLIER OUTSTANDING =========================== */
export function SupplierOutstandingView({
  report,
  role,
  masked,
}: {
  report: SupplierOutstandingReportResult;
  role: UserRole;
  masked: boolean;
}) {
  if (role !== "owner") {
    return <OwnerOnlyGuard title="Supplier Outstanding" />;
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-3">
        <div className="rounded-xl border border-edge-subtle bg-surface p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Supplier Payables
          </p>
          <p className="ds-numeric mt-1 text-[19px] font-bold text-warning-text">
            {money(report.totalSupplierPayablesPaise, masked)}
          </p>
          <p className="text-[11px] text-fg-secondary">
            As of {formatShortDate(report.asOfDate)}
          </p>
        </div>
        <div className="rounded-xl border border-edge-subtle bg-surface p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Supplier Credits
          </p>
          <p className="ds-numeric mt-1 text-[19px] font-bold text-success-text">
            {money(report.totalSupplierCreditsPaise, masked)}
          </p>
        </div>
        <div className="col-span-2 rounded-xl border border-edge-subtle bg-surface p-3.5 lg:col-span-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            External Carrier Liability
          </p>
          <p className="ds-numeric mt-1 text-[19px] font-bold text-fg-primary">
            {money(report.externalCarrierPayablesAsOfPaise, masked)}
          </p>
          <p className="text-[11px] text-fg-secondary">
            Separate from supplier balances
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-edge-subtle bg-surface p-4">
        <h2 className="mb-2 text-[14px] font-bold text-fg-primary">
          Supplier Payable Aging
        </h2>
        <AgingSummaryGrid buckets={report.aging} masked={masked} />
      </section>

      <section className="overflow-hidden rounded-xl border border-edge-subtle bg-surface">
        <ul className="divide-y divide-edge-subtle">
          {report.rows.map((row) => (
            <li
              key={row.supplierId}
              className="flex items-start justify-between gap-3 px-4 py-3 text-[13px]"
            >
              <div className="min-w-0">
                <p className="font-bold text-fg-primary">{row.supplierName}</p>
                <p className="text-[11px] text-fg-secondary">
                  Purchases {money(row.purchasesAsOfPaise, masked)} · Paid{" "}
                  {money(row.paymentsAsOfPaise, masked)} · Returns{" "}
                  {money(row.returnsAsOfPaise, masked)}
                </p>
                <p className="text-[11px] text-fg-muted">
                  {row.unsettledBillsCount} unsettled{" "}
                  {row.unsettledBillsCount === 1 ? "bill" : "bills"}
                </p>
              </div>
              <div className="text-right">
                <span
                  className={[
                    "ds-numeric font-bold",
                    row.remainingPayablePaise < 0
                      ? "text-success-text"
                      : row.remainingPayablePaise > 0
                        ? "text-warning-text"
                        : "text-fg-secondary",
                  ].join(" ")}
                >
                  {row.remainingPayablePaise < 0
                    ? `Credit ${money(Math.abs(row.remainingPayablePaise), masked)}`
                    : money(row.remainingPayablePaise, masked)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/* =========================== 4. DAMAGED STOCK =========================== */
const RESOLUTION_LABELS = {
  pending: "Pending",
  repaired: "Repaired",
  returned_to_supplier: "Supplier Return",
  disposed: "Disposed",
} as const;

export function DamagedStockView({
  report,
  role,
  masked,
}: {
  report: DamagedStockReportResult;
  role: UserRole;
  masked: boolean;
}) {
  const isOwner = role === "owner";

  return (
    <div className="flex flex-col gap-4">
      <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <div className="rounded-xl border border-edge-subtle bg-surface p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Pending
          </p>
          <p className="ds-numeric mt-1 text-[20px] font-bold text-warning-text">
            {report.pendingCount}
          </p>
        </div>
        <div className="rounded-xl border border-edge-subtle bg-surface p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Repaired
          </p>
          <p className="ds-numeric mt-1 text-[20px] font-bold text-success-text">
            {report.repairedCount}
          </p>
        </div>
        <div className="rounded-xl border border-edge-subtle bg-surface p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Supplier Return
          </p>
          <p className="ds-numeric mt-1 text-[20px] font-bold text-info-text">
            {report.returnedCount}
          </p>
        </div>
        <div className="rounded-xl border border-edge-subtle bg-surface p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Disposed
          </p>
          <p className="ds-numeric mt-1 text-[20px] font-bold text-error-text">
            {report.disposedCount}
          </p>
        </div>
      </section>

      {isOwner && (
        <section className="rounded-xl border border-edge-subtle bg-surface p-4 text-[13px]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-fg-secondary">
              Estimated Loss (Known cost, pending/disposed only)
            </span>
            <span className="ds-numeric font-bold text-error-text">
              {money(report.estimatedFinancialLossPaise, masked)}
            </span>
          </div>
          {report.unknownCostCount > 0 && (
            <p className="mt-1 text-[11px] text-warning-text">
              {report.unknownCostCount} record(s) excluded due to unknown unit
              cost.
            </p>
          )}
        </section>
      )}

      <section className="overflow-hidden rounded-xl border border-edge-subtle bg-surface">
        {report.records.length === 0 ? (
          <p className="py-10 text-center text-[13px] text-fg-muted">
            No damaged stock records in this date range.
          </p>
        ) : (
          <ul className="divide-y divide-edge-subtle">
            {report.records.map((rec) => (
              <li
                key={rec.id}
                className="flex items-start justify-between gap-3 px-4 py-3 text-[13px]"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-fg-primary">
                    {rec.productName} ({rec.quantity} {rec.unit})
                  </p>
                  <p className="text-[11px] text-fg-secondary">
                    {formatShortDate(rec.date)} · {rec.reason}
                  </p>
                </div>
                <StatusBadge
                  variant={
                    rec.resolution === "repaired"
                      ? "success"
                      : rec.resolution === "disposed"
                        ? "error"
                        : rec.resolution === "returned_to_supplier"
                          ? "info"
                          : "warning"
                  }
                >
                  {RESOLUTION_LABELS[rec.resolution]}
                </StatusBadge>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* =========================== 5. DAILY BUSINESS SUMMARY =========================== */
export function DailyBusinessSummaryView({
  summary,
  role,
  masked,
  selectedDate,
  maxDate,
  onChangeDate,
}: {
  summary: DailyBusinessSummaryResult;
  role: UserRole;
  masked: boolean;
  selectedDate: string;
  maxDate: string;
  onChangeDate: (date: string) => void;
}) {
  if (role !== "owner") {
    return <OwnerOnlyGuard title="Daily Business Summary" />;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="no-print flex items-center justify-between gap-2 rounded-xl border border-edge-subtle bg-surface px-4 py-2.5">
        <label className="text-[13px] font-semibold text-fg-primary">
          Closing Date
        </label>
        <input
          type="date"
          value={selectedDate}
          max={maxDate}
          onChange={(e) => onChangeDate(e.target.value)}
          className="ds-focus-ring min-h-touch rounded-lg border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
        />
      </div>

      {!summary.isClosingComplete && (
        <div
          role="status"
          data-testid="incomplete-closing-banner"
          className="flex items-start gap-2 rounded-xl border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[12px] leading-5 text-warning-text"
        >
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>
            <strong>Incomplete closing balance:</strong> Opening cash was not
            recorded for {formatShortDate(summary.date)}. Expected closing cash
            cannot be finalized.
          </span>
        </div>
      )}

      <section className="rounded-xl border border-edge-subtle bg-surface px-4 py-2">
        <dl className="divide-y divide-edge-subtle text-[13px]">
          <div className="flex justify-between py-2">
            <dt className="text-fg-secondary">Opening Cash</dt>
            <dd className="ds-numeric font-bold text-fg-primary">
              {summary.openingCashPaise === null
                ? "Not recorded"
                : money(summary.openingCashPaise, masked)}
            </dd>
          </div>
          <div className="flex justify-between py-2">
            <dt className="text-fg-secondary">Cash Sales (net of change)</dt>
            <dd className="ds-numeric font-semibold text-fg-brand">
              +{money(summary.cashSalesPaise, masked)}
            </dd>
          </div>
          <div className="flex justify-between py-2">
            <dt className="text-fg-secondary">Customer Collections (Cash)</dt>
            <dd className="ds-numeric font-semibold text-success-text">
              +{money(summary.customerCollectionsCashPaise, masked)}
            </dd>
          </div>
          <div className="flex justify-between py-2">
            <dt className="text-fg-secondary">Supplier Payments (Cash)</dt>
            <dd className="ds-numeric font-semibold text-error-text">
              −{money(summary.supplierPaymentsCashPaise, masked)}
            </dd>
          </div>
          <div className="flex justify-between py-2">
            <dt className="text-fg-secondary">Carrier Payments (Cash)</dt>
            <dd className="ds-numeric font-semibold text-error-text">
              −{money(summary.carrierPaymentsCashPaise, masked)}
            </dd>
          </div>
          <div className="flex justify-between py-2">
            <dt className="text-fg-secondary">Refunds (Cash)</dt>
            <dd className="ds-numeric font-semibold text-error-text">
              −{money(summary.refundsCashPaise, masked)}
            </dd>
          </div>
          <div className="flex justify-between py-2">
            <dt className="text-fg-secondary">Recorded Cash Expenses</dt>
            <dd className="ds-numeric font-semibold text-error-text">
              −{money(summary.recordedCashExpensesPaise, masked)}
            </dd>
          </div>
          <div className="flex justify-between py-2.5 text-[15px]">
            <dt className="font-bold text-fg-primary">Expected Closing Cash</dt>
            <dd className="ds-numeric font-bold text-fg-brand">
              {summary.expectedClosingCashPaise === null
                ? "Incomplete"
                : money(summary.expectedClosingCashPaise, masked)}
            </dd>
          </div>
        </dl>
      </section>

      {/* Non-cash (UPI / Credit / Bank) kept strictly separate */}
      <section className="rounded-xl border border-edge-subtle bg-surface px-4 py-3">
        <h2 className="mb-1 text-[13px] font-bold text-fg-primary">
          Non-Cash Activity (Separate from Drawer Cash)
        </h2>
        <dl className="divide-y divide-edge-subtle text-[13px]">
          <div className="flex justify-between py-2">
            <dt className="text-fg-secondary">UPI Sales</dt>
            <dd className="ds-numeric font-semibold text-fg-primary">
              {money(summary.upiSalesPaise, masked)}
            </dd>
          </div>
          <div className="flex justify-between py-2">
            <dt className="text-fg-secondary">Customer Collections (UPI)</dt>
            <dd className="ds-numeric font-semibold text-fg-primary">
              {money(summary.customerCollectionsUpiPaise, masked)}
            </dd>
          </div>
          <div className="flex justify-between py-2">
            <dt className="text-fg-secondary">Credit Sales Issued</dt>
            <dd className="ds-numeric font-semibold text-warning-text">
              {money(summary.creditSalesPaise, masked)}
            </dd>
          </div>
          <div className="flex justify-between py-2">
            <dt className="text-fg-secondary">
              Supplier Payments (UPI / Bank)
            </dt>
            <dd className="ds-numeric font-semibold text-fg-primary">
              {money(summary.supplierPaymentsNonCashPaise, masked)}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
