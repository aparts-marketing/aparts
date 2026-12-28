import { Camera, Minus, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button, StatusBadge } from "../../design-system";
import { formatINRPaise } from "../../home/CurrencyFormatter";
import { ProductThumbnail } from "../../home/ProductThumbnail";
import { processProductPhotoFile } from "../../products/ImageCompressionService";
import {
  calculateDraftTotals,
  calculateLineReturnValuePaise,
  getRemainingReturnableQty,
  rebalanceConditionsToQty,
  sumConditions,
  updateDraftLine,
} from "../returnLogic";
import {
  RETURN_CONDITION_LABELS,
  RETURN_REASONS,
  type ReturnableInvoice,
  type ReturnCondition,
  type ReturnDraft,
  type ReturnReason,
} from "../types";

export interface ReturnItemsStepProps {
  invoice: ReturnableInvoice;
  draft: ReturnDraft;
  onChangeDraft: (next: ReturnDraft) => void;
  onSaveDraft: () => void;
  onReview: () => void;
}

const CONDITION_KEYS: ReturnCondition[] = [
  "good",
  "damaged",
  "defective",
  "pending_inspection",
];

export function ReturnItemsStep({
  invoice,
  draft,
  onChangeDraft,
  onSaveDraft,
  onReview,
}: ReturnItemsStepProps) {
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [uploadingLineId, setUploadingLineId] = useState<string | null>(null);

  const totals = calculateDraftTotals(invoice, draft);
  const draftByLineId = new Map(draft.lines.map((l) => [l.lineId, l]));

  const handleReturnAll = () => {
    const nextLines = draft.lines.map((dl) => {
      const orig = invoice.lines.find((l) => l.lineId === dl.lineId);
      if (!orig) return dl;
      const rem = getRemainingReturnableQty(orig);
      if (rem === 0) return dl;
      return {
        ...dl,
        selected: true,
        returnQty: rem,
        conditions: rebalanceConditionsToQty(dl.conditions, rem),
      };
    });
    onChangeDraft({
      ...draft,
      lines: nextLines,
      updatedAt: new Date().toISOString(),
    });
  };

  const handlePhotoUpload = async (lineId: string, file: File | undefined) => {
    if (!file) return;
    setPhotoError(null);
    setUploadingLineId(lineId);
    try {
      const processed = await processProductPhotoFile(file);
      const url = URL.createObjectURL(processed.thumbnailBlob);
      onChangeDraft(
        updateDraftLine(draft, lineId, (line) => ({
          ...line,
          photos: [
            ...line.photos,
            {
              id: `rph-${Date.now().toString(36)}`,
              name: file.name,
              thumbnailUrl: url,
              sizeBytes: processed.thumbnailBlob.size,
            },
          ],
        })),
      );
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : "Could not process photo.",
      );
    } finally {
      setUploadingLineId(null);
    }
  };

  return (
    <div className="flex flex-col gap-3 pb-28">
      {/* Selected Invoice Context */}
      <section className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-edge-subtle bg-surface px-4 py-3 text-[13px]">
        <div className="min-w-0">
          <p className="font-bold text-fg-primary">
            {invoice.invoiceNumber} · {invoice.customerName}
          </p>
          <p className="text-[12px] text-fg-secondary">
            {invoice.date} · {invoice.priceMode.toUpperCase()} ·{" "}
            {invoice.paymentMethod.toUpperCase()}
          </p>
        </div>
        <button
          type="button"
          onClick={handleReturnAll}
          className="ds-focus-ring inline-flex min-h-[38px] items-center rounded-lg border border-edge-default bg-surface px-3 text-[12px] font-semibold text-fg-brand hover:bg-brand-primary-soft"
        >
          Full Return
        </button>
      </section>

      {photoError && (
        <p
          role="alert"
          className="rounded-lg border border-error-border bg-error-soft px-3 py-2 text-[12px] text-error-text"
        >
          {photoError}
        </p>
      )}

      {/* Invoice Lines */}
      <div className="flex flex-col gap-3">
        {invoice.lines.map((orig) => {
          const dl = draftByLineId.get(orig.lineId);
          if (!dl) return null;
          const remaining = getRemainingReturnableQty(orig);
          const lineValue = calculateLineReturnValuePaise(orig, dl.returnQty);
          const condSum = sumConditions(dl.conditions);
          const condMismatch =
            dl.selected && dl.returnQty > 0 && condSum !== dl.returnQty;

          return (
            <section
              key={orig.lineId}
              className={[
                "overflow-hidden rounded-xl border bg-surface transition-colors",
                dl.selected ? "border-brand-primary/60" : "border-edge-subtle",
              ].join(" ")}
            >
              <div className="flex items-start gap-3 p-3.5">
                <ProductThumbnail
                  photo={orig.photo}
                  alt={orig.productName}
                  size={44}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[14px] font-bold leading-snug text-fg-primary">
                      {orig.productName}
                    </p>
                    <label className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 text-[12px] font-semibold text-fg-brand">
                      <input
                        type="checkbox"
                        checked={dl.selected}
                        disabled={remaining === 0}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          const qty = checked
                            ? Math.max(1, dl.returnQty || 1)
                            : 0;
                          onChangeDraft(
                            updateDraftLine(draft, orig.lineId, (l) => ({
                              ...l,
                              selected: checked,
                              returnQty: Math.min(qty, remaining),
                              conditions: rebalanceConditionsToQty(
                                l.conditions,
                                Math.min(qty, remaining),
                              ),
                            })),
                          );
                        }}
                        className="h-5 w-5 accent-[var(--brand-primary)]"
                      />
                      <span>Return</span>
                    </label>
                  </div>

                  <p className="text-[11px] text-fg-muted">
                    {orig.sku} · Orig {orig.originalQty}
                    {orig.previouslyReturnedQty > 0
                      ? ` · Returned ${orig.previouslyReturnedQty}`
                      : ""}{" "}
                    · <strong>{remaining} remaining</strong>
                    {orig.trackingMode === "manual" ? " · Manual stock" : ""}
                  </p>
                  <p className="ds-numeric mt-0.5 text-[12px] text-fg-secondary">
                    Orig Price {formatINRPaise(orig.originalUnitPricePaise)}
                    {orig.allocatedDiscountPaise > 0
                      ? ` · Disc −${formatINRPaise(orig.allocatedDiscountPaise)}`
                      : ""}{" "}
                    · Net {formatINRPaise(orig.originalNetPaise)}
                  </p>
                </div>
              </div>

              {dl.selected && remaining > 0 && (
                <div className="flex flex-col gap-3 border-t border-edge-subtle bg-surface-subtle/50 p-3.5">
                  {/* Qty Control + Historical Return Value */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Decrease quantity for ${orig.productName}`}
                        onClick={() => {
                          const nextQty = Math.max(1, dl.returnQty - 1);
                          onChangeDraft(
                            updateDraftLine(draft, orig.lineId, (l) => ({
                              ...l,
                              returnQty: nextQty,
                              conditions: rebalanceConditionsToQty(
                                l.conditions,
                                nextQty,
                              ),
                            })),
                          );
                        }}
                        className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-lg border border-edge-default bg-surface text-fg-primary"
                      >
                        <Minus size={16} />
                      </button>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={remaining}
                        aria-label={`Return quantity for ${orig.productName}`}
                        value={dl.returnQty}
                        onChange={(e) => {
                          const parsed = Number.parseInt(
                            e.target.value || "0",
                            10,
                          );
                          const nextQty = Number.isFinite(parsed)
                            ? Math.max(0, Math.min(parsed, remaining))
                            : 0;
                          onChangeDraft(
                            updateDraftLine(draft, orig.lineId, (l) => ({
                              ...l,
                              returnQty: nextQty,
                              conditions: rebalanceConditionsToQty(
                                l.conditions,
                                nextQty,
                              ),
                            })),
                          );
                        }}
                        className="ds-numeric ds-focus-ring h-touch w-16 rounded-lg border border-edge-default bg-surface text-center text-[14px] font-bold text-fg-primary"
                      />
                      <button
                        type="button"
                        aria-label={`Increase quantity for ${orig.productName}`}
                        onClick={() => {
                          const nextQty = Math.min(remaining, dl.returnQty + 1);
                          onChangeDraft(
                            updateDraftLine(draft, orig.lineId, (l) => ({
                              ...l,
                              returnQty: nextQty,
                              conditions: rebalanceConditionsToQty(
                                l.conditions,
                                nextQty,
                              ),
                            })),
                          );
                        }}
                        className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-lg border border-edge-default bg-surface text-fg-primary"
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                    <div className="text-right">
                      <span className="block text-[11px] text-fg-muted">
                        Return Value
                      </span>
                      <span className="ds-numeric text-[15px] font-bold text-fg-brand">
                        {formatINRPaise(lineValue)}
                      </span>
                    </div>
                  </div>

                  {/* Condition Split */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[12px]">
                      <span className="font-semibold text-fg-primary">
                        Condition Split (Total {condSum}/{dl.returnQty})
                      </span>
                      {condMismatch && (
                        <StatusBadge variant="error">Mismatch</StatusBadge>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {CONDITION_KEYS.map((ck) => (
                        <label
                          key={ck}
                          className="flex items-center justify-between gap-2 rounded-lg border border-edge-default bg-surface px-2.5 py-1.5 text-[12px]"
                        >
                          <span className="min-w-0 truncate text-fg-secondary">
                            {RETURN_CONDITION_LABELS[ck]}
                          </span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={dl.returnQty}
                            value={dl.conditions[ck]}
                            onChange={(e) => {
                              const val = Math.max(
                                0,
                                Number.parseInt(e.target.value || "0", 10) || 0,
                              );
                              onChangeDraft(
                                updateDraftLine(draft, orig.lineId, (l) => ({
                                  ...l,
                                  conditions: {
                                    ...l.conditions,
                                    [ck]: Math.min(val, dl.returnQty),
                                  },
                                })),
                              );
                            }}
                            className="ds-numeric ds-focus-ring h-8 w-12 rounded border border-edge-default text-center text-[13px] font-bold text-fg-primary"
                          />
                        </label>
                      ))}
                    </div>
                    <p className="mt-1 text-[11px] text-fg-muted">
                      Stock is not mutated in Phase 15.1. Only Good Condition is
                      eligible to return to sellable stock after confirmation.
                    </p>
                  </div>

                  {/* Reason & Notes */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label className="flex flex-col gap-1 text-[12px] font-semibold text-fg-primary">
                      Return Reason *
                      <select
                        value={dl.reason}
                        onChange={(e) =>
                          onChangeDraft(
                            updateDraftLine(draft, orig.lineId, (l) => ({
                              ...l,
                              reason: e.target.value as ReturnReason | "",
                            })),
                          )
                        }
                        className="ds-focus-ring min-h-touch rounded-lg border border-edge-default bg-surface px-2.5 text-[13px] font-normal text-fg-primary"
                      >
                        <option value="">Select reason...</option>
                        {RETURN_REASONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-[12px] font-semibold text-fg-primary">
                      Notes {dl.reason === "Other" ? "*" : "(Optional)"}
                      <input
                        type="text"
                        placeholder={
                          dl.reason === "Other"
                            ? "Required for Other..."
                            : "Add inspection note"
                        }
                        value={dl.notes}
                        onChange={(e) =>
                          onChangeDraft(
                            updateDraftLine(draft, orig.lineId, (l) => ({
                              ...l,
                              notes: e.target.value,
                            })),
                          )
                        }
                        className="ds-focus-ring min-h-touch rounded-lg border border-edge-default bg-surface px-3 text-[13px] font-normal text-fg-primary"
                      />
                    </label>
                  </div>

                  {/* Optional Inspection Photos (reusing Phase 07.2 compression) */}
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="ds-focus-ring inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-edge-default bg-surface px-3 text-[12px] font-semibold text-fg-primary hover:bg-surface-subtle">
                      <Camera size={15} className="text-fg-brand" />
                      <span>
                        {uploadingLineId === orig.lineId
                          ? "Compressing..."
                          : "Add Photo"}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        disabled={uploadingLineId === orig.lineId}
                        onChange={(e) => {
                          void handlePhotoUpload(
                            orig.lineId,
                            e.target.files?.[0],
                          );
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {dl.photos.map((ph) => (
                      <div key={ph.id} className="relative">
                        <img
                          src={ph.thumbnailUrl}
                          alt={ph.name}
                          className="h-10 w-10 rounded-lg border border-edge-default object-cover"
                        />
                        <button
                          type="button"
                          aria-label="Remove photo"
                          onClick={() =>
                            onChangeDraft(
                              updateDraftLine(draft, orig.lineId, (l) => ({
                                ...l,
                                photos: l.photos.filter((p) => p.id !== ph.id),
                              })),
                            )
                          }
                          className="absolute -right-1.5 -top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-error-text text-white"
                        >
                          <Trash2 size={10} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Inline validation summary */}
      {totals.validationErrors.length > 0 && (
        <ul className="rounded-xl border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[12px] leading-5 text-warning-text">
          {totals.validationErrors.map((err) => (
            <li key={err}>• {err}</li>
          ))}
        </ul>
      )}

      {/* Sticky Bottom Actions */}
      <div className="fixed inset-x-0 bottom-[var(--returns-bottom,0px)] z-30 border-t border-edge-subtle bg-surface/95 px-4 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-[11px] text-fg-muted">
              {totals.totalReturnQty} pcs selected
            </p>
            <p className="ds-numeric text-[17px] font-bold text-fg-brand">
              {formatINRPaise(totals.totalReturnPaise)}
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onSaveDraft}
              className="min-h-touch px-3"
            >
              Save Draft
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={!totals.canReview}
              data-testid="sales-returns-review-btn"
              onClick={onReview}
              className="min-h-touch px-4"
            >
              Review
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
