import { ArrowDownLeft, ArrowUpRight, SearchX, X } from "lucide-react";
import { useMemo, useState } from "react";
import { SearchInput, StatusBadge } from "../design-system/components";
import { ProductThumbnail } from "../home/ProductThumbnail";
import {
  CompactSummaryBar,
  FilterSheet,
  FilterTriggerButton,
  formatTimeShortIST,
  getDatePresetBounds,
  groupRecordsByDate,
} from "./CompactUI";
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

const MOVEMENT_TYPE_OPTIONS: Array<{
  value: StockMovementType | "all";
  label: string;
}> = [
  { value: "all", label: "All Movement Types" },
  { value: "opening_stock", label: STOCK_MOVEMENT_LABELS.opening_stock },
  { value: "purchase_received", label: STOCK_MOVEMENT_LABELS.purchase_received },
  { value: "sale", label: STOCK_MOVEMENT_LABELS.sale },
  { value: "sales_return", label: STOCK_MOVEMENT_LABELS.sales_return },
  { value: "purchase_return", label: STOCK_MOVEMENT_LABELS.purchase_return },
  { value: "stock_added", label: STOCK_MOVEMENT_LABELS.stock_added },
  { value: "stock_removed", label: STOCK_MOVEMENT_LABELS.stock_removed },
  {
    value: "physical_count_correction",
    label: STOCK_MOVEMENT_LABELS.physical_count_correction,
  },
  { value: "damaged_stock", label: STOCK_MOVEMENT_LABELS.damaged_stock },
  { value: "stock_restoration", label: STOCK_MOVEMENT_LABELS.stock_restoration },
  {
    value: "manual_status_change",
    label: STOCK_MOVEMENT_LABELS.manual_status_change,
  },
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

  // Filter sheet draft state
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftType, setDraftType] = useState<StockMovementType | "all">("all");
  const [draftFrom, setDraftFrom] = useState("");
  const [draftTo, setDraftTo] = useState("");
  const [draftSku, setDraftSku] = useState<string | null>(initialSku);

  const openFilterSheet = () => {
    setDraftType(typeFilter);
    setDraftFrom(dateFrom);
    setDraftTo(dateTo);
    setDraftSku(skuFilter);
    setFilterOpen(true);
  };

  const activeFilterCount =
    (typeFilter !== "all" ? 1 : 0) +
    (dateFrom || dateTo ? 1 : 0) +
    (skuFilter ? 1 : 0);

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

  const grouped = useMemo(
    () => groupRecordsByDate(filtered, (m) => m.timestamp),
    [filtered],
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

  return (
    <section className="flex flex-col gap-3 pb-6">
      <CompactSummaryBar
        items={[
          { label: "Entries", value: stats.count },
          {
            label: "Stock In",
            value: `+${stats.totalIn}`,
            toneClass: "text-success-text",
          },
          {
            label: "Stock Out",
            value: `-${stats.totalOut}`,
            toneClass: "text-error-text",
          },
          {
            label: "Sample",
            value: stats.sampleCount,
            toneClass: "text-info-text",
          },
        ]}
      />

      {/* Single-row search + filter button */}
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search products, SKU or ref..."
          />
        </div>
        <FilterTriggerButton
          activeCount={activeFilterCount}
          onClick={openFilterSheet}
        />
      </div>

      {skuFilter && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSkuFilter(null)}
            className="ds-focus-ring inline-flex min-h-[34px] items-center gap-1 rounded-full border border-brand-primary bg-surface px-2.5 text-[12px] font-semibold text-fg-brand"
          >
            <span>SKU: {skuFilter}</span>
            <X size={13} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* List / Table */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-1.5 rounded-lg border border-edge-subtle bg-surface px-4 py-8 text-center">
          <SearchX size={22} className="text-fg-muted" />
          <p className="text-[14px] font-semibold text-fg-primary">
            No stock movements found
          </p>
          <p className="text-[12px] text-fg-muted">
            Adjust search or filters to view recorded movements.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile: Date-grouped compact rows */}
          <div className="flex flex-col gap-3 md:hidden">
            {grouped.map((group) => (
              <div key={group.key} className="flex flex-col gap-1">
                <h3 className="px-0.5 text-[11px] font-bold uppercase tracking-[0.04em] text-fg-muted">
                  {group.label}
                </h3>
                <ul className="divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle bg-surface">
                  {group.items.map((m) => {
                    const isIn = m.stockIn !== null && m.stockIn > 0;
                    const isOut = m.stockOut !== null && m.stockOut > 0;
                    return (
                      <li key={m.id}>
                        <button
                          type="button"
                          onClick={() => setSelected(m)}
                          className="ds-focus-ring flex min-h-[78px] w-full items-center gap-2.5 px-3 py-2 text-left active:bg-surface-subtle"
                        >
                          <ProductThumbnail photo={m.photo} size={42} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[14px] font-semibold leading-snug text-fg-primary">
                              {m.productName}
                            </p>
                            <p className="truncate text-[12px] leading-snug text-fg-muted">
                              <span className="ds-numeric">{m.sku}</span> ·{" "}
                              {STOCK_MOVEMENT_LABELS[m.type]}
                            </p>
                            <p className="ds-numeric mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12px] text-fg-secondary">
                              <span>
                                {formatTrackedStockShort(
                                  m.previousStock,
                                  m.unit,
                                )}{" "}
                                →{" "}
                                <strong className="text-fg-primary">
                                  {formatTrackedStockShort(
                                    m.updatedStock,
                                    m.unit,
                                  )}
                                </strong>
                              </span>
                              {m.isSampleExternal && (
                                <span className="rounded bg-info-soft px-1.5 py-0.2 text-[10px] font-semibold text-info-text">
                                  Sample
                                </span>
                              )}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p
                              className={[
                                "ds-numeric text-[14px] font-bold leading-tight",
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
                            </p>
                            <p className="ds-numeric mt-1 text-[11px] text-fg-muted">
                              {formatTimeShortIST(m.timestamp)}
                            </p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>

          {/* Desktop: Table preserved */}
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
                      <td className="ds-numeric px-3 py-2.5 font-semibold text-fg-primary">
                        {m.reference}
                        <p className="text-[11px] font-normal text-fg-muted">
                          {m.sourceReference}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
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
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-fg-primary">
                            {STOCK_MOVEMENT_LABELS[m.type]}
                          </span>
                          {m.isSampleExternal && (
                            <StatusBadge variant="info">Sample</StatusBadge>
                          )}
                        </div>
                      </td>
                      <td className="ds-numeric px-3 py-2.5 text-fg-secondary">
                        {formatTrackedStockShort(m.previousStock, m.unit)}
                      </td>
                      <td className="ds-numeric px-3 py-2.5 font-bold">
                        {isIn ? (
                          <span className="inline-flex items-center gap-0.5 text-success-text">
                            <ArrowDownLeft size={13} aria-hidden="true" />+
                            {m.stockIn}
                          </span>
                        ) : isOut ? (
                          <span className="inline-flex items-center gap-0.5 text-error-text">
                            <ArrowUpRight size={13} aria-hidden="true" />-
                            {m.stockOut}
                          </span>
                        ) : (
                          <span className="text-fg-muted">—</span>
                        )}
                      </td>
                      <td className="ds-numeric px-3 py-2.5 font-semibold text-fg-primary">
                        {formatTrackedStockShort(m.updatedStock, m.unit)}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="truncate text-fg-primary">{m.reason}</p>
                        <p className="truncate text-[11px] text-fg-muted">
                          {m.actor}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-[12px] text-fg-muted">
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

      {/* Filter Bottom Sheet */}
      <FilterSheet
        open={filterOpen}
        title="Filter Movement History"
        onClose={() => setFilterOpen(false)}
        onReset={() => {
          setDraftType("all");
          setDraftFrom("");
          setDraftTo("");
          setDraftSku(null);
        }}
        onApply={() => {
          setTypeFilter(draftType);
          setDateFrom(draftFrom);
          setDateTo(draftTo);
          setSkuFilter(draftSku);
          setFilterOpen(false);
        }}
      >
        <div className="flex flex-col gap-1.5">
          <label className="text-[12px] font-semibold text-fg-secondary">
            Movement Type
          </label>
          <select
            aria-label="Filter by movement type"
            value={draftType}
            onChange={(e) =>
              setDraftType(e.target.value as StockMovementType | "all")
            }
            className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[14px] font-medium text-fg-primary"
          >
            {MOVEMENT_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold text-fg-secondary">
            Date Presets
          </span>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { id: "all", label: "All" },
                { id: "today", label: "Today" },
                { id: "7d", label: "7 Days" },
                { id: "30d", label: "30 Days" },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  const bounds = getDatePresetBounds(preset.id);
                  setDraftFrom(bounds.from);
                  setDraftTo(bounds.to);
                }}
                className="ds-focus-ring min-h-[40px] rounded-md border border-edge-default bg-surface text-[12px] font-semibold text-fg-secondary hover:bg-surface-subtle"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-fg-secondary">
              Start Date
            </label>
            <input
              type="date"
              value={draftFrom}
              onChange={(e) => setDraftFrom(e.target.value)}
              className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[12px] font-semibold text-fg-secondary">
              End Date
            </label>
            <input
              type="date"
              value={draftTo}
              onChange={(e) => setDraftTo(e.target.value)}
              className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-semibold text-fg-secondary">
            Product SKU (Optional)
          </label>
          <input
            type="text"
            value={draftSku ?? ""}
            onChange={(e) => setDraftSku(e.target.value.trim() || null)}
            placeholder="e.g. AP-1002"
            className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[14px] text-fg-primary"
          />
        </div>
      </FilterSheet>

      <MovementDetailSheet
        record={selected}
        onClose={() => setSelected(null)}
        onOpenProduct={onOpenProduct}
      />
    </section>
  );
}
