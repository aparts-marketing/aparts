import { AlertTriangle, CheckCircle2, PackageCheck, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button, StatusBadge } from "../../design-system";
import { ProductThumbnail } from "../../home/ProductThumbnail";
import type {
  DerivedPhase11Purchase,
  MockInventoryCostState,
} from "../types/phase114";
import { getTodayIstIsoDate } from "../utils/purchaseCalculations";

export interface GoodsReceiptSheetProps {
  open: boolean;
  derived: DerivedPhase11Purchase | null;
  inventoryBySku: Readonly<Record<string, MockInventoryCostState>>;
  onConfirm: (params: {
    purchaseId: string;
    operationId: string;
    receiptDate: string;
    quantitiesByLineId: Record<string, number>;
    manualStatusByLineId: Record<string, string>;
    notes: string;
  }) => Promise<void> | void;
  onClose: () => void;
}

const MANUAL_LEVELS = [
  "High",
  "Medium",
  "Low",
  "Very Low",
  "Out of Stock",
] as const;

function makeOpId(): string {
  return `op-grn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Partial & Full Goods Receipt workflow.
 * Strictly prevents negative, fractional, excess, empty, or duplicate receipts.
 * Preserves manual tracking mode without inventing quantities.
 */
export function GoodsReceiptSheet({
  open,
  derived,
  inventoryBySku,
  onConfirm,
  onClose,
}: GoodsReceiptSheetProps) {
  const [qtyInputs, setQtyInputs] = useState<Record<string, string>>({});
  const [manualStatuses, setManualStatuses] = useState<Record<string, string>>(
    {},
  );
  const [receiptDate, setReceiptDate] = useState(getTodayIstIsoDate());
  const [notes, setNotes] = useState("");
  const [step, setStep] = useState<"entry" | "review">("entry");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const opIdRef = useRef<string>(makeOpId());

  useEffect(() => {
    if (!open || !derived) return;
    const initQty: Record<string, string> = {};
    const initManual: Record<string, string> = {};
    for (const l of derived.purchase.lines) {
      initQty[l.id] = "";
      const inv = inventoryBySku[l.productSku.toUpperCase()];
      if (inv?.trackingMode === "manual" && inv.manualLevel) {
        initManual[l.id] = inv.manualLevel;
      }
    }
    setQtyInputs(initQty);
    setManualStatuses(initManual);
    setReceiptDate(getTodayIstIsoDate());
    setNotes("");
    setStep("entry");
    setError(null);
    opIdRef.current = makeOpId();

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [derived, inventoryBySku, onClose, open, submitting]);

  const parsedLines = useMemo(() => {
    if (!derived) return [];
    return derived.purchase.lines.map((line) => {
      const remaining = Math.max(0, line.billedQty - line.receivedQty);
      const raw = (qtyInputs[line.id] ?? "").trim();
      let qty = 0;
      let lineError: string | null = null;
      if (raw !== "") {
        if (!/^\d+$/.test(raw)) {
          lineError = raw.startsWith("-")
            ? "Cannot be negative."
            : "Whole numbers only.";
        } else {
          qty = Number.parseInt(raw, 10);
          if (qty > remaining) {
            lineError = `Max ${remaining} remaining (excess goods blocked).`;
          }
        }
      }
      const inv = inventoryBySku[line.productSku.toUpperCase()];
      return {
        line,
        remaining,
        qty,
        lineError,
        inv,
      };
    });
  }, [derived, inventoryBySku, qtyInputs]);

  if (!open || !derived || typeof document === "undefined") return null;

  const totalReceivingNow = parsedLines.reduce((s, p) => s + p.qty, 0);
  const totalAfterReceipt = derived.totalReceivedQty + totalReceivingNow;
  const pendingAfterReceipt = Math.max(
    0,
    derived.totalBilledQty - totalAfterReceipt,
  );
  const hasAnyError = parsedLines.some((p) => Boolean(p.lineError));

  const fillAllRemaining = () => {
    const next: Record<string, string> = {};
    for (const p of parsedLines) {
      next[p.line.id] = p.remaining > 0 ? String(p.remaining) : "";
    }
    setQtyInputs(next);
    setError(null);
  };

  const clearAll = () => {
    const next: Record<string, string> = {};
    for (const p of parsedLines) {
      next[p.line.id] = "";
    }
    setQtyInputs(next);
    setError(null);
  };

  const handleReview = () => {
    if (hasAnyError) {
      setError("Fix the highlighted quantity errors before reviewing.");
      return;
    }
    if (totalReceivingNow <= 0) {
      setError("Enter at least one quantity to receive.");
      return;
    }
    setError(null);
    setStep("review");
  };

  const handleConfirm = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const quantitiesByLineId: Record<string, number> = {};
      for (const p of parsedLines) {
        if (p.qty > 0) quantitiesByLineId[p.line.id] = p.qty;
      }
      await onConfirm({
        purchaseId: derived.purchase.id,
        operationId: opIdRef.current,
        receiptDate,
        quantitiesByLineId,
        manualStatusByLineId: manualStatuses,
        notes,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to confirm receipt.",
      );
      setStep("entry");
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      role="presentation"
      onClick={() => !submitting && onClose()}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#142338]/50 sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="goods-receipt-title"
        data-testid="goods-receipt-sheet"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-xl sm:rounded-2xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-edge-subtle px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-primary-soft text-fg-brand">
              <PackageCheck size={17} strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <h2
                id="goods-receipt-title"
                className="truncate text-[16px] font-bold text-fg-primary"
              >
                {step === "review" ? "Review Goods Receipt" : "Receive Goods"}
              </h2>
              <p className="truncate text-[12px] text-fg-secondary">
                Bill #{derived.purchase.billRef} ·{" "}
                {derived.purchase.supplierNameSnapshot}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close goods receipt"
            onClick={() => !submitting && onClose()}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
          >
            <X size={20} strokeWidth={1.9} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
          {error && (
            <p
              role="alert"
              data-testid="goods-receipt-error"
              className="rounded-lg border border-error-border bg-error-soft px-3 py-2 text-[12px] font-medium text-error-text"
            >
              {error}
            </p>
          )}

          {step === "entry" ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-[12px] font-semibold text-fg-primary">
                  <span>Receipt Date</span>
                  <input
                    type="date"
                    value={receiptDate}
                    onChange={(e) => setReceiptDate(e.target.value)}
                    className="ds-focus-ring min-h-[38px] rounded-md border border-edge-default bg-surface px-2.5 text-[13px]"
                  />
                </label>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    data-testid="receive-all-remaining"
                    onClick={fillAllRemaining}
                    className="min-h-[38px] px-3 text-[12px]"
                  >
                    Receive All Remaining
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={clearAll}
                    className="min-h-[38px] px-3 text-[12px]"
                  >
                    Clear
                  </Button>
                </div>
              </div>

              <ul className="flex flex-col gap-2.5">
                {parsedLines.map(({ line, remaining, lineError, inv }) => (
                  <li
                    key={line.id}
                    className={[
                      "flex flex-col gap-2.5 rounded-xl border p-3",
                      lineError ? "border-error-border" : "border-edge-subtle",
                    ].join(" ")}
                  >
                    <div className="flex items-start gap-3">
                      <ProductThumbnail
                        photo={
                          typeof line.photoIndex === "number"
                            ? line.photoIndex
                            : null
                        }
                        size={48}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-[13px] font-semibold text-fg-primary">
                          {line.productName}
                        </p>
                        <p className="text-[11px] text-fg-muted">
                          {line.productSku} · Landed ₹
                          {(line.landedUnitCostPaise / 100).toFixed(2)}/pc
                        </p>
                        <p className="ds-numeric mt-1 text-[12px] text-fg-secondary">
                          Billed: {line.billedQty} · Prev. Rec:{" "}
                          {line.receivedQty} ·{" "}
                          <strong className="text-warning-text">
                            Remaining: {remaining}
                          </strong>
                        </p>
                        {inv?.avgCostPaise === null &&
                          inv?.trackingMode === "counted" &&
                          (inv.qty ?? 0) > 0 && (
                            <StatusBadge variant="warning" className="mt-1">
                              Unknown historical cost
                            </StatusBadge>
                          )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-edge-subtle pt-2">
                      <label className="flex items-center gap-2 text-[12px] font-semibold text-fg-primary">
                        <span>Receiving Now</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          disabled={remaining === 0}
                          placeholder="0"
                          data-testid={`receive-qty-${line.productSku}`}
                          value={qtyInputs[line.id] ?? ""}
                          onChange={(e) => {
                            setQtyInputs((prev) => ({
                              ...prev,
                              [line.id]: e.target.value,
                            }));
                            setError(null);
                          }}
                          className="ds-focus-ring ds-numeric min-h-[40px] w-24 rounded-md border border-edge-default bg-surface px-2.5 text-center text-[14px] font-semibold"
                        />
                      </label>

                      {inv?.trackingMode === "manual" && (
                        <label className="flex items-center gap-1.5 text-[11px] text-fg-secondary">
                          <span>Status:</span>
                          <select
                            value={manualStatuses[line.id] ?? "Medium"}
                            onChange={(e) =>
                              setManualStatuses((prev) => ({
                                ...prev,
                                [line.id]: e.target.value,
                              }))
                            }
                            className="ds-focus-ring min-h-[36px] rounded-md border border-edge-default bg-surface px-2 text-[12px]"
                          >
                            {MANUAL_LEVELS.map((lvl) => (
                              <option key={lvl} value={lvl}>
                                {lvl}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>
                    {lineError && (
                      <p
                        role="alert"
                        className="text-[11px] font-medium text-error-text"
                      >
                        {lineError}
                      </p>
                    )}
                  </li>
                ))}
              </ul>

              <label className="flex flex-col gap-1 text-[12px] font-semibold text-fg-primary">
                <span>Receipt Notes (optional)</span>
                <textarea
                  rows={2}
                  placeholder="Condition remarks or shortage notes..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="ds-focus-ring rounded-lg border border-edge-default bg-surface px-3 py-2 text-[13px] font-normal"
                />
              </label>

              {pendingAfterReceipt > 0 && totalReceivingNow > 0 && (
                <div className="flex items-start gap-2 rounded-lg border border-warning-border bg-warning-soft/70 px-3 py-2 text-[12px] text-warning-text">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                  <span>
                    Shortage summary — Billed: {derived.totalBilledQty}, Total
                    Received: {totalAfterReceipt}, Pending:{" "}
                    {pendingAfterReceipt}. Pending items stay open for a future
                    receipt; the supplier bill is not reduced automatically.
                  </span>
                </div>
              )}
            </>
          ) : (
            <div
              data-testid="goods-receipt-review"
              className="flex flex-col gap-3"
            >
              <div className="rounded-xl border border-edge-subtle bg-surface-subtle p-3.5 text-[13px]">
                <p className="font-semibold text-fg-primary">
                  Confirm stock increase of{" "}
                  <span className="ds-numeric text-fg-brand">
                    {totalReceivingNow} pcs
                  </span>
                </p>
                <p className="mt-0.5 text-[12px] text-fg-secondary">
                  Billed: {derived.totalBilledQty} · Received after this:{" "}
                  {totalAfterReceipt} · Pending: {pendingAfterReceipt}
                </p>
              </div>
              <ul className="divide-y divide-edge-subtle rounded-xl border border-edge-subtle">
                {parsedLines
                  .filter((p) => p.qty > 0)
                  .map(({ line, qty, inv }) => (
                    <li
                      key={line.id}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-[13px]"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-fg-primary">
                          {line.productName}
                        </p>
                        <p className="text-[11px] text-fg-muted">
                          {line.productSku}
                          {inv?.trackingMode === "manual"
                            ? ` · Manual status: ${manualStatuses[line.id] ?? inv.manualLevel}`
                            : ""}
                        </p>
                      </div>
                      <span className="ds-numeric font-bold text-success-text">
                        +{qty} pcs
                      </span>
                    </li>
                  ))}
              </ul>
              <p className="text-[11px] text-fg-muted">
                This updates simulated preview inventory, stock movements, and
                weighted average cost only. Retail and wholesale prices are
                never modified automatically.
              </p>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2.5 border-t border-edge-subtle px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3">
          {step === "entry" ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="min-h-touch flex-1"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                data-testid="review-receipt-button"
                onClick={handleReview}
                className="min-h-touch flex-1"
              >
                Review Receipt
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => setStep("entry")}
                className="min-h-touch flex-1"
              >
                Back
              </Button>
              <Button
                type="button"
                variant="primary"
                leadingIcon={<CheckCircle2 />}
                data-testid="confirm-receipt-button"
                disabled={submitting}
                onClick={() => void handleConfirm()}
                className="min-h-touch flex-1"
              >
                {submitting ? "Confirming..." : "Confirm Receipt"}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
