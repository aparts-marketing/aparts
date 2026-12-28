import { CheckCircle2, Wallet, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "../../design-system";
import { parseOptionalPriceToPaise } from "../../products/productPricing";
import type { SupplierPaymentMethod } from "../../suppliers/types/supplier";
import {
  formatSupplierAmount,
  formatSupplierDate,
} from "../../suppliers/utils/supplierFormatting";
import { getTodayIstIsoDate } from "../utils/purchaseCalculations";
import {
  suggestOldestFirstAllocations,
  validateSupplierPaymentAllocation,
  type OutstandingBillAllocationCandidate,
} from "../utils/paymentAllocation";

export interface RecordSupplierPaymentSheetProps {
  open: boolean;
  supplierId: string;
  supplierName: string;
  outstandingBills: readonly OutstandingBillAllocationCandidate[];
  /** Optional specific bill ID preselected when launched from Purchase Details / Bill Breakdown. */
  preselectedPurchaseId?: string | null;
  amountsHidden: boolean;
  onConfirm: (params: {
    supplierId: string;
    operationId: string;
    paymentDate: string;
    method: SupplierPaymentMethod;
    paymentAmountPaise: number;
    allocationByPurchaseId: Record<string, number>;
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

function makeOpId(): string {
  return `op-spay-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function paiseToInput(paise: number): string {
  if (paise <= 0) return "";
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}

/**
 * Direct Supplier Payment sheet with full/partial/multi-bill allocation preview.
 * Strictly blocks overpayments and never touches external carrier balances.
 */
export function RecordSupplierPaymentSheet({
  open,
  supplierId,
  supplierName,
  outstandingBills,
  preselectedPurchaseId = null,
  amountsHidden,
  onConfirm,
  onClose,
}: RecordSupplierPaymentSheetProps) {
  const [paymentDate, setPaymentDate] = useState(getTodayIstIsoDate());
  const [method, setMethod] = useState<SupplierPaymentMethod>("UPI");
  const [amountInput, setAmountInput] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [allocInputs, setAllocInputs] = useState<Record<string, string>>({});
  const [step, setStep] = useState<"entry" | "confirm">("entry");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const opIdRef = useRef(makeOpId());

  const totalOutstandingPaise = useMemo(
    () => outstandingBills.reduce((s, b) => s + b.balancePaise, 0),
    [outstandingBills],
  );

  useEffect(() => {
    if (!open) return;
    setPaymentDate(getTodayIstIsoDate());
    setMethod("UPI");
    setReference("");
    setNotes("");
    setStep("entry");
    setError(null);
    opIdRef.current = makeOpId();

    const initAlloc: Record<string, string> = {};
    if (preselectedPurchaseId) {
      const target = outstandingBills.find(
        (b) => b.purchaseId === preselectedPurchaseId,
      );
      if (target) {
        setAmountInput(paiseToInput(target.balancePaise));
        initAlloc[target.purchaseId] = paiseToInput(target.balancePaise);
      } else {
        setAmountInput("");
      }
    } else {
      setAmountInput("");
    }
    setAllocInputs(initAlloc);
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
  }, [onClose, open, outstandingBills, preselectedPurchaseId, submitting]);

  if (!open || typeof document === "undefined") return null;

  const parsedPayment = parseOptionalPriceToPaise(amountInput);
  const paymentPaise =
    parsedPayment.status === "valid" ? parsedPayment.paise : null;

  const allocPaiseMap: Record<string, number> = {};
  for (const [pid, raw] of Object.entries(allocInputs)) {
    const p = parseOptionalPriceToPaise(raw);
    if (p.status === "valid" && p.paise && p.paise > 0) {
      allocPaiseMap[pid] = p.paise;
    }
  }
  const totalAllocatedPaise = Object.values(allocPaiseMap).reduce(
    (s, n) => s + n,
    0,
  );

  const applyPayFull = () => {
    setAmountInput(paiseToInput(totalOutstandingPaise));
    const suggested = suggestOldestFirstAllocations(
      outstandingBills,
      totalOutstandingPaise,
    );
    const next: Record<string, string> = {};
    for (const [pid, paise] of Object.entries(suggested)) {
      next[pid] = paiseToInput(paise);
    }
    setAllocInputs(next);
    setError(null);
  };

  const applyAutoAllocateOldestFirst = () => {
    if (!paymentPaise || paymentPaise <= 0) {
      setError("Enter a payment amount first.");
      return;
    }
    const suggested = suggestOldestFirstAllocations(
      outstandingBills,
      paymentPaise,
    );
    const next: Record<string, string> = {};
    for (const [pid, paise] of Object.entries(suggested)) {
      next[pid] = paiseToInput(paise);
    }
    setAllocInputs(next);
    setError(null);
  };

  const handleReview = () => {
    const check = validateSupplierPaymentAllocation({
      paymentAmountPaise: paymentPaise,
      outstandingBills,
      allocationByPurchaseId: allocPaiseMap,
    });
    if (!check.valid) {
      setError(check.error!);
      return;
    }
    setError(null);
    setStep("confirm");
  };

  const handleConfirm = async () => {
    if (submitting || paymentPaise === null) return;
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm({
        supplierId,
        operationId: opIdRef.current,
        paymentDate,
        method,
        paymentAmountPaise: paymentPaise,
        allocationByPurchaseId: allocPaiseMap,
        reference,
        notes,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment failed.");
      setStep("entry");
    } finally {
      setSubmitting(false);
    }
  };

  const remainingAfter = Math.max(
    0,
    totalOutstandingPaise - (paymentPaise ?? 0),
  );

  return createPortal(
    <div
      role="presentation"
      onClick={() => !submitting && onClose()}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#142338]/50 sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="record-supplier-payment-title"
        data-testid="record-supplier-payment-sheet"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-xl sm:rounded-2xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-edge-subtle px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-success-soft text-success-text">
              <Wallet size={17} strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <h2
                id="record-supplier-payment-title"
                className="truncate text-[16px] font-bold text-fg-primary"
              >
                {step === "confirm"
                  ? "Confirm Supplier Payment"
                  : "Record Supplier Payment"}
              </h2>
              <p className="truncate text-[12px] text-fg-secondary">
                {supplierName}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close payment form"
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
              data-testid="supplier-payment-error"
              className="rounded-lg border border-error-border bg-error-soft px-3 py-2 text-[12px] font-medium text-error-text"
            >
              {error}
            </p>
          )}

          {outstandingBills.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-fg-secondary">
              No outstanding bills remain for this supplier.
            </p>
          ) : step === "entry" ? (
            <>
              <div className="flex items-center justify-between rounded-xl border border-warning-border bg-warning-soft/60 px-3.5 py-2.5 text-[13px]">
                <span className="font-medium text-warning-text">
                  Total Outstanding
                </span>
                <span className="ds-numeric text-[16px] font-bold text-fg-primary">
                  {formatSupplierAmount(totalOutstandingPaise, amountsHidden)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1 text-[12px] font-semibold text-fg-primary">
                  <span>Payment Date</span>
                  <input
                    type="date"
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="ds-focus-ring min-h-touch rounded-lg border border-edge-default bg-surface px-2.5 text-[13px]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[12px] font-semibold text-fg-primary">
                  <span>Payment Amount (₹)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0.00"
                    data-testid="supplier-payment-amount"
                    value={amountInput}
                    onChange={(e) => {
                      setAmountInput(e.target.value);
                      setError(null);
                    }}
                    className="ds-focus-ring ds-numeric min-h-touch rounded-lg border border-edge-default bg-surface px-3 text-[15px] font-bold"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  data-testid="pay-full-balance"
                  onClick={applyPayFull}
                  className="min-h-[38px] px-3 text-[12px]"
                >
                  Pay Full Balance
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  data-testid="auto-allocate-oldest"
                  onClick={applyAutoAllocateOldestFirst}
                  className="min-h-[38px] px-3 text-[12px]"
                >
                  Auto-Allocate Oldest First
                </Button>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-fg-primary">
                  Payment Method
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {METHODS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={method === m}
                      data-testid={`payment-method-${m}`}
                      onClick={() => setMethod(m)}
                      className={[
                        "ds-focus-ring min-h-[40px] rounded-lg border text-[12px] font-semibold transition-colors",
                        method === m
                          ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                          : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle",
                      ].join(" ")}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <section className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-semibold text-fg-primary">
                    Bill Allocation
                  </span>
                  <span
                    className={[
                      "ds-numeric font-semibold",
                      paymentPaise !== null &&
                      totalAllocatedPaise === paymentPaise
                        ? "text-success-text"
                        : "text-warning-text",
                    ].join(" ")}
                  >
                    Allocated:{" "}
                    {formatSupplierAmount(totalAllocatedPaise, amountsHidden)}
                  </span>
                </div>
                <ul className="divide-y divide-edge-subtle rounded-xl border border-edge-subtle">
                  {outstandingBills.map((bill) => (
                    <li
                      key={bill.purchaseId}
                      className="flex items-center justify-between gap-2 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-fg-primary">
                          Bill #{bill.billRef}
                        </p>
                        <p className="text-[11px] text-fg-secondary">
                          {formatSupplierDate(bill.billDate)} · Due{" "}
                          {formatSupplierAmount(
                            bill.balancePaise,
                            amountsHidden,
                          )}
                        </p>
                      </div>
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="0"
                        data-testid={`alloc-input-${bill.purchaseId}`}
                        value={allocInputs[bill.purchaseId] ?? ""}
                        onChange={(e) => {
                          setAllocInputs((prev) => ({
                            ...prev,
                            [bill.purchaseId]: e.target.value,
                          }));
                          setError(null);
                        }}
                        className="ds-focus-ring ds-numeric min-h-[40px] w-28 rounded-md border border-edge-default bg-surface px-2.5 text-right text-[13px] font-semibold"
                      />
                    </li>
                  ))}
                </ul>
              </section>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-[12px] font-semibold text-fg-primary">
                  <span>Reference (optional)</span>
                  <input
                    type="text"
                    placeholder="UPI / Cheque / Ref"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    className="ds-focus-ring min-h-[40px] rounded-lg border border-edge-default bg-surface px-3 text-[13px] font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[12px] font-semibold text-fg-primary">
                  <span>Notes (optional)</span>
                  <input
                    type="text"
                    placeholder="Payment remarks"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="ds-focus-ring min-h-[40px] rounded-lg border border-edge-default bg-surface px-3 text-[13px] font-normal"
                  />
                </label>
              </div>
            </>
          ) : (
            <div
              data-testid="supplier-payment-confirm-step"
              className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface-subtle p-3.5 text-[13px]"
            >
              <dl className="flex flex-col gap-1.5">
                <div className="flex justify-between">
                  <dt className="text-fg-secondary">Supplier</dt>
                  <dd className="font-semibold text-fg-primary">
                    {supplierName}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-fg-secondary">Method</dt>
                  <dd className="font-semibold text-fg-primary">{method}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-fg-secondary">Previous Outstanding</dt>
                  <dd className="ds-numeric font-medium">
                    {formatSupplierAmount(totalOutstandingPaise, amountsHidden)}
                  </dd>
                </div>
                <div className="flex justify-between text-success-text">
                  <dt className="font-semibold">Payment</dt>
                  <dd className="ds-numeric font-bold">
                    {formatSupplierAmount(paymentPaise ?? 0, amountsHidden)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-edge-subtle pt-1.5">
                  <dt className="font-bold text-fg-primary">
                    Remaining Outstanding
                  </dt>
                  <dd className="ds-numeric font-bold text-warning-text">
                    {formatSupplierAmount(remainingAfter, amountsHidden)}
                  </dd>
                </div>
              </dl>
              <ul className="divide-y divide-edge-subtle rounded-lg border border-edge-subtle bg-surface">
                {outstandingBills
                  .filter((b) => (allocPaiseMap[b.purchaseId] ?? 0) > 0)
                  .map((b) => (
                    <li
                      key={b.purchaseId}
                      className="flex justify-between px-3 py-2 text-[12px]"
                    >
                      <span>Bill #{b.billRef}</span>
                      <span className="ds-numeric font-semibold">
                        {formatSupplierAmount(
                          allocPaiseMap[b.purchaseId]!,
                          amountsHidden,
                        )}
                      </span>
                    </li>
                  ))}
              </ul>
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
                disabled={outstandingBills.length === 0}
                data-testid="review-supplier-payment"
                onClick={handleReview}
                className="min-h-touch flex-1"
              >
                Review Payment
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
                disabled={submitting}
                data-testid="confirm-supplier-payment"
                onClick={() => void handleConfirm()}
                className="min-h-touch flex-1"
              >
                {submitting ? "Posting..." : "Confirm Payment"}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
