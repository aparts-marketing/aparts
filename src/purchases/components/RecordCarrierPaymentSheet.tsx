import { CheckCircle2, Truck, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "../../design-system";
import { parseOptionalPriceToPaise } from "../../products/productPricing";
import type { SupplierPaymentMethod } from "../../suppliers/types/supplier";
import { formatSupplierAmount } from "../../suppliers/utils/supplierFormatting";
import type { DerivedPhase11Purchase } from "../types/phase114";
import { getTodayIstIsoDate } from "../utils/purchaseCalculations";

export interface RecordCarrierPaymentSheetProps {
  open: boolean;
  derived: DerivedPhase11Purchase | null;
  amountsHidden: boolean;
  onConfirm: (params: {
    purchaseId: string;
    operationId: string;
    paymentDate: string;
    method: SupplierPaymentMethod;
    amountPaise: number;
    reference: string;
    notes: string;
  }) => Promise<void> | void;
  onClose: () => void;
}

const METHODS: readonly SupplierPaymentMethod[] = [
  "Cash",
  "UPI",
  "Bank Transfer",
];

/**
 * Separate External Carrier / Driver payment sheet.
 * NEVER reduces supplier outstanding balance!
 */
export function RecordCarrierPaymentSheet({
  open,
  derived,
  amountsHidden,
  onConfirm,
  onClose,
}: RecordCarrierPaymentSheetProps) {
  const [paymentDate, setPaymentDate] = useState(getTodayIstIsoDate());
  const [method, setMethod] = useState<SupplierPaymentMethod>("Cash");
  const [amountInput, setAmountInput] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const opIdRef = useRef("");

  useEffect(() => {
    if (!open || !derived) return;
    setPaymentDate(getTodayIstIsoDate());
    setMethod("Cash");
    setAmountInput(
      derived.carrierBalancePaise > 0
        ? derived.carrierBalancePaise % 100 === 0
          ? String(derived.carrierBalancePaise / 100)
          : (derived.carrierBalancePaise / 100).toFixed(2)
        : "",
    );
    setReference("");
    setNotes("");
    setError(null);
    opIdRef.current = `op-cpay-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }, [derived, open]);

  if (!open || !derived || typeof document === "undefined") return null;

  const handleConfirm = async () => {
    if (submitting) return;
    const parsed = parseOptionalPriceToPaise(amountInput);
    if (parsed.status !== "valid" || !parsed.paise || parsed.paise <= 0) {
      setError("Enter a valid payment amount greater than ₹0.");
      return;
    }
    if (parsed.paise > derived.carrierBalancePaise) {
      setError("Amount cannot exceed remaining transport balance.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm({
        purchaseId: derived.purchase.id,
        operationId: opIdRef.current,
        paymentDate,
        method,
        amountPaise: parsed.paise,
        reference,
        notes,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Carrier payment failed.");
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
        data-testid="record-carrier-payment-sheet"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-edge-subtle px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-info-soft text-info-text">
              <Truck size={17} strokeWidth={2} />
            </span>
            <div>
              <h2 className="text-[16px] font-bold text-fg-primary">
                Pay External Carrier
              </h2>
              <p className="text-[12px] text-fg-secondary">
                {derived.purchase.carrierName || "External Carrier"} · Bill #
                {derived.purchase.billRef}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close carrier payment"
            onClick={() => !submitting && onClose()}
            className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle"
          >
            <X size={20} strokeWidth={1.9} />
          </button>
        </div>

        <div className="flex flex-col gap-3 p-4">
          {error && (
            <p
              role="alert"
              className="rounded-lg border border-error-border bg-error-soft px-3 py-2 text-[12px] font-medium text-error-text"
            >
              {error}
            </p>
          )}
          <div className="rounded-xl border border-info-border bg-info-soft px-3.5 py-2.5 text-[12px] text-info-text">
            Remaining carrier balance:{" "}
            <strong className="ds-numeric text-[14px]">
              {formatSupplierAmount(derived.carrierBalancePaise, amountsHidden)}
            </strong>
            . Paying the carrier will <strong>never</strong> reduce the
            supplier&rsquo;s outstanding balance.
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1 text-[12px] font-semibold">
              <span>Date</span>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="ds-focus-ring min-h-touch rounded-lg border border-edge-default px-2.5 text-[13px]"
              />
            </label>
            <label className="flex flex-col gap-1 text-[12px] font-semibold">
              <span>Amount (₹)</span>
              <input
                type="text"
                inputMode="decimal"
                data-testid="carrier-payment-amount"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="ds-focus-ring ds-numeric min-h-touch rounded-lg border border-edge-default px-3 text-[15px] font-bold"
              />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {METHODS.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={method === m}
                onClick={() => setMethod(m)}
                className={[
                  "ds-focus-ring min-h-[40px] rounded-lg border text-[12px] font-semibold",
                  method === m
                    ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                    : "border-edge-default bg-surface text-fg-secondary",
                ].join(" ")}
              >
                {m}
              </button>
            ))}
          </div>
          <input
            type="text"
            placeholder="Reference (optional)"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            className="ds-focus-ring min-h-[40px] rounded-lg border border-edge-default px-3 text-[13px]"
          />
          <input
            type="text"
            placeholder="Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="ds-focus-ring min-h-[40px] rounded-lg border border-edge-default px-3 text-[13px]"
          />
        </div>

        <div className="flex items-center gap-2.5 border-t border-edge-subtle px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3">
          <Button
            type="button"
            variant="outline"
            disabled={submitting}
            onClick={onClose}
            className="min-h-touch flex-1"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            leadingIcon={<CheckCircle2 />}
            disabled={submitting}
            data-testid="confirm-carrier-payment"
            onClick={() => void handleConfirm()}
            className="min-h-touch flex-1"
          >
            {submitting ? "Saving..." : "Confirm Carrier Payment"}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
