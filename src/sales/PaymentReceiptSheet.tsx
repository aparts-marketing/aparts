import { Copy, Printer, Share2, X } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { BrandLogo } from "../brand/BrandLogo";
import { Button } from "../design-system/components";
import { formatINRPaise } from "../home/CurrencyFormatter";
import { formatDateTimeIST, formatReceiptShareText } from "./salesRules";
import type { InvoicePaymentEntry, PostedInvoiceRecord } from "./types";

export interface PaymentReceiptSheetProps {
  invoice: PostedInvoiceRecord | null;
  payment: InvoicePaymentEntry | null;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function PaymentReceiptSheet({
  invoice,
  payment,
  onClose,
  onNotify,
}: PaymentReceiptSheetProps) {
  useEffect(() => {
    if (!invoice || !payment) return;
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
  }, [invoice, onClose, payment]);

  if (!invoice || !payment || typeof document === "undefined") return null;

  const refCode = payment.receiptRef ?? payment.id;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(refCode);
      onNotify(`Copied ${refCode}.`);
    } catch {
      onNotify("Copy unavailable on this device.");
    }
  };

  const handleShare = async () => {
    const text = formatReceiptShareText(invoice, payment);
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({
          title: `Receipt ${refCode} — APARTS Marketing`,
          text,
        });
      } else {
        await navigator.clipboard.writeText(text);
        onNotify("Receipt copied for sharing.");
      }
    } catch {
      // cancelled
    }
  };

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-[65] flex items-end justify-center bg-[#142338]/55 md:items-center md:p-4 print:static print:bg-white"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Payment Receipt ${refCode}`}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg md:rounded-xl print:rounded-none print:border-0 print:shadow-none"
      >
        <div className="flex min-h-[52px] shrink-0 items-center justify-between border-b border-edge-subtle px-4 py-2 print:hidden">
          <h3 className="text-[15px] font-bold text-fg-primary">
            Payment Receipt
          </h3>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto bg-white p-5 text-[#142338]">
          <div className="flex items-center justify-between border-b border-[#d5dce4] pb-3">
            <BrandLogo variant="light" height={24} />
            <span className="ds-numeric rounded-full bg-[#e8f5f1] px-2.5 py-0.5 text-[11px] font-bold text-[#087b67]">
              {refCode}
            </span>
          </div>

          <div className="mt-4 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#526277]">
              Amount Received
            </p>
            <p className="ds-numeric mt-0.5 text-[28px] font-bold text-[#087b67]">
              {formatINRPaise(payment.amountPaise)}
            </p>
            <p className="text-[12px] uppercase text-[#526277]">
              {payment.method}
              {payment.reference ? ` · ${payment.reference}` : ""}
            </p>
          </div>

          <dl className="mt-4 divide-y divide-[#e6ecf2] rounded-lg border border-[#e6ecf2] text-[13px]">
            <div className="flex justify-between gap-2 px-3 py-2">
              <dt className="text-[#526277]">Invoice</dt>
              <dd className="ds-numeric font-semibold">{invoice.invoiceNumber}</dd>
            </div>
            <div className="flex justify-between gap-2 px-3 py-2">
              <dt className="text-[#526277]">Customer</dt>
              <dd className="font-semibold">{invoice.customerName}</dd>
            </div>
            <div className="flex justify-between gap-2 px-3 py-2">
              <dt className="text-[#526277]">Date &amp; Time</dt>
              <dd className="ds-numeric">{formatDateTimeIST(payment.timestamp)}</dd>
            </div>
            <div className="flex justify-between gap-2 px-3 py-2">
              <dt className="text-[#526277]">Recorded By</dt>
              <dd>{payment.recordedBy}</dd>
            </div>
            <div className="flex justify-between gap-2 px-3 py-2">
              <dt className="text-[#526277]">Balance After</dt>
              <dd className="ds-numeric font-bold">
                {formatINRPaise(invoice.remainingBalancePaise)}
              </dd>
            </div>
          </dl>
          {payment.notes && (
            <p className="mt-3 text-[12px] text-[#526277]">
              Note: {payment.notes}
            </p>
          )}
          <p className="mt-4 text-center text-[11px] text-[#64748b]">
            Due collection receipt — does not create a new sale or deduct stock.
          </p>
        </div>

        <div className="grid shrink-0 grid-cols-3 gap-2 border-t border-edge-subtle bg-surface px-4 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))] print:hidden">
          <Button variant="outline" leadingIcon={<Copy />} onClick={handleCopy}>
            Copy
          </Button>
          <Button variant="outline" leadingIcon={<Share2 />} onClick={handleShare}>
            Share
          </Button>
          <Button variant="primary" leadingIcon={<Printer />} onClick={() => window.print()}>
            Print
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
