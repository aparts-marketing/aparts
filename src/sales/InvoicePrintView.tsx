import { Copy, FileDown, Printer, Share2, X } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { BrandLogo } from "../brand/BrandLogo";
import { Button } from "../design-system/components";
import { formatINRPaise } from "../home/CurrencyFormatter";
import { formatDateTimeIST, formatInvoiceShareText } from "./salesRules";
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  type PostedInvoiceRecord,
} from "./types";

export interface InvoicePrintViewProps {
  invoice: PostedInvoiceRecord | null;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

/**
 * Customer-safe printable / PDF-ready invoice view.
 * Always renders original posted invoice snapshot — never exposes cost or profit.
 * Printing or sharing never creates a new sale or stock movement.
 */
export function InvoicePrintView({
  invoice,
  onClose,
  onNotify,
}: InvoicePrintViewProps) {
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

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(invoice.invoiceNumber);
      onNotify(`Copied ${invoice.invoiceNumber}.`);
    } catch {
      onNotify("Copy unavailable on this device.");
    }
  };

  const handleShare = async () => {
    const text = formatInvoiceShareText(invoice);
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({
          title: `Invoice ${invoice.invoiceNumber} — ${invoice.shopName || "APARTS Marketing"}`,
          text,
        });
        onNotify("Invoice shared.");
      } else {
        await navigator.clipboard.writeText(text);
        onNotify("Invoice summary copied for sharing.");
      }
    } catch {
      // User cancelled share sheet
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#142338]/55 p-0 md:items-center md:p-4 print:static print:bg-white print:p-0"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Printable Invoice ${invoice.invoiceNumber}`}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg md:rounded-xl print:max-h-none print:rounded-none print:border-0 print:shadow-none"
      >
        <div className="flex min-h-[52px] shrink-0 items-center justify-between border-b border-edge-subtle px-4 py-2 print:hidden">
          <h3 className="text-[15px] font-bold text-fg-primary">
            Invoice Preview · {invoice.invoiceNumber}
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

        {/* Printable Customer Invoice Body */}
        <div className="min-h-0 flex-1 overflow-y-auto bg-white p-5 text-[#142338] print:overflow-visible print:p-2">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#d5dce4] pb-4">
            <div>
              <BrandLogo variant="light" height={28} />
              <strong>{invoice.shopName}</strong>
              <p className="mt-1 text-[12px] text-[#526277]">
                Wholesale &amp; Retail Home Appliance Spare Parts
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#526277]">
                Invoice
              </p>
              <p className="ds-numeric text-[18px] font-bold">
                {invoice.invoiceNumber}
              </p>
              <p className="text-[12px] text-[#526277]">
                {formatDateTimeIST(invoice.timestamp)}
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 text-[12px]">
            <div>
              <p className="font-semibold uppercase tracking-[0.04em] text-[#526277]">
                Billed To
              </p>
              <p className="mt-0.5 text-[14px] font-bold">
                {invoice.customerName}
              </p>
              {invoice.customerPhone && (
                <p className="ds-numeric text-[#526277]">
                  {invoice.customerPhone}
                </p>
              )}
              {invoice.customerLocation && (
                <p className="text-[#526277]">{invoice.customerLocation}</p>
              )}
            </div>
            <div className="text-right">
              <p className="font-semibold uppercase tracking-[0.04em] text-[#526277]">
                Mode &amp; Status
              </p>
              <p className="mt-0.5 font-semibold capitalize">
                {invoice.priceMode} Sale
              </p>
              <p className="text-[#526277]">
                {PAYMENT_METHOD_LABELS[invoice.paymentMethod]} ·{" "}
                {PAYMENT_STATUS_LABELS[invoice.paymentStatus]}
              </p>
            </div>
          </div>

          <table className="mt-5 w-full border-collapse text-left text-[12px]">
            <thead>
              <tr className="border-y border-[#d5dce4] bg-[#f5f7f9] font-semibold text-[#526277]">
                <th className="py-2 pr-2">Item</th>
                <th className="py-2 px-1 text-right">Qty</th>
                <th className="py-2 px-1 text-right">Rate</th>
                <th className="py-2 pl-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e6ecf2]">
              {invoice.items.map((item) => (
                <tr key={item.lineId}>
                  <td className="py-2.5 pr-2">
                    <p className="font-semibold text-[#142338]">{item.name}</p>
                    <p className="ds-numeric text-[11px] text-[#64748b]">
                      {item.sku}
                      {item.discountPaise > 0
                        ? ` · Disc ${formatINRPaise(item.discountPaise)}`
                        : ""}
                    </p>
                  </td>
                  <td className="ds-numeric py-2.5 px-1 text-right">
                    {item.qty} {item.unit}
                  </td>
                  <td className="ds-numeric py-2.5 px-1 text-right">
                    {formatINRPaise(item.unitPricePaise)}
                  </td>
                  <td className="ds-numeric py-2.5 pl-2 text-right font-semibold">
                    {formatINRPaise(item.lineTotalPaise)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-4 ml-auto flex max-w-[260px] flex-col gap-1.5 text-[13px]">
            <div className="flex justify-between">
              <span className="text-[#526277]">Subtotal</span>
              <span className="ds-numeric">
                {formatINRPaise(invoice.subtotalPaise)}
              </span>
            </div>
            {invoice.billDiscountPaise > 0 && (
              <div className="flex justify-between">
                <span className="text-[#526277]">Bill Discount</span>
                <span className="ds-numeric">
                  -{formatINRPaise(invoice.billDiscountPaise)}
                </span>
              </div>
            )}
            {invoice.roundingPaise !== 0 && (
              <div className="flex justify-between">
                <span className="text-[#526277]">Round-off</span>
                <span className="ds-numeric">
                  {formatINRPaise(invoice.roundingPaise)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-[#d5dce4] pt-2 text-[15px] font-bold">
              <span>Grand Total</span>
              <span className="ds-numeric">
                {formatINRPaise(invoice.grandTotalPaise)}
              </span>
            </div>
            <div className="flex justify-between text-[12px]">
              <span className="text-[#526277]">Amount Received</span>
              <span className="ds-numeric font-semibold text-[#0b6b58]">
                {formatINRPaise(invoice.amountReceivedPaise)}
              </span>
            </div>
            {invoice.remainingBalancePaise > 0 && (
              <div className="flex justify-between text-[12px]">
                <span className="text-[#526277]">Balance Due</span>
                <span className="ds-numeric font-semibold text-[#b42318]">
                  {formatINRPaise(invoice.remainingBalancePaise)}
                </span>
              </div>
            )}
            {invoice.changeReturnedPaise > 0 && (
              <div className="flex justify-between text-[12px]">
                <span className="text-[#526277]">Change Returned</span>
                <span className="ds-numeric">
                  {formatINRPaise(invoice.changeReturnedPaise)}
                </span>
              </div>
            )}
          </div>

          <p className="mt-6 border-t border-[#e6ecf2] pt-3 text-center text-[11px] text-[#64748b]">
            Thank you for shopping with {invoice.shopName || "APARTS Marketing"}
            .{invoice.isSample ? " (Sample preview copy)" : ""}
          </p>
        </div>

        {/* Actions */}
        <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-edge-subtle bg-surface px-4 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:grid-cols-4 print:hidden">
          <Button variant="outline" leadingIcon={<Copy />} onClick={handleCopy}>
            Copy Ref
          </Button>
          <Button
            variant="outline"
            leadingIcon={<Share2 />}
            onClick={handleShare}
          >
            Share
          </Button>
          <Button
            variant="outline"
            leadingIcon={<FileDown />}
            onClick={() => {
              onNotify("Choose 'Save as PDF' in print dialog.");
              handlePrint();
            }}
          >
            Save PDF
          </Button>
          <Button
            variant="primary"
            leadingIcon={<Printer />}
            onClick={handlePrint}
          >
            Print
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
