import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "../design-system/components";
import { formatINRPaise } from "../home/CurrencyFormatter";
import { createSalesOperationId } from "./salesRepositoryAdapter";
import { canReceiveInvoicePayment, parseRupeesToPaise } from "./salesRules";
import type {
  InvoicePaymentEntry,
  PostedInvoiceRecord,
  ReceiveInvoicePaymentInput,
  SalesPermissionRole,
} from "./types";

export interface ReceivePaymentModalProps {
  invoice: PostedInvoiceRecord | null;
  role: SalesPermissionRole;
  actorName: string;
  onClose: () => void;
  onSubmit: (
    input: ReceiveInvoicePaymentInput,
  ) =>
    | { ok: true; payment: InvoicePaymentEntry; updatedInvoice: PostedInvoiceRecord }
    | { ok: false; error: string };
}

export function ReceivePaymentModal({
  invoice,
  role,
  actorName,
  onClose,
  onSubmit,
}: ReceivePaymentModalProps) {
  const [step, setStep] = useState<"form" | "confirm">("form");
  const [method, setMethod] = useState<"cash" | "upi">("cash");
  const [amountInput, setAmountInput] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const opIdRef = useRef(createSalesOperationId("rcpt"));

  useEffect(() => {
    if (!invoice) return;
    setStep("form");
    setMethod("cash");
    setAmountInput(
      invoice.remainingBalancePaise > 0
        ? String(invoice.remainingBalancePaise / 100)
        : "",
    );
    setReference("");
    setNotes("");
    setError(null);
    setSubmitting(false);
    opIdRef.current = createSalesOperationId("rcpt");
  }, [invoice?.id]);

  useEffect(() => {
    if (!invoice) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [invoice, onClose]);

  if (!invoice || typeof document === "undefined") return null;

  const allowed = canReceiveInvoicePayment(role);
  const parsedPaise = parseRupeesToPaise(amountInput);
  const remainingAfter =
    parsedPaise !== null
      ? invoice.remainingBalancePaise - parsedPaise
      : invoice.remainingBalancePaise;

  const handleReview = () => {
    if (!allowed) {
      setError("You do not have permission to receive payments.");
      return;
    }
    if (invoice.paymentStatus === "cancelled") {
      setError("Cannot receive payment on a cancelled invoice.");
      return;
    }
    if (invoice.remainingBalancePaise <= 0) {
      setError("Invoice is already fully settled.");
      return;
    }
    if (parsedPaise === null || parsedPaise <= 0) {
      setError("Enter a valid payment amount greater than ₹0.");
      return;
    }
    if (parsedPaise > invoice.remainingBalancePaise) {
      setError(
        `Amount cannot exceed remaining balance (${formatINRPaise(invoice.remainingBalancePaise)}).`,
      );
      return;
    }
    setError(null);
    setStep("confirm");
  };

  const handleConfirm = () => {
    if (submitting || parsedPaise === null) return;
    setSubmitting(true);
    const res = onSubmit({
      operationId: opIdRef.current,
      invoiceId: invoice.id,
      method,
      amountPaise: parsedPaise,
      reference,
      notes,
      recordedBy: actorName,
      recordedByRole: role,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error);
      setStep("form");
      return;
    }
    opIdRef.current = createSalesOperationId("rcpt");
    onClose();
  };

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 md:items-center md:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Receive Payment for ${invoice.invoiceNumber}`}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg md:rounded-xl"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-bg-muted md:hidden"
        />
        <div className="flex min-h-[52px] shrink-0 items-center justify-between border-b border-edge-subtle px-4 py-2">
          <div>
            <h3 className="text-[16px] font-bold text-fg-primary">
              {step === "form" ? "Receive Payment" : "Confirm Payment"}
            </h3>
            <p className="ds-numeric text-[12px] text-fg-muted">
              {invoice.invoiceNumber} · {invoice.customerName}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <div className="flex flex-col gap-3.5">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-error-border bg-error-soft px-3 py-2 text-[12px] font-medium text-error-text"
              >
                <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex items-center justify-between rounded-lg border border-edge-subtle bg-surface-subtle px-3.5 py-2.5 text-[13px]">
              <span className="text-fg-secondary">Balance Due</span>
              <strong className="ds-numeric text-[17px] text-error-text">
                {formatINRPaise(invoice.remainingBalancePaise)}
              </strong>
            </div>

            {step === "form" ? (
              <>
                <div className="grid grid-cols-2 gap-2">
                  {(["cash", "upi"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={method === m}
                      onClick={() => setMethod(m)}
                      className={[
                        "ds-focus-ring min-h-touch rounded-md border text-[14px] font-semibold uppercase",
                        method === m
                          ? "border-brand-primary bg-brand-primary text-fg-inverse"
                          : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle",
                      ].join(" ")}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[12px] font-semibold text-fg-secondary">
                      Amount (₹) *
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setAmountInput(String(invoice.remainingBalancePaise / 100));
                        setError(null);
                      }}
                      className="ds-focus-ring rounded px-2 py-0.5 text-[11px] font-semibold text-fg-brand hover:bg-surface-subtle"
                    >
                      Full ({formatINRPaise(invoice.remainingBalancePaise)})
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={amountInput}
                    onChange={(e) => {
                      setAmountInput(e.target.value);
                      setError(null);
                    }}
                    placeholder="0.00"
                    className="ds-focus-ring ds-numeric min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[18px] font-bold text-fg-primary"
                  />
                  {parsedPaise !== null && parsedPaise > 0 && remainingAfter >= 0 && (
                    <p className="ds-numeric text-[12px] text-fg-muted">
                      Remaining after payment:{" "}
                      <strong className="text-fg-primary">
                        {formatINRPaise(remainingAfter)}
                      </strong>
                    </p>
                  )}
                </div>

                {method === "upi" && (
                  <div className="flex flex-col gap-1">
                    <label className="text-[12px] font-semibold text-fg-secondary">
                      UPI Reference (Optional)
                    </label>
                    <input
                      type="text"
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                      placeholder="e.g. UTR / Transaction ID"
                      className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[14px] text-fg-primary"
                    />
                  </div>
                )}

                <div className="flex flex-col gap-1">
                  <label className="text-[12px] font-semibold text-fg-secondary">
                    Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional note"
                    className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[14px] text-fg-primary"
                  />
                </div>
              </>
            ) : (
              <dl className="divide-y divide-edge-subtle rounded-lg border border-edge-subtle text-[13px]">
                <div className="flex justify-between px-3 py-2.5">
                  <dt className="text-fg-muted">Method</dt>
                  <dd className="font-semibold uppercase text-fg-primary">{method}</dd>
                </div>
                <div className="flex justify-between px-3 py-2.5">
                  <dt className="text-fg-muted">Amount Receiving</dt>
                  <dd className="ds-numeric font-bold text-success-text">
                    {formatINRPaise(parsedPaise ?? 0)}
                  </dd>
                </div>
                <div className="flex justify-between px-3 py-2.5">
                  <dt className="text-fg-muted">Remaining Balance</dt>
                  <dd className="ds-numeric font-bold text-fg-primary">
                    {formatINRPaise(Math.max(0, remainingAfter))}
                  </dd>
                </div>
                {reference && (
                  <div className="flex justify-between px-3 py-2.5">
                    <dt className="text-fg-muted">Reference</dt>
                    <dd className="ds-numeric font-medium text-fg-primary">{reference}</dd>
                  </div>
                )}
              </dl>
            )}

            <p className="rounded-md bg-bg-subtle px-3 py-2 text-[11px] text-fg-secondary">
              Credit collection only — never counts as new sales and never deducts inventory. Original invoice snapshot stays unchanged.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 gap-2 border-t border-edge-subtle bg-surface px-4 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))]">
          {step === "form" ? (
            <>
              <Button variant="outline" fullWidth onClick={onClose}>
                Cancel
              </Button>
              <Button
                variant="primary"
                fullWidth
                disabled={!allowed}
                onClick={handleReview}
              >
                Review Payment
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                fullWidth
                onClick={() => setStep("form")}
                disabled={submitting}
              >
                Back
              </Button>
              <Button
                variant="primary"
                fullWidth
                disabled={submitting}
                leadingIcon={<CheckCircle2 />}
                onClick={handleConfirm}
              >
                Confirm &amp; Receipt
              </Button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
