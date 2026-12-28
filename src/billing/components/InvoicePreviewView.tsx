import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  Printer,
  Share2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ApartsLogo } from "../../brand";
import { Button } from "../../design-system";
import { formatINRPaise } from "../../home/CurrencyFormatter";
import {
  buildWhatsAppShareUrl,
  DEFAULT_INVOICE_SHOP_PROFILE,
  formatInvoiceDateTime,
  formatInvoiceShareText,
  PAYMENT_METHOD_DISPLAY,
  shareInvoiceText,
  type InvoicePrintFormat,
  type InvoiceShopProfile,
} from "../invoiceUtils";
import type { PostedSaleInvoice } from "../postingService";

export interface InvoicePreviewViewProps {
  invoice: PostedSaleInvoice;
  shopProfile?: InvoiceShopProfile;
  autoPrint?: boolean;
  onBack: () => void;
  onNewBill?: () => void;
}

const FORMAT_LABELS: { id: InvoicePrintFormat; label: string }[] = [
  { id: "a4", label: "A4" },
  { id: "80mm", label: "80mm" },
  { id: "58mm", label: "58mm" },
];

/**
 * Original APARTS Marketing invoice preview & print template.
 * Supports A4, 80mm thermal, and 58mm thermal layouts with pure CSS printing.
 * Privacy rule: NEVER renders purchase costs, profits, private notes,
 * internal stock quantities, or previous customer balances.
 * Clearly labeled DEMO; contains no invented GSTIN or legal claims.
 */
