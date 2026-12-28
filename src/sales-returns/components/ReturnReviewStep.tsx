import { ArrowLeft, Info } from "lucide-react";
import { Button, StatusBadge } from "../../design-system";
import { formatINRPaise } from "../../home/CurrencyFormatter";
import {
  calculateDraftTotals,
  calculateLineReturnValuePaise,
  getPermittedResolutions,
} from "../returnLogic";
import {
  RETURN_CONDITION_LABELS,
  RETURN_RESOLUTION_LABELS,
  type ReturnableInvoice,
  type ReturnDraft,
  type ReturnResolutionOption,
} from "../types";

export interface ReturnReviewStepProps {
  invoice: ReturnableInvoice;
  draft: ReturnDraft;
  onSelectResolution: (option: ReturnResolutionOption) => void;
  onBackToEdit: () => void;
  onSaveDraft: () => void;
  onContinueToResolution?: (totalReturnPaise: number) => void;
}

export function ReturnReviewStep({
  invoice,
  draft,
  onSelectResolution,
  onBackToEdit,
  onSaveDraft,
  onContinueToResolution,
}: ReturnReviewStepProps) {
  const totals = calculateDraftTotals(invoice, draft);
  const resolutions = getPermittedResolutions(invoice);
  const lineById = new Map(invoice.lines.map((l) => [l.lineId, l]));

  return (
    <div className="flex flex-col gap-3 pb-28">
      {/* Original Invoice & Customer */}
      <section className="rounded-xl border border-edge-subtle bg-surface p-4 text-[13px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Original Invoice
            </p>
            <p className="text-[15px] font-bold text-fg-primary">
              {invoice.invoiceNumber} · {invoice.customerName}
            </p>
            <p className="text-[12px] text-fg-secondary">
              {invoice.date} · Paid Cash {formatINRPaise(invoice.cashPaidPaise)}{" "}
              · UPI {formatINRPaise(invoice.upiPaidPaise)}
            </p>
          </div>
          <div className="text-right">
            <StatusBadge variant="info">
              {invoice.priceMode.toUpperCase()}
            </StatusBadge>
            <p className="ds-numeric mt-1 text-[12px] font-semibold text-warning-text">
              Outstanding: {formatINRPaise(invoice.invoiceOutstandingPaise)}
            </p>
          </div>
        </div>
      </section>

      {/* Selected Products */}
      <section className="overflow-hidden rounded-xl border border-edge-subtle bg-surface">
        <div className="flex items-center justify-between border-b border-edge-subtle px-4 py-2.5 text-[12px]">
          <span className="font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Return Items ({totals.selectedLineCount})
          </span>
          <span className="text-fg-secondary">{totals.totalReturnQty} pcs</span>
        </div>
        <ul className="divide-y divide-edge-subtle">
          {draft.lines
            .filter((l) => l.selected && l.returnQty > 0)
            .map((dl) => {
              const orig = lineById.get(dl.lineId);
              if (!orig) return null;
              const value = calculateLineReturnValuePaise(orig, dl.returnQty);
              const condSummary = (
                ["good", "damaged", "defective", "pending_inspection"] as const
              )
                .filter((k) => dl.conditions[k] > 0)
                .map((k) => `${dl.conditions[k]} ${RETURN_CONDITION_LABELS[k]}`)
                .join(", ");
              return (
                <li key={dl.lineId} className="px-4 py-3 text-[13px]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-fg-primary">
                        {dl.productName}
                      </p>
                      <p className="text-[12px] text-fg-secondary">
                        {dl.sku} · Qty {dl.returnQty} · {dl.reason}
                      </p>
                      <p className="text-[11px] text-fg-muted">{condSummary}</p>
                      {dl.notes && (
                        <p className="mt-0.5 text-[11px] text-fg-secondary">
                          Note: {dl.notes}
                        </p>
                      )}
                    </div>
                    <span className="ds-numeric shrink-0 font-bold text-fg-brand">
                      {formatINRPaise(value)}
                    </span>
                  </div>
                </li>
              );
            })}
        </ul>
        <div className="flex items-center justify-between border-t border-edge-default bg-surface-subtle/60 px-4 py-3">
          <span className="text-[14px] font-bold text-fg-primary">
            Total Return Value
          </span>
          <span className="ds-numeric text-[18px] font-bold text-fg-brand">
            {formatINRPaise(totals.totalReturnPaise)}
          </span>
        </div>
      </section>

      {/* Prepared Phase 15.2 Resolution Options */}
      <section className="rounded-xl border border-edge-subtle bg-surface p-4">
        <h2 className="text-[14px] font-bold text-fg-primary">
          Preferred Resolution (Executed in Phase 15.2)
        </h2>
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {resolutions.map(({ option, allowed, note }) => {
            const active = draft.preferredResolution === option;
            return (
              <button
                key={option}
                type="button"
                disabled={!allowed}
                aria-pressed={active}
                onClick={() => onSelectResolution(option)}
                className={[
                  "ds-focus-ring flex min-h-[56px] flex-col items-start rounded-xl border px-3 py-2 text-left transition-colors",
                  !allowed
                    ? "cursor-not-allowed border-edge-subtle bg-bg-subtle/60 opacity-60"
                    : active
                      ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                      : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
                ].join(" ")}
              >
                <span className="text-[13px] font-bold">
                  {RETURN_RESOLUTION_LABELS[option]}
                </span>
                <span className="text-[11px] text-fg-secondary">{note}</span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex items-start gap-2 rounded-xl border border-info-border bg-info-soft px-3.5 py-2.5 text-[12px] leading-5 text-info-text">
        <Info size={16} className="mt-0.5 shrink-0" />
        <span>
          Phase 15.1 stops at inspection review. No refunds, stock updates, or
          customer ledger changes are executed yet.
        </span>
      </div>

      {/* Sticky Bottom Actions */}
      <div className="fixed inset-x-0 bottom-[var(--returns-bottom,0px)] z-30 border-t border-edge-subtle bg-surface/95 px-4 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur">
        <div className="mx-auto flex max-w-3xl gap-2">
          <Button
            type="button"
            variant="outline"
            leadingIcon={<ArrowLeft />}
            onClick={onBackToEdit}
            className="min-h-touch flex-1"
          >
            Back to Edit
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onSaveDraft}
            className="min-h-touch"
          >
            Save Draft
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={!totals.canReview || !onContinueToResolution}
            onClick={() => onContinueToResolution?.(totals.totalReturnPaise)}
            className="min-h-touch flex-1"
          >
            Continue to Resolution
          </Button>
        </div>
      </div>
    </div>
  );
}
