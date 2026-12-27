import { AlertOctagon } from "lucide-react";
import type { ReactNode } from "react";
import { StockStatusBadge } from "../home";
import type { StockAlertProduct } from "../home/stockAlerts";
import { BottomSheet } from "../layout/Overlay";
import { formatProductStockStatus } from "./StockStatusFormatter";
import { StockStatusIndicator } from "./StockStatusIndicator";

export interface StockInformationSheetProps {
  product: StockAlertProduct | null;
  onClose: () => void;
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <span className="text-[13px] font-medium text-fg-secondary">{label}</span>
      <span className="ds-numeric text-right text-[14px] font-semibold text-fg-primary">
        {children}
      </span>
    </div>
  );
}

/**
 * Compact read-only Stock Information bottom sheet (Phase 05.6).
 * - Counted mode: Tracking, Available, Low stock limit, and Status.
 * - Manual mode: Tracking and Stock level (never shows qty or threshold).
 * - Unconfigured: Displays "Opening stock has not been set."
 * - Negative stock: Preserves negative count with a clear Review Required alert.
 * - Never exposes purchase prices or editing controls.
 */
export function StockInformationSheet({
  product,
  onClose,
}: StockInformationSheetProps) {
  if (!product) return null;

  const status = formatProductStockStatus(product);
  const trackingLabel =
    status.trackingMode === "counted" ? "Counted" : "Manual";

  return (
    <BottomSheet
      open={Boolean(product)}
      title="Stock Information"
      onClose={onClose}
    >
      <div
        data-testid="stock-information-sheet"
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-0.5">
          <h3 className="text-[16px] font-semibold leading-[22px] text-fg-primary">
            {product.name}
          </h3>
          <span className="ds-numeric text-[13px] font-medium text-fg-muted">
            {product.sku}
          </span>
        </div>

        {/* Negative stock review warning banner */}
        {status.isNegative && (
          <div
            data-testid="stock-review-warning"
            className="flex items-start gap-2.5 rounded-lg border border-[#e38f8c] bg-error-soft p-3 text-error-text"
          >
            <AlertOctagon
              size={18}
              strokeWidth={2}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <div className="flex flex-col gap-0.5">
              <span className="text-[13px] font-semibold">Review Required</span>
              <span className="text-[12px] leading-4">{status.meaning}</span>
            </div>
          </div>
        )}

        {/* Unconfigured opening stock message */}
        {!status.isConfigured ? (
          <div className="flex flex-col gap-2 rounded-lg border border-neutral-border bg-neutral-soft/70 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-fg-secondary">
                Tracking
              </span>
              <span className="text-[14px] font-semibold text-fg-primary">
                {trackingLabel}
              </span>
            </div>
            <p
              data-testid="stock-unconfigured-message"
              className="text-[13px] leading-5 text-fg-secondary"
            >
              Opening stock has not been set.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-edge-subtle rounded-lg border border-edge-subtle bg-surface-subtle/60 px-3.5">
            <InfoRow label="Tracking">{trackingLabel}</InfoRow>

            {status.trackingMode === "counted" ? (
              <>
                <InfoRow label="Available">
                  <span data-testid="stock-sheet-available">
                    {status.quantityText}
                  </span>
                </InfoRow>
                <InfoRow label="Low stock limit">
                  <span data-testid="stock-sheet-threshold">
                    {status.thresholdText}
                  </span>
                </InfoRow>
                <InfoRow label="Status">
                  <span className="inline-flex items-center gap-1.5">
                    <StockStatusIndicator severity={status.severity} />
                    <span data-testid="stock-sheet-status">
                      {status.statusLabel}
                    </span>
                  </span>
                </InfoRow>
              </>
            ) : (
              <InfoRow label="Stock level">
                <StockStatusBadge
                  severity={status.severity}
                  label={status.label}
                />
              </InfoRow>
            )}
          </div>
        )}

        {status.isConfigured &&
          status.trackingMode === "manual" &&
          status.meaning && (
            <p className="text-[12px] leading-4 text-fg-secondary">
              {status.meaning}
            </p>
          )}
      </div>
    </BottomSheet>
  );
}
