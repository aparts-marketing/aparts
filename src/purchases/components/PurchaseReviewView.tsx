import { ArrowLeft, CheckCircle2, Pencil } from "lucide-react";
import { Button, StatusBadge } from "../../design-system";
import { ProductThumbnail } from "../../home/ProductThumbnail";
import type { SupplierRecord } from "../../suppliers/types/supplier";
import {
  formatSupplierAmount,
  formatSupplierDate,
} from "../../suppliers/utils/supplierFormatting";
import { getPreviewProductPhotoUrl } from "../services/purchaseDraftRepository";
import type {
  PurchaseCostSummary,
  PurchaseDraftRecord,
} from "../types/purchase";
import { CostBreakdownSection } from "./CostBreakdownSection";
import { PurchaseSummaryCard } from "./PurchaseSummaryCard";

export interface PurchaseReviewViewProps {
  draft: PurchaseDraftRecord;
  supplier: SupplierRecord | undefined;
  summary: PurchaseCostSummary;
  amountsHidden: boolean;
  saving: boolean;
  onEdit: () => void;
  onSaveForReceipt: () => void;
  onConfirmPurchase?: () => void;
}

/**
 * Full read-only Review Purchase view before saving as a review-ready preview draft.
 * Clearly clarifies that stock, supplier dues, and ledger entries are NOT posted yet.
 */
