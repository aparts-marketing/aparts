import { AlertTriangle, Ban, ShieldAlert, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "../design-system/components";
import { formatINRPaise } from "../home/CurrencyFormatter";
import { createSalesOperationId } from "./salesRepositoryAdapter";
import { canAuthorizedCancelInvoice } from "./salesRules";
import {
  CANCELLATION_REASONS,
  type CancelInvoiceInput,
  type PostedInvoiceRecord,
  type SalesPermissionRole,
} from "./types";

export interface CancelInvoiceModalProps {
  invoice: PostedInvoiceRecord | null;
  role: SalesPermissionRole;
  actorName: string;
  /** Only provided when host supplies true atomic inventory+ledger+payment reversal. */
  onExecuteAtomicCancel?: (
    invoice: PostedInvoiceRecord,
    input: CancelInvoiceInput,
  ) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function CancelInvoiceModal({
  invoice,
  role,
  actorName,
  onExecuteAtomicCancel,
  onClose,
  onNotify,
}: CancelInvoiceModalProps) {
  const [reason, setReason] = useState<string>(CANCELLATION_REASONS[0]);
  const [notes, setNotes] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const opIdRef = useRef(createSalesOperationId("cncl"));

  useEffect(() => {
    if (!invoice) return;
    setReason(CANCELLATION_REASONS[0]);
    setNotes("");
    setConfirmed(false);
    setError(null);
    setSubmitting(false);
    opIdRef.current = createSalesOperationId("cncl");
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

  const isOwner = canAuthorizedCancelInvoice(role);
  const atomicAvailable = typeof onExecuteAtomicCancel === "function";
  const alreadyCancelled = invoice.paymentStatus === "cancelled";

  const canConfirm =
    isOwner && atomicAvailable && !alreadyCancelled && confirmed && reason.trim().length > 0;

  const handleConfirm = async () => {
    if (!canConfirm || submitting || !onExecuteAtomicCancel) return;
    setSubmitting(true);
    setError(null);
    const res = await onExecuteAtomicCancel(invoice, {
      operationId: opIdRef.current,
      invoiceId: invoice.id,
      reason,
      notes,
      confirmed,
      authorizedBy: actorName,
      authorizedRole: role,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? "Cancellation failed.");
      return;
    }
    onNotify(`Cancelled ${invoice.invoiceNumber}.`);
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
        aria-label={`Cancellation Review for ${invoice.invoiceNumber}`}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg md:rounded-xl"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-bg-muted md:hidden"
        />
        <div className="flex min-h-[52px] shrink-0 items-center justify-between border-b border-edge-subtle px-4 py-2">
          <div className="flex items-center gap-2">
            <Ban size={18} className="text-error-text" aria-hidden="true" />
            <h3 className="text-[16px] font-bold text-fg-primary">
              Cancellation Review · {invoice.invoiceNumber}
            </h3>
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
            {!atomicAvailable && (
              <div
                role="note"
                className="flex items-start gap-2 rounded-md border border-warning-border bg-warning-soft px-3 py-2.5 text-[12px] text-warning-text"
              >
                <ShieldAlert size={16} className="mt-0.5 shrink-0" />
                <span>
                  <strong>Read-only review:</strong> Safe atomic reversal across Inventory, Customer Ledger, and Payments is not connected in this preview. Final cancellation is disabled to protect data integrity.
                </span>
              </div>
            )}

            {!isOwner && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-error-border bg-error-soft px-3 py-2 text-[12px] font-medium text-error-text"
              >
                <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                <span>Only the Owner is authorized to cancel posted invoices.</span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-error-border bg-error-soft px-3 py-2 text-[12px] font-medium text-error-text"
              >
                <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Affected Balances */}
            <div className="rounded-lg border border-edge-subtle bg-surface-subtle p-3 text-[13px]">
              <p className="mb-2 text-[12px] font-bold uppercase tracking-[0.04em] text-fg-muted">
                Affected Financial Balances
              </p>
              <dl className="flex flex-col gap-1.5">
                <div className="flex justify-between">
                  <dt className="text-fg-secondary">Invoice Total</dt>
                  <dd className="ds-numeric font-bold text-fg-primary">
                    {formatINRPaise(invoice.grandTotalPaise)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-fg-secondary">Payments Received</dt>
                  <dd className="ds-numeric font-semibold text-warning-text">
                    {formatINRPaise(invoice.amountReceivedPaise)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-fg-secondary">Customer Balance Due</dt>
                  <dd className="ds-numeric font-semibold text-error-text">
                    {formatINRPaise(invoice.remainingBalancePaise)}
                  </dd>
                </div>
              </dl>
              <p className="mt-2 rounded bg-surface px-2.5 py-1.5 text-[11px] font-medium text-fg-secondary">
                Payments received are <strong>never assumed refunded</strong>. Any refund must be recorded separately. Posted invoices are never deleted.
              </p>
            </div>

            {/* Affected Stock */}
            <div className="rounded-lg border border-edge-subtle p-3 text-[13px]">
              <p className="mb-1.5 text-[12px] font-bold uppercase tracking-[0.04em] text-fg-muted">
                Affected Stock (Compensating Entries)
              </p>
              <ul className="divide-y divide-edge-subtle">
                {invoice.items.map((item) => (
                  <li key={item.lineId} className="flex justify-between py-1.5 text-[12px]">
                    <span className="truncate pr-2 text-fg-primary">{item.name}</span>
                    <span className="ds-numeric shrink-0 font-semibold text-success-text">
                      +{item.qty} {item.unit}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Reason & Confirmation */}
            <div className="flex flex-col gap-1">
              <label className="text-[12px] font-semibold text-fg-secondary">
                Cancellation Reason *
              </label>
              <select
                value={reason}
                disabled={!isOwner || !atomicAvailable}
                onChange={(e) => setReason(e.target.value)}
                className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[14px] text-fg-primary disabled:opacity-60"
              >
                {CANCELLATION_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <input
              type="text"
              disabled={!isOwner || !atomicAvailable}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional audit note"
              className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[14px] text-fg-primary disabled:opacity-60"
            />

            {atomicAvailable && isOwner && (
              <label className="flex min-h-touch cursor-pointer items-start gap-2.5 rounded-md border border-error-border bg-error-soft/50 px-3 py-2 text-[12px] text-error-text">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--ds-error-text)]"
                />
                <span>
                  I confirm compensating stock and ledger entries should be posted while keeping the original invoice intact.
                </span>
              </label>
            )}
          </div>
        </div>

        <div className="flex shrink-0 gap-2 border-t border-edge-subtle bg-surface px-4 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))]">
          <Button variant="outline" fullWidth onClick={onClose}>
            Close
          </Button>
          <Button
            variant="primary"
            fullWidth
            disabled={!canConfirm || submitting}
            onClick={() => void handleConfirm()}
          >
            {atomicAvailable ? "Confirm Cancellation" : "Disabled (Read-only)"}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
