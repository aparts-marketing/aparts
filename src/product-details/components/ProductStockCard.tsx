import { AlertOctagon, AlertTriangle } from "lucide-react";
import { StockStatusBadge } from "../../home/StockStatusBadge";
import { formatProductStockStatus } from "../../inventory/StockStatusFormatter";
import { getStockUnitDisplay } from "../productDetailsUtils";
import type { ProductDetailsRecord } from "../types";

export interface ProductStockCardProps {
  record: ProductDetailsRecord;
}

/**
 * Read-only Stock Information card reusing centralized StockStatusFormatter.
 * - Counted mode: shows status, available quantity, unit, and low-stock threshold.
 * - Manual mode: shows status & tracking mode only (NEVER invents piece counts or thresholds).
 * - Negative stock: preserves exact negative count with a clear Review Required alert.
 * - Unconfigured stock: shows "Stock not set" (never converts null to 0).
 */
export function ProductStockCard({ record }: ProductStockCardProps) {
  const { product } = record;
  const status = formatProductStockStatus(product);
  const unit = getStockUnitDisplay(record);
  const trackingLabel =
    status.trackingMode === "counted"
      ? "Counted quantity"
      : "Manual stock level";
  const isLowWarning =
    status.isConfigured &&
    !status.isNegative &&
    (status.severity === "low" ||
      status.severity === "very_low" ||
      status.severity === "out_of_stock");

  return (
    <section
      data-testid="pd-stock-card"
      className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-bold leading-5 text-fg-primary">
          Stock Information
        </h2>
        <StockStatusBadge
          severity={status.severity}
          label={status.label}
          manualIndicator={
            status.trackingMode === "manual" && status.isConfigured
          }
        />
      </div>

      {/* Negative Stock Review Required Warning */}
      {status.isNegative && (
        <div
          role="alert"
          data-testid="pd-negative-stock-warning"
          className="flex items-start gap-2.5 rounded-lg border border-[#e38f8c] bg-error-soft p-3 text-error-text"
        >
          <AlertOctagon
            size={18}
            strokeWidth={2}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <div className="flex flex-col gap-0.5 text-[12px]">
            <span className="text-[13px] font-semibold">
              Negative Stock — Review Required
            </span>
            <span>{status.meaning}</span>
          </div>
        </div>
      )}

      {/* Low Stock / Out of Stock Warning */}
      {isLowWarning && (
        <div
          role="status"
          data-testid="pd-low-stock-warning"
          className={[
            "flex items-start gap-2.5 rounded-lg border p-3 text-[12px]",
            status.severity === "out_of_stock"
              ? "border-error-border bg-error-soft text-error-text"
              : "border-warning-border bg-warning-soft text-warning-text",
          ].join(" ")}
        >
          <AlertTriangle
            size={17}
            strokeWidth={2}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <span>
            <strong className="font-semibold">{status.statusLabel}:</strong>{" "}
            {status.meaning}
          </span>
        </div>
      )}

      <dl className="divide-y divide-edge-subtle rounded-lg border border-edge-subtle bg-surface-subtle/60 px-3.5 text-[13px]">
        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="font-medium text-fg-secondary">Current Status</dt>
          <dd
            data-testid="pd-stock-status-label"
            className="text-right font-semibold text-fg-primary"
          >
            {status.statusLabel}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="font-medium text-fg-secondary">Tracking Mode</dt>
          <dd
            data-testid="pd-stock-tracking-mode"
            className="text-right font-semibold text-fg-primary"
          >
            {trackingLabel}
          </dd>
        </div>

        {status.trackingMode === "counted" && (
          <>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="font-medium text-fg-secondary">
                Available Quantity
              </dt>
              <dd
                data-testid="pd-stock-available-qty"
                className={[
                  "ds-numeric text-right font-bold",
                  status.isNegative ? "text-error-text" : "text-fg-primary",
                ].join(" ")}
              >
                {status.isConfigured ? status.quantityText : "Stock not set"}
              </dd>
            </div>

            {unit && (
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="font-medium text-fg-secondary">Unit</dt>
                <dd
                  data-testid="pd-stock-unit"
                  className="text-right font-semibold text-fg-primary"
                >
                  {unit}
                </dd>
              </div>
            )}

            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="font-medium text-fg-secondary">
                Low Stock Threshold
              </dt>
              <dd
                data-testid="pd-stock-threshold"
                className="ds-numeric text-right font-semibold text-fg-primary"
              >
                {status.thresholdText ??
                  (product.stock.mode === "counted"
                    ? `${Math.max(0, Math.floor(product.stock.lowStockThreshold))} pcs`
                    : "—")}
              </dd>
            </div>
          </>
        )}

        {status.trackingMode === "manual" && status.meaning && (
          <div className="flex items-center justify-between gap-4 py-2.5">
            <dt className="font-medium text-fg-secondary">Note</dt>
            <dd className="text-right text-[12px] text-fg-secondary">
              {status.meaning}
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}