export function PurchaseReviewView({
  draft,
  supplier,
  summary,
  amountsHidden,
  saving,
  onEdit,
  onSaveForReceipt,
  onConfirmPurchase,
}: PurchaseReviewViewProps) {
  return (
    <div
      data-testid="purchase-review-view"
      className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-4 pb-28 md:px-6 md:py-5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            aria-label="Back to edit purchase"
            onClick={onEdit}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md border border-edge-subtle bg-surface text-fg-primary hover:bg-surface-subtle"
          >
            <ArrowLeft size={20} strokeWidth={2} />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-[20px] font-bold leading-6 text-fg-primary sm:text-[22px]">
              Review Purchase
            </h1>
            <p className="text-[12px] text-fg-secondary">
              {draft.internalRef} · Preview draft only
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          leadingIcon={<Pencil />}
          onClick={onEdit}
          className="min-h-touch shrink-0"
        >
          Edit
        </Button>
      </div>

      {/* Clear non-finalized notice */}
      <div className="rounded-xl border border-info-border bg-info-soft px-3.5 py-2.5 text-[12px] leading-5 text-info-text">
        Saving for receipt stores this validated bill as a review-ready draft on
        this device. Stock quantities, supplier balances, and ledgers will{" "}
        <strong>not</strong> be updated until Goods Receipt &amp; Posting.
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="flex flex-col gap-4">
          {/* Supplier & Bill Details */}
          <section className="rounded-xl border border-edge-subtle bg-surface p-4">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Supplier &amp; Bill Details
            </h2>
            <dl className="mt-2.5 grid grid-cols-1 gap-2.5 text-[13px] sm:grid-cols-2">
              <div>
                <dt className="text-[11px] text-fg-muted">Supplier</dt>
                <dd className="font-semibold text-fg-primary">
                  {supplier?.businessName ?? draft.supplierName}
                </dd>
                {supplier?.location && (
                  <dd className="text-[12px] text-fg-secondary">
                    {supplier.location} · {supplier.primaryPhone}
                  </dd>
                )}
              </div>
              <div>
                <dt className="text-[11px] text-fg-muted">
                  Bill Number &amp; Date
                </dt>
                <dd className="font-semibold text-fg-primary">
                  #{draft.billNumber}
                </dd>
                <dd className="text-[12px] text-fg-secondary">
                  {formatSupplierDate(draft.billDate)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Items */}
          <section className="overflow-hidden rounded-xl border border-edge-subtle bg-surface">
            <div className="flex items-center justify-between border-b border-edge-subtle px-4 py-3">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                Purchased Products ({summary.lineCount})
              </h2>
              <span className="text-[12px] text-fg-secondary">
                {summary.totalPieces} pcs
              </span>
            </div>
            <ul className="divide-y divide-edge-subtle">
              {draft.items.map((item) => {
                const calc = summary.lines.find((l) => l.lineId === item.id);
                const photo =
                  typeof item.photoIndex === "number"
                    ? item.photoIndex
                    : (getPreviewProductPhotoUrl(item.productSku) ?? null);
                return (
                  <li key={item.id} className="flex items-center gap-3 p-3.5">
                    <ProductThumbnail photo={photo} size={48} />
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[13px] font-semibold text-fg-primary">
                        {item.productName}
                      </p>
                      <p className="text-[11px] text-fg-muted">
                        {item.productSku}
                        {calc?.unitRatePaise === 0
                          ? " · Zero-cost confirmed"
                          : ""}
                      </p>
                      <p className="ds-numeric mt-0.5 text-[12px] text-fg-secondary">
                        {calc?.quantity ?? 0} pcs ×{" "}
                        {calc?.unitRatePaise !== null &&
                        calc?.unitRatePaise !== undefined
                          ? formatSupplierAmount(
                              calc.unitRatePaise,
                              amountsHidden,
                            )
                          : "—"}
                      </p>
                    </div>
                    <span className="ds-numeric shrink-0 text-[14px] font-bold text-fg-primary">
                      {calc
                        ? formatSupplierAmount(
                            calc.lineSubtotalPaise,
                            amountsHidden,
                          )
                        : "—"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Transportation */}
          <section className="rounded-xl border border-edge-subtle bg-surface p-4 text-[13px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                Transportation
              </h2>
              <StatusBadge
                variant={
                  draft.transportation.payeeType === "external_carrier"
                    ? "info"
                    : draft.transportation.payeeType === "supplier"
                      ? "warning"
                      : "neutral"
                }
              >
                {draft.transportation.payeeType === "none"
                  ? "No Transportation Charge"
                  : draft.transportation.payeeType === "supplier"
                    ? "Payable to Supplier"
                    : "Payable to External Carrier"}
              </StatusBadge>
            </div>
            {draft.transportation.payeeType !== "none" && (
              <div className="mt-2.5 flex flex-col gap-1 text-fg-secondary">
                <p>
                  Amount:{" "}
                  <strong className="ds-numeric text-fg-primary">
                    {formatSupplierAmount(
                      summary.transportationPaise,
                      amountsHidden,
                    )}
                  </strong>
                </p>
                {draft.transportation.payeeType === "external_carrier" && (
                  <>
                    <p>
                      Carrier / Driver:{" "}
                      <strong className="text-fg-primary">
                        {draft.transportation.carrierName}
                      </strong>
                    </p>
                    {draft.transportation.carrierPhone && (
                      <p>Phone: {draft.transportation.carrierPhone}</p>
                    )}
                  </>
                )}
                {draft.transportation.notes && (
                  <p>Notes: {draft.transportation.notes}</p>
                )}
              </div>
            )}
          </section>

          {/* Cost Breakdown expanded by default during review */}
          <CostBreakdownSection
            summary={summary}
            amountsHidden={amountsHidden}
            defaultExpanded
          />

          {draft.notes.trim() && (
            <section className="rounded-xl border border-edge-subtle bg-surface p-4 text-[13px]">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                Notes
              </h2>
              <p className="mt-1.5 whitespace-pre-line text-fg-secondary">
                {draft.notes}
              </p>
            </section>
          )}
        </div>

        {/* Sticky Summary */}
        <div className="lg:sticky lg:top-[76px]">
          <PurchaseSummaryCard
            summary={summary}
            amountsHidden={amountsHidden}
            carrierName={draft.transportation.carrierName}
          />
        </div>
      </div>

      {/* Sticky Bottom Action Bar */}
      <div className="fixed inset-x-0 bottom-[calc(69px+env(safe-area-inset-bottom))] lg:bottom-0 z-30 border-t border-edge-subtle bg-surface/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-fg-muted">
              Acquisition Cost
            </p>
            <p className="ds-numeric text-[17px] font-bold text-fg-brand">
              {formatSupplierAmount(
                summary.totalAcquisitionCostPaise,
                amountsHidden,
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onEdit}
              className="min-h-touch"
            >
              Edit
            </Button>
            {onConfirmPurchase ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  data-testid="save-for-receipt-button"
                  disabled={saving}
                  onClick={onSaveForReceipt}
                  className="min-h-touch hidden sm:inline-flex"
                >
                  Save Draft
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  leadingIcon={<CheckCircle2 />}
                  data-testid="confirm-purchase-button"
                  disabled={saving}
                  onClick={onConfirmPurchase}
                  className="min-h-touch"
                >
                  {saving ? "Confirming..." : "Confirm Purchase"}
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="primary"
                leadingIcon={<CheckCircle2 />}
                data-testid="save-for-receipt-button"
                disabled={saving}
                onClick={onSaveForReceipt}
                className="min-h-touch"
              >
                {saving ? "Saving..." : "Save for Receipt"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
