import { ArrowDownLeft, ArrowUpRight, SearchX, X } from "lucide-react";
import { useMemo, useState } from "react";
import { SearchInput, StatusBadge } from "../design-system/components";
import { ProductThumbnail } from "../home/ProductThumbnail";
import { MovementDetailSheet } from "./MovementDetailSheet";
import {
  filterMovements,
  formatTimestampIST,
  formatTrackedStockShort,
} from "./stockRules";
import {
  STOCK_MOVEMENT_LABELS,
  type StockMovementRecord,
  type StockMovementType,
} from "./types";

const MOVEMENT_TYPE_OPTIONS: Array<{ value: StockMovementType | "all"; label: string }> = [
  { value: "all", label: "All Movement Types" },
  { value: "opening_stock", label: STOCK_MOVEMENT_LABELS.opening_stock },
  { value: "purchase_received", label: STOCK_MOVEMENT_LABELS.purchase_received },
  { value: "sale", label: STOCK_MOVEMENT_LABELS.sale },
  { value: "sales_return", label: STOCK_MOVEMENT_LABELS.sales_return },
  { value: "purchase_return", label: STOCK_MOVEMENT_LABELS.purchase_return },
  { value: "stock_added", label: STOCK_MOVEMENT_LABELS.stock_added },
  { value: "stock_removed", label: STOCK_MOVEMENT_LABELS.stock_removed },
  { value: "physical_count_correction", label: STOCK_MOVEMENT_LABELS.physical_count_correction },
  { value: "damaged_stock", label: STOCK_MOVEMENT_LABELS.damaged_stock },
  { value: "stock_restoration", label: STOCK_MOVEMENT_LABELS.stock_restoration },
  { value: "manual_status_change", label: STOCK_MOVEMENT_LABELS.manual_status_change },
];

export interface StockMovementHistoryViewProps {
  movements: readonly StockMovementRecord[];
  initialSku?: string | null;
  onOpenProduct?: (sku: string) => void;
}

