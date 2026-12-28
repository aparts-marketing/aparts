import { useState } from "react";
import { formatINRPaise, MASKED_AMOUNT } from "../home/CurrencyFormatter";
import type { TrendBucket } from "./analytics";

function displayMoney(paise: number, masked: boolean): string {
  return masked ? MASKED_AMOUNT : formatINRPaise(paise);
}

/**
 * Lightweight responsive SVG line chart for Daily/Monthly sales trend.
 * Hides exact numeric tooltips when amounts are masked.
 */
export function SalesTrendLineChart({
  data,
  masked = false,
}: {
  data: readonly TrendBucket[];
  masked?: boolean;
}) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <p className="py-6 text-center text-[12px] text-fg-muted">
        No trend data for this range.
      </p>
    );
  }

  const width = 320;
  const height = 132;
  const padX = 12;
  const padTop = 14;
  const padBottom = 22;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;
  const maxVal = Math.max(
    100,
    ...data.map((d) => Math.max(0, d.netSalesPaise)),
  );

  const points = data.map((d, i) => {
    const x =
      data.length === 1 ? width / 2 : padX + (i / (data.length - 1)) * plotW;
    const clamped = Math.max(0, d.netSalesPaise);
    const y = padTop + plotH - (clamped / maxVal) * plotH;
    return { x, y, bucket: d };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1]!.x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${points[0]!.x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : "";

  const active =
    selectedIdx !== null && points[selectedIdx]
      ? points[selectedIdx]
      : points[points.length - 1]!;

  const labelIndices =
    data.length <= 4
      ? data.map((_, i) => i)
      : [0, Math.floor((data.length - 1) / 2), data.length - 1];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-[12px]">
        <span className="font-medium text-fg-secondary">
          {active.bucket.label}
        </span>
        <span className="ds-numeric font-bold text-fg-brand">
          {displayMoney(active.bucket.netSalesPaise, masked)}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Sales trend chart"
        className="h-[136px] w-full overflow-visible"
      >
        <line
          x1={padX}
          y1={padTop + plotH}
          x2={width - padX}
          y2={padTop + plotH}
          stroke="var(--edge-subtle)"
          strokeWidth="1"
        />
        {areaPath && (
          <path d={areaPath} fill="var(--brand-primary)" fillOpacity="0.1" />
        )}
        <path
          d={linePath}
          fill="none"
          stroke="var(--brand-primary)"
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {points.map((p, i) => {
          const isActive = p === active;
          return (
            <g
              key={p.bucket.key}
              onClick={() => setSelectedIdx(i)}
              className="cursor-pointer"
            >
              <circle cx={p.x} cy={p.y} r="10" fill="transparent" />
              {(data.length <= 16 || isActive) && (
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isActive ? 4 : 2.5}
                  fill={isActive ? "var(--brand-primary)" : "var(--surface)"}
                  stroke="var(--brand-primary)"
                  strokeWidth="2"
                />
              )}
            </g>
          );
        })}
        {labelIndices.map((idx) => {
          const p = points[idx];
          if (!p) return null;
          const anchor =
            idx === 0 ? "start" : idx === data.length - 1 ? "end" : "middle";
          return (
            <text
              key={p.bucket.key}
              x={p.x}
              y={height - 4}
              textAnchor={anchor}
              fontSize="10"
              fill="var(--fg-muted)"
            >
              {p.bucket.label}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

/**
 * Lightweight grouped SVG bar chart comparing Sales vs Purchases.
 */
export function SalesVsPurchasesBarChart({
  data,
  masked = false,
}: {
  data: readonly TrendBucket[];
  masked?: boolean;
}) {
  const sliced = data.length > 8 ? data.slice(-8) : data;
  if (sliced.length === 0) {
    return (
      <p className="py-5 text-center text-[12px] text-fg-muted">
        No comparison data available.
      </p>
    );
  }

  const maxVal = Math.max(
    100,
    ...sliced.flatMap((b) => [
      Math.max(0, b.netSalesPaise),
      Math.max(0, b.purchasesPaise),
    ]),
  );

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-4 text-[11px] font-medium text-fg-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-brand-primary" />
          Net Sales
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-[#142338]" />
          Purchases
        </span>
      </div>

      <div
        role="img"
        aria-label="Sales versus purchases comparison chart"
        className="grid items-end gap-2"
        style={{
          gridTemplateColumns: `repeat(${sliced.length}, minmax(0, 1fr))`,
        }}
      >
        {sliced.map((b) => {
          const sPct = Math.max(
            0,
            (Math.max(0, b.netSalesPaise) / maxVal) * 100,
          );
          const pPct = Math.max(
            0,
            (Math.max(0, b.purchasesPaise) / maxVal) * 100,
          );
          return (
            <div key={b.key} className="flex flex-col items-center gap-1">
              <div className="flex h-[96px] w-full items-end justify-center gap-1">
                <div
                  title={
                    masked
                      ? MASKED_AMOUNT
                      : `Sales: ${formatINRPaise(b.netSalesPaise)}`
                  }
                  className="w-2.5 rounded-t-sm bg-brand-primary sm:w-3.5"
                  style={{
                    height: `${Math.max(sPct, b.netSalesPaise > 0 ? 4 : 0)}%`,
                  }}
                />
                <div
                  title={
                    masked
                      ? MASKED_AMOUNT
                      : `Purchases: ${formatINRPaise(b.purchasesPaise)}`
                  }
                  className="w-2.5 rounded-t-sm bg-[#142338] sm:w-3.5"
                  style={{
                    height: `${Math.max(pPct, b.purchasesPaise > 0 ? 4 : 0)}%`,
                  }}
                />
              </div>
              <span className="truncate text-[10px] text-fg-muted">
                {b.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Compact horizontal segmented bar chart for payment distribution.
 */
export function PaymentDistributionChart({
  segments,
  masked = false,
}: {
  segments: readonly { label: string; amountPaise: number; color: string }[];
  masked?: boolean;
}) {
  const positive = segments.filter((s) => s.amountPaise > 0);
  const total = positive.reduce((sum, s) => sum + s.amountPaise, 0);

  if (total <= 0) {
    return (
      <p className="py-4 text-center text-[12px] text-fg-muted">
        No payments recorded in this period.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div
        role="img"
        aria-label="Payment distribution chart"
        className="flex h-3.5 w-full overflow-hidden rounded-full bg-bg-subtle"
      >
        {positive.map((seg) => (
          <div
            key={seg.label}
            style={{
              width: `${(seg.amountPaise / total) * 100}%`,
              backgroundColor: seg.color,
            }}
          />
        ))}
      </div>

      <ul className="flex flex-col gap-1.5 text-[12px]">
        {segments.map((seg) => {
          const pct =
            total > 0
              ? Math.round((Math.max(0, seg.amountPaise) / total) * 100)
              : 0;
          return (
            <li
              key={seg.label}
              className="flex items-center justify-between gap-2"
            >
              <span className="inline-flex min-w-0 items-center gap-2 text-fg-secondary">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="truncate">{seg.label}</span>
              </span>
              <span className="ds-numeric shrink-0 font-semibold text-fg-primary">
                {masked
                  ? MASKED_AMOUNT
                  : `${formatINRPaise(seg.amountPaise)} (${pct}%)`}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Responsive horizontal bar list for top products.
 */
export function TopProductsBarChart({
  items,
  masked = false,
  valueFormatter,
}: {
  items: readonly {
    key: string;
    label: string;
    sublabel?: string;
    value: number;
  }[];
  masked?: boolean;
  valueFormatter?: (val: number) => string;
}) {
  if (items.length === 0) {
    return (
      <p className="py-4 text-center text-[12px] text-fg-muted">
        No product activity in this range.
      </p>
    );
  }

  const maxVal = Math.max(1, ...items.map((i) => Math.max(0, i.value)));

  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((item) => {
        const pct = Math.max(0, (Math.max(0, item.value) / maxVal) * 100);
        const formatted = valueFormatter
          ? masked
            ? MASKED_AMOUNT
            : valueFormatter(item.value)
          : displayMoney(item.value, masked);
        return (
          <li key={item.key} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2 text-[12px]">
              <span className="min-w-0 truncate font-medium text-fg-primary">
                {item.label}
              </span>
              <span className="ds-numeric shrink-0 font-semibold text-fg-primary">
                {formatted}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-bg-subtle">
              <div
                className="h-full rounded-full bg-brand-primary"
                style={{ width: `${Math.max(pct, item.value > 0 ? 3 : 0)}%` }}
              />
            </div>
            {item.sublabel && (
              <span className="text-[11px] text-fg-muted">{item.sublabel}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
