import {
  CheckCircle2,
  Download,
  FileText,
  Plus,
  Printer,
  Share2,
} from "lucide-react";
import { useState } from "react";
import { Button, StatusBadge } from "../../design-system";
import { formatINRPaise } from "../../home/CurrencyFormatter";
import {
  PAYMENT_METHOD_DISPLAY,
  shareInvoiceText,
} from "../invoiceUtils";
import type { PostedSaleInvoice } from "../postingService";

export interface BillSuccessViewProps {
  invoice: PostedSaleInvoice;
  deduplicated?: boolean;
  onViewInvoice: () => void;
  onPrintInvoice: () => void;
  onNewBill: () => void;
}

export function BillSuccessView({
  invoice,
  deduplicated = false,
  onViewInvoice,
  onPrintInvoice,
  onNewBill,
}: BillSuccessViewProps) {
  const [shareStatus, setShareStatus] = useState<string | null>(null);

  const handleShare = async () => {
    const outcome = await shareInvoiceText(invoice);
    setShareStatus(outcome.message);
  };

  return (
    <div
      data-testid="bill-success-view"
      className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-6 pb-20 md:px-6"
    >
      <section className="flex flex-col items-center rounded-2xl border border-edge-subtle bg-surface px-5 py-6 text-center shadow-xs">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success-text">
          <CheckCircle2 size={32} strokeWidth={2.2} />
        </span>

        <h1 className="mt-3 text-[22px] font-bold leading-7 text-fg-primary">
          Bill Created Successfully
        </h1>

        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          <span
            data-testid="success-invoice-number"
            className="ds-numeric rounded-full border border-edge-default bg-bg-subtle px-3 py-1 text-[13px] font-bold text-fg-primary"
          >
            {invoice.invoiceNumber}
          </span>
          <StatusBadge variant="warning">DEMO</StatusBadge>
        </div>

        {deduplicated && (
          <p className="mt-2 text-[12px] text-info-text">
            Duplicate submit prevented — showing the already saved invoice.
          </p>
        )}

        <p className="mt-2 text-[13px] text-fg-secondary">
          {invoice.customer.name} ·{" "}
          {invoice.priceMode === "retail" ? "Retail" : "Wholesale"} ·{" "}
          {PAYMENT_METHOD_DISPLAY[invoice.payment.method]}
        </p>

        <dl className="mt-5 grid w-full grid-cols-2 gap-2.5 text-left text-[13px]">
          <div className="rounded-xl border border-edge-subtle bg-surface-subtle p-3">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Grand Total
            </dt>
            <dd className="ds-numeric mt-0.5 text-[18px] font-bold text-fg-brand">
              {formatINRPaise(invoice.grandTotalPaise)}
            </dd>
          </div>
          <div className="rounded-xl border border-edge-subtle bg-surface-subtle p-3">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Amount Received
            </dt>
            <dd className="ds-numeric mt-0.5 text-[18px] font-bold text-fg-primary">
              {formatINRPaise(invoice.payment.totalReceivedPaise)}
            </dd>
          </div>
          <div className="rounded-xl border border-edge-subtle bg-surface-subtle p-3">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Balance Due
            </dt>
            <dd
              className={[
                "ds-numeric mt-0.5 text-[16px] font-bold",
                invoice.payment.balanceDuePaise > 0
                  ? "text-warning-text"
                  : "text-success-text",
              ].join(" ")}
            >
              {formatINRPaise(invoice.payment.balanceDuePaise)}
            </dd>
          </div>
          <div className="rounded-xl border border-edge-subtle bg-surface-subtle p-3">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Change to Return
            </dt>
            <dd className="ds-numeric mt-0.5 text-[16px] font-bold text-info-text">
              {formatINRPaise(invoice.payment.changeToReturnPaise)}
            </dd>
          </div>
        </dl>

        {shareStatus && (
          <p
            role="status"
            className="mt-3 w-full rounded-lg border border-info-border bg-info-soft px-3 py-2 text-[12px] text-info-text"
          >
            {shareStatus}
          </p>
        )}

        <div className="mt-5 grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
          <Button
            type="button"
            variant="primary"
            leadingIcon={<FileText />}
            data-testid="success-view-invoice"
            onClick={onViewInvoice}
            className="min-h-touch w-full sm:col-span-2"
          >
            View Invoice
          </Button>
          <Button
            type="button"
            variant="outline"
            leadingIcon={<Printer />}
            onClick={onPrintInvoice}
            className="min-h-touch w-full"
          >
            Print Invoice
          </Button>
          <Button
            type="button"
            variant="outline"
            leadingIcon={<Download />}
            onClick={onPrintInvoice}
            className="min-h-touch w-full"
          >
            Download Invoice
          </Button>
          <Button
            type="button"
            variant="outline"
            leadingIcon={<Share2 />}
            onClick={() => void handleShare()}
            className="min-h-touch w-full sm:col-span-2"
          >
            Share Invoice
          </Button>
        </div>

        <p className="mt-3 text-[11px] text-fg-muted">
          Reprinting or downloading will never create a duplicate sale.
          Download uses your browser&apos;s Save as PDF option.
        </p>
      </section>

      <Button
        type="button"
        variant="primary"
        leadingIcon={<Plus />}
        data-testid="success-new-bill"
        onClick={onNewBill}
        className="min-h-touch w-full"
      >
        New Bill
      </Button>
    </div>
  );
}