export function StockMovementHistoryView({
  movements,
  initialSku = null,
  onOpenProduct,
}: StockMovementHistoryViewProps) {
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<StockMovementType | "all">("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [skuFilter, setSkuFilter] = useState<string | null>(initialSku);
  const [selected, setSelected] = useState<StockMovementRecord | null>(null);

  const filtered = useMemo(
    () =>
      filterMovements(movements, {
        query,
        type: typeFilter,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        sku: skuFilter,
      }),
    [dateFrom, dateTo, movements, query, skuFilter, typeFilter],
  );

  const stats = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    let sampleCount = 0;
    for (const m of filtered) {
      if (m.stockIn) totalIn += m.stockIn;
      if (m.stockOut) totalOut += m.stockOut;
      if (m.isSampleExternal) sampleCount += 1;
    }
    return { count: filtered.length, totalIn, totalOut, sampleCount };
  }, [filtered]);

  const hasFilters = Boolean(query || typeFilter !== "all" || dateFrom || dateTo || skuFilter);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[18px] font-bold text-fg-primary">
            Stock Movement History
          </h2>
          <p className="text-[12px] text-fg-muted">
            Unified audit trail · external module records marked as Sample
          </p>
        </div>
        {skuFilter && (
          <button
            type="button"
            onClick={() => setSkuFilter(null)}
            className="ds-focus-ring inline-flex min-h-touch items-center gap-1.5 rounded-full border border-brand-primary bg-surface px-3 text-[12px] font-semibold text-fg-brand"
          >
            <span>SKU: {skuFilter}</span>
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-lg border border-edge-subtle bg-surface p-3 shadow-xs">
          <p className="text-[12px] text-fg-muted">Movements</p>
          <p className="ds-numeric mt-0.5 text-[22px] font-bold text-fg-primary">
            {stats.count}
          </p>
        </div>
        <div className="rounded-lg border border-edge-subtle bg-surface p-3 shadow-xs">
          <p className="text-[12px] text-fg-muted">Total In</p>
          <p className="ds-numeric mt-0.5 text-[22px] font-bold text-success-text">
            +{stats.totalIn}
          </p>
        </div>
        <div className="rounded-lg border border-edge-subtle bg-surface p-3 shadow-xs">
          <p className="text-[12px] text-fg-muted">Total Out</p>
          <p className="ds-numeric mt-0.5 text-[22px] font-bold text-error-text">
            -{stats.totalOut}
          </p>
        </div>
        <div className="rounded-lg border border-edge-subtle bg-surface p-3 shadow-xs">
          <p className="text-[12px] text-fg-muted">Sample External</p>
          <p className="ds-numeric mt-0.5 text-[22px] font-bold text-info-text">
            {stats.sampleCount}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="w-full lg:max-w-xs">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search product, SKU, ref, reason or user"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by movement type"
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as StockMovementType | "all")
            }
            className="ds-focus-ring min-h-touch rounded-md border border-edge-default bg-surface px-3 text-[13px] font-semibold text-fg-primary"
          >
            {MOVEMENT_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <input
            type="date"
            aria-label="Movement from date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="ds-focus-ring min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
          />
          <input
            type="date"
            aria-label="Movement to date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="ds-focus-ring min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
          />
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setTypeFilter("all");
                setDateFrom("");
                setDateTo("");
                setSkuFilter(null);
              }}
              className="ds-focus-ring min-h-touch rounded-md px-2.5 text-[12px] font-semibold text-fg-brand hover:bg-surface-subtle"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* List / Table */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-edge-subtle bg-surface px-5 py-10 text-center">
          <SearchX size={24} className="text-fg-muted" />
          <p className="text-[15px] font-semibold text-fg-primary">
            No stock movements found
          </p>
          <p className="text-[13px] text-fg-muted">
            Adjust search or date filters to view recorded movements.
          </p>
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-2 md:hidden">
            {filtered.map((m) => {
              const isIn = m.stockIn !== null && m.stockIn > 0;
              const isOut = m.stockOut !== null && m.stockOut > 0;
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(m)}
                    className="ds-focus-ring flex w-full items-start gap-3 rounded-lg border border-edge-subtle bg-surface p-3 text-left shadow-xs active:bg-surface-subtle"
                  >
                    <ProductThumbnail photo={m.photo} size={48} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-[14px] font-semibold text-fg-primary">
                          {m.productName}
                        </p>
                        <span
                          className={[
                            "ds-numeric shrink-0 text-[12px] font-bold",
                            isIn
                              ? "text-success-text"
                              : isOut
                                ? "text-error-text"
                                : "text-fg-muted",
                          ].join(" ")}
                        >
                          {isIn
                            ? `+${m.stockIn}`
                            : isOut
                              ? `-${m.stockOut}`
                              : "—"}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span className="ds-numeric text-[12px] text-fg-muted">
                          {m.reference} · {m.sku}
                        </span>
                        {m.isSampleExternal && (
                          <StatusBadge variant="info">Sample</StatusBadge>
                        )}
                      </div>
                      <p className="mt-1 text-[12px] text-fg-secondary">
                        {STOCK_MOVEMENT_LABELS[m.type]} ·{" "}
                        {formatTrackedStockShort(m.previousStock, m.unit)} →{" "}
                        <strong>{formatTrackedStockShort(m.updatedStock, m.unit)}</strong>
                      </p>
                      <p className="mt-0.5 text-[11px] text-fg-muted">
                        {m.reason} · {m.actor} · {formatTimestampIST(m.timestamp)}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="hidden overflow-x-auto rounded-lg border border-edge-subtle bg-surface shadow-xs md:block">
            <table className="w-full min-w-[780px] border-collapse text-left">
              <thead>
                <tr className="border-b border-edge-subtle bg-surface-subtle text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-secondary">
                  <th className="w-[100px] px-3 py-3">Ref</th>
                  <th className="px-3 py-3">Product</th>
                  <th className="w-[170px] px-3 py-3">Type</th>
                  <th className="w-[110px] px-3 py-3">Prev</th>
                  <th className="w-[100px] px-3 py-3">In / Out</th>
                  <th className="w-[110px] px-3 py-3">Updated</th>
                  <th className="w-[180px] px-3 py-3">Reason / By</th>
                  <th className="w-[140px] px-3 py-3">Date &amp; Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge-subtle text-[13px]">
                {filtered.map((m) => {
                  const isIn = m.stockIn !== null && m.stockIn > 0;
                  const isOut = m.stockOut !== null && m.stockOut > 0;
                  return (
                    <tr
                      key={m.id}
                      onClick={() => setSelected(m)}
                      className="cursor-pointer hover:bg-surface-subtle/70"
                    >
                      <td className="ds-numeric px-3 py-3 font-semibold text-fg-primary">
                        {m.reference}
                        <p className="text-[11px] font-normal text-fg-muted">
                          {m.sourceReference}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <ProductThumbnail photo={m.photo} size={40} />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-fg-primary">
                              {m.productName}
                            </p>
                            <p className="ds-numeric text-[12px] text-fg-muted">
                              {m.sku}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-fg-primary">
                            {STOCK_MOVEMENT_LABELS[m.type]}
                          </span>
                          {m.isSampleExternal && (
                            <StatusBadge variant="info">Sample</StatusBadge>
                          )}
                        </div>
                      </td>
                      <td className="ds-numeric px-3 py-3 text-fg-secondary">
                        {formatTrackedStockShort(m.previousStock, m.unit)}
                      </td>
                      <td className="ds-numeric px-3 py-3 font-bold">
                        {isIn ? (
                          <span className="inline-flex items-center gap-0.5 text-success-text">
                            <ArrowDownLeft size={13} aria-hidden="true" />+{m.stockIn}
                          </span>
                        ) : isOut ? (
                          <span className="inline-flex items-center gap-0.5 text-error-text">
                            <ArrowUpRight size={13} aria-hidden="true" />-{m.stockOut}
                          </span>
                        ) : (
                          <span className="text-fg-muted">—</span>
                        )}
                      </td>
                      <td className="ds-numeric px-3 py-3 font-semibold text-fg-primary">
                        {formatTrackedStockShort(m.updatedStock, m.unit)}
                      </td>
                      <td className="px-3 py-3">
                        <p className="truncate text-fg-primary">{m.reason}</p>
                        <p className="truncate text-[11px] text-fg-muted">
                          {m.actor}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-[12px] text-fg-muted">
                        {formatTimestampIST(m.timestamp)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <MovementDetailSheet
        record={selected}
        onClose={() => setSelected(null)}
        onOpenProduct={onOpenProduct}
      />
    </section>
  );
}