export function InvoicePreviewView({
  invoice,
  shopProfile = {
    ...DEFAULT_INVOICE_SHOP_PROFILE,
    businessName: invoice.shopName || DEFAULT_INVOICE_SHOP_PROFILE.businessName,
  },
  autoPrint = false,
  onBack,
  onNewBill,
}: InvoicePreviewViewProps) {
  const [format, setFormat] = useState<InvoicePrintFormat>("a4");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!autoPrint) return;
    const timer = window.setTimeout(() => {
      window.print();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [autoPrint]);

  const shareText = useMemo(
    () => formatInvoiceShareText(invoice, shopProfile),
    [invoice, shopProfile],
  );

  const whatsAppUrl = useMemo(
    () => buildWhatsAppShareUrl(shareText),
    [shareText],
  );

  const handlePrint = () => {
    window.print();
  };

  const handleShare = async () => {
    const res = await shareInvoiceText(invoice, shopProfile);
    setFeedback(res.message);
  };

  const handleCopy = async () => {
    if (
      typeof navigator !== "undefined" &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === "function"
    ) {
      try {
        await navigator.clipboard.writeText(shareText);
        setCopied(true);
        setFeedback("Invoice summary copied.");
        window.setTimeout(() => setCopied(false), 1800);
        return;
      } catch {
        // Fall through
      }
    }
    setFeedback("Clipboard copy is not supported in this browser.");
  };

  const isThermal = format === "80mm" || format === "58mm";

  return (
    <div
      data-testid="invoice-preview-view"
      className="invoice-print-shell mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-4 pb-24 md:px-6"
    >
      {/* Controls Bar (Hidden when printing) */}
      <div className="no-print flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              aria-label="Back"
              onClick={onBack}
              className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md border border-edge-subtle bg-surface text-fg-primary hover:bg-surface-subtle"
            >
              <ArrowLeft size={20} strokeWidth={2} />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-[18px] font-bold text-fg-primary">
                Invoice {invoice.invoiceNumber}
              </h1>
              <p className="text-[12px] text-fg-secondary">
                Choose paper size, print, save as PDF, or share
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="Invoice paper format"
            className="inline-flex rounded-lg border border-edge-subtle bg-bg-subtle p-0.5"
          >
            {FORMAT_LABELS.map((item) => {
              const active = format === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`invoice-format-${item.id}`}
                  onClick={() => setFormat(item.id)}
                  className={[
                    "ds-focus-ring inline-flex min-h-[34px] items-center rounded-md px-3 text-[12px] font-semibold transition-colors",
                    active
                      ? "bg-brand-primary text-fg-on-brand shadow-xs"
                      : "text-fg-secondary hover:text-fg-primary",
                  ].join(" ")}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="primary"
            leadingIcon={<Printer />}
            onClick={handlePrint}
            className="min-h-touch"
          >
            Print
          </Button>
          <Button
            type="button"
            variant="outline"
            leadingIcon={<Download />}
            onClick={handlePrint}
            className="min-h-touch"
          >
            Save as PDF
          </Button>
          <Button
            type="button"
            variant="outline"
            leadingIcon={<Share2 />}
            onClick={() => void handleShare()}
            className="min-h-touch"
          >
            Share
          </Button>
          <Button
            type="button"
            variant="outline"
            leadingIcon={copied ? <Check /> : <Copy />}
            onClick={() => void handleCopy()}
            className="min-h-touch"
          >
            {copied ? "Copied" : "Copy Summary"}
          </Button>
          <a
            href={whatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ds-focus-ring inline-flex min-h-touch items-center gap-1.5 rounded-md border border-edge-default bg-surface px-3.5 text-[13px] font-semibold text-fg-primary hover:bg-surface-subtle"
          >
            <ExternalLink size={16} strokeWidth={2} />
            WhatsApp
          </a>
          {onNewBill && (
            <Button
              type="button"
              variant="outline"
              onClick={onNewBill}
              className="min-h-touch ml-auto"
            >
              New Bill
            </Button>
          )}
        </div>

        {feedback && (
          <p
            role="status"
            className="rounded-lg border border-info-border bg-info-soft px-3 py-2 text-[12px] text-info-text"
          >
            {feedback}
          </p>
        )}
      </div>

      {/* Printable Invoice Sheet */}
      <article
        className={[
          "invoice-sheet rounded-2xl border border-edge-default bg-surface text-fg-primary shadow-xs",
          format === "a4"
            ? "invoice-sheet-a4 p-5 sm:p-8"
            : format === "80mm"
              ? "invoice-sheet-80mm p-3"
              : "invoice-sheet-58mm p-2.5",
        ].join(" ")}
      >
        {/* Header */}
        <header
          className={[
            "border-b border-edge-default pb-3",
            isThermal
              ? "flex flex-col items-center text-center"
              : "flex flex-wrap items-start justify-between gap-4",
          ].join(" ")}
        >
          <div className={isThermal ? "flex flex-col items-center" : ""}>
            <ApartsLogo width={isThermal ? 96 : 136} />
            <p className="mt-1.5 font-bold">{shopProfile.businessName}</p>
            <p className="text-[0.88em] text-fg-secondary">
              {shopProfile.addressLine}
            </p>
            <p className="text-[0.88em] text-fg-secondary">
              {shopProfile.contactPhone}
            </p>
          </div>

          <div className={isThermal ? "mt-2 text-center" : "text-right"}>
            <div className="inline-flex items-center gap-1.5 rounded border border-warning-border bg-warning-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-warning-text">
              DEMO INVOICE
            </div>
            <p className="ds-numeric mt-1 font-bold">{invoice.invoiceNumber}</p>
            <p className="text-[0.85em] text-fg-secondary">
              {formatInvoiceDateTime(invoice.createdAt)}
            </p>
            <p className="mt-0.5 text-[0.85em] font-semibold uppercase tracking-[0.03em] text-fg-brand">
              {invoice.priceMode === "retail"
                ? "Retail Bill"
                : "Wholesale Bill"}
            </p>
          </div>
        </header>

        {/* Customer Block */}
        <section className="border-b border-edge-subtle py-2.5 text-[0.92em]">
          <p className="text-[0.78em] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Billed To
          </p>
          <p className="font-bold">{invoice.customer.name}</p>
          {(invoice.customer.phone || invoice.customer.location) && (
            <p className="text-fg-secondary">
              {[invoice.customer.phone, invoice.customer.location]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
        </section>

        {/* Line Items */}
        {isThermal ? (
          <section className="border-b border-edge-default py-2">
            <ul className="divide-y divide-dashed divide-edge-default">
              {invoice.lines.map((line) => (
                <li key={line.lineId} className="invoice-line-row py-1.5">
                  <p className="invoice-item-name font-semibold">
                    {line.serialNo}. {line.name}
                  </p>
                  <div className="ds-numeric mt-0.5 flex justify-between gap-2 text-[0.92em]">
                    <span className="text-fg-secondary">
                      {line.quantity} {line.unit} ×{" "}
                      {formatINRPaise(line.unitPricePaise)}
                      {line.totalDiscountPaise > 0
                        ? ` (−${formatINRPaise(line.totalDiscountPaise)})`
                        : ""}
                    </span>
                    <span className="shrink-0 font-bold">
                      {formatINRPaise(line.finalLinePaise)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <section className="py-3">
            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-edge-default text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-2">Product</th>
                  <th className="py-2 px-2 text-right">Qty</th>
                  <th className="py-2 px-2 text-right">Unit Price</th>
                  <th className="py-2 px-2 text-right">Discount</th>
                  <th className="py-2 pl-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge-subtle">
                {invoice.lines.map((line) => (
                  <tr key={line.lineId} className="invoice-line-row align-top">
                    <td className="ds-numeric py-2.5 pr-2 text-fg-secondary">
                      {line.serialNo}
                    </td>
                    <td className="invoice-item-name py-2.5 pr-2 font-medium">
                      {line.name}
                    </td>
                    <td className="ds-numeric py-2.5 px-2 text-right whitespace-nowrap">
                      {line.quantity} {line.unit}
                    </td>
                    <td className="ds-numeric py-2.5 px-2 text-right whitespace-nowrap">
                      {formatINRPaise(line.unitPricePaise)}
                    </td>
                    <td className="ds-numeric py-2.5 px-2 text-right whitespace-nowrap text-success-text">
                      {line.totalDiscountPaise > 0
                        ? `−${formatINRPaise(line.totalDiscountPaise)}`
                        : "—"}
                    </td>
                    <td className="ds-numeric py-2.5 pl-2 text-right font-semibold whitespace-nowrap">
                      {formatINRPaise(line.finalLinePaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* Totals & Payment */}
        <section className="invoice-totals-block mt-2 border-t border-edge-default pt-2.5 text-[0.95em]">
          <dl className="ml-auto flex max-w-xs flex-col gap-1">
            <div className="flex justify-between gap-2">
              <dt className="text-fg-secondary">Subtotal</dt>
              <dd className="ds-numeric font-medium">
                {formatINRPaise(invoice.subtotalPaise)}
              </dd>
            </div>
            {invoice.totalDiscountPaise > 0 && (
              <div className="flex justify-between gap-2 text-success-text">
                <dt>Total Discount</dt>
                <dd className="ds-numeric font-medium">
                  −{formatINRPaise(invoice.totalDiscountPaise)}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-2 border-t border-edge-default pt-1.5 text-[1.15em] font-bold">
              <dt>Grand Total</dt>
              <dd className="ds-numeric">
                {formatINRPaise(invoice.grandTotalPaise)}
              </dd>
            </div>

            <div className="my-1 border-t border-edge-subtle" />

            <div className="flex justify-between gap-2">
              <dt className="text-fg-secondary">Payment Method</dt>
              <dd className="font-semibold">
                {PAYMENT_METHOD_DISPLAY[invoice.payment.method]}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-fg-secondary">Amount Received</dt>
              <dd className="ds-numeric font-medium">
                {formatINRPaise(invoice.payment.totalReceivedPaise)}
              </dd>
            </div>
            {invoice.payment.upiReference && (
              <div className="flex justify-between gap-2 text-[0.88em]">
                <dt className="text-fg-secondary">UPI Ref</dt>
                <dd className="ds-numeric font-medium">
                  {invoice.payment.upiReference}
                </dd>
              </div>
            )}
            {invoice.payment.changeToReturnPaise > 0 && (
              <div className="flex justify-between gap-2">
                <dt className="text-fg-secondary">Change Returned</dt>
                <dd className="ds-numeric font-medium">
                  {formatINRPaise(invoice.payment.changeToReturnPaise)}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-2 font-bold">
              <dt>Current Bill Balance Due</dt>
              <dd className="ds-numeric">
                {formatINRPaise(invoice.payment.balanceDuePaise)}
              </dd>
            </div>
          </dl>
        </section>

        {/* Authorized Footer */}
        <footer className="mt-5 border-t border-edge-subtle pt-3 text-center text-[0.85em] text-fg-secondary">
          <p className="font-semibold text-fg-primary">
            {shopProfile.thankYouMessage}
          </p>
          <p className="mt-1">
            {shopProfile.businessName} · Authorized Bill Summary
          </p>
          <p className="mt-1 text-[0.9em] text-warning-text">
            DEMO sample invoice — no GSTIN, tax rate, or legal claim implied.
          </p>
        </footer>
      </article>
    </div>
  );
}
