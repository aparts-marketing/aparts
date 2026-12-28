import { Truck } from "lucide-react";
import { formatSupplierAmount } from "../../suppliers/utils/supplierFormatting";
import type { PurchaseCostSummary } from "../types/purchase";

export interface PurchaseSummaryCardProps {
  summary: PurchaseCostSummary;
  amountsHidden: boolean;
  carrierName?: string;
}

/**
 * Live purchase summary clearly separating Supplier Payable from External Carrier Payable.
 */
export function PurchaseSummaryCard({
  summary,
  amountsHidden,
  carrierName,
}: PurchaseSummaryCardProps) {
  return (
    <section
      data-testid="purchase-summary-card"
      className="flex flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-4"
    >
      <h2 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
        Cost Summary
      </h2>

      <dl className="flex flex-col gap-1.5 text-[13px]">
        <div className="flex items-center justify-between gap-2">
          <dt className="text-fg-secondary">Products</dt>
          <dd
            data-testid="summary-product-count"
            className="ds-numeric font-semibold text-fg-primary"
          >
            {summary.lineCount}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-fg-secondary">Quantity</dt>
          <dd
            data-testid="summary-total-qty"
            className="ds-numeric font-semibold text-fg-primary"
          >
            {summary.totalPieces} pcs
          </dd>
        </div>

        <div className="my-1 border-t border-edge-subtle" />

        <div className="flex items-center justify-between gap-2">
          <dt className="text-fg-secondary">Product Subtotal</dt>
          <dd
            data-testid="summary-product-subtotal"
            className="ds-numeric font-semibold text-fg-primary"
          >
            {formatSupplierAmount(summary.productSubtotalPaise, amountsHidden)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-fg-secondary">Transportation</dt>
          <dd
            data-testid="summary-transportation"
            className="ds-numeric font-semibold text-fg-primary"
          >
            {formatSupplierAmount(summary.transportationPaise, amountsHidden)}
          </dd>
        </div>

        <div className="my-1 border-t border-edge-default" />

        <div className="flex items-center justify-between gap-2">
          <dt className="font-bold text-fg-primary">Total Acquisition Cost</dt>
          <dd
            data-testid="summary-acquisition-cost"
            className="ds-numeric text-[17px] font-bold text-fg-brand"
          >
            {formatSupplierAmount(
              summary.totalAcquisitionCostPaise,
              amountsHidden,
            )}
          </dd>
        </div>
      </dl>

      <div className="mt-1 flex flex-col gap-2 rounded-lg border border-edge-subtle bg-surface-subtle p-3 text-[13px]">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-fg-primary">
            Supplier Payable
          </span>
          <span
            data-testid="summary-supplier-payable"
            className="ds-numeric font-bold text-warning-text"
          >
            {formatSupplierAmount(summary.supplierPayablePaise, amountsHidden)}
          </span>
        </div>

        {summary.freightPayeeType === "external_carrier" && (
          <div className="flex items-center justify-between gap-2 border-t border-edge-subtle pt-2 text-info-text">
            <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold">
              <Truck size={14} strokeWidth={2} className="shrink-0" />
              <span className="truncate">
                Carrier Payable
                {carrierName?.trim() ? ` (${carrierName.trim()})` : ""}
              </span>
            </span>
            <span
              data-testid="summary-carrier-payable"
              className="ds-numeric shrink-0 font-bold"
            >
              {formatSupplierAmount(summary.carrierPayablePaise, amountsHidden)}
            </span>
          </div>
        )}
      </div>

      <p className="text-[11px] leading-4 text-fg-muted">
        Expected obligations only — actual payments and goods receipt are
        recorded separately.
      </p>
    </section>
  );
}
