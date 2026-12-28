import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Plus,
  Printer,
  Share2,
} from "lucide-react";
import { useState } from "react";
import { ApartsLogo } from "../../brand";
import { Button, StatusBadge } from "../../design-system";
import { formatINRPaise } from "../../home/CurrencyFormatter";
import type { CompletedSalesReturn } from "../resolutionService";
import { RETURN_RESOLUTION_LABELS } from "../types";

export interface ReturnReceiptViewProps {
  record: CompletedSalesReturn;
  deduplicated?: boolean;
  onNewReturn: () => void;
  onDone: () => void;
}

type PaperFormat = "a4" | "80mm" | "58mm";

export function ReturnReceiptView({
  record,
  deduplicated = false,
  onNewReturn,
  onDone,
}: ReturnReceiptViewProps) {
  const [showReceipt, setShowReceipt] = useState(false);
  const [format, setFormat] = useState<PaperFormat>("a4");
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  const shareText = [
    `APARTS Marketing [DEMO RETURN RECEIPT]`,
    `Return: ${record.returnRef}`,
    `Invoice: ${record.invoiceNumber}`,
    `Customer: ${record.customerName}`,
    `Resolution: ${RETURN_RESOLUTION_LABELS[record.resolution]}`,
    `Return Value: ${formatINRPaise(record.breakdown.eligibleReturnValuePaise)}`,
    `Credit Adj: ${formatINRPaise(record.breakdown.creditAdjustmentPaise)}`,
    `Refund Payable: ${formatINRPaise(record.breakdown.refundPayablePaise)}`,
    record.breakdown.customerPaysExtraPaise > 0
      ? `Extra Paid (Exchange): ${formatINRPaise(record.breakdown.customerPaysExtraPaise)}`
      : null,
    `Remaining Invoice Due: ${formatINRPaise(record.breakdown.remainingInvoiceBalancePaise)}`,
  ]
    .filter(Boolean)
    .join("\n");

  const handleShare = async () => {
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function"
    ) {
      try {
        await navigator.share({ title: record.returnRef, text: shareText });
        setShareMsg("Receipt shared.");
        return;
      } catch {
        // Fall through
      }
    }
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareText);
        setShareMsg("Receipt summary copied to clipboard.");
        return;
      } catch {
        // Fall through
      }
    }
    setShareMsg(
      "Sharing unavailable in this browser. Use Print / Save as PDF.",
    );
  };

  if (showReceipt) {
    const isThermal = format !== "a4";
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-3 px-4 py-4 pb-24">
        <div className="no-print flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowReceipt(false)}
            className="ds-focus-ring inline-flex min-h-touch items-center gap-1.5 rounded-lg border border-edge-default bg-surface px-3 text-[13px] font-semibold"
          >
            <ArrowLeft size={16} /> Back
          </button>
          <div className="inline-flex rounded-lg border border-edge-subtle bg-bg-subtle p-0.5">
            {(["a4", "80mm", "58mm"] as const).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={format === f}
                onClick={() => setFormat(f)}
                className={[
                  "min-h-[34px] rounded-md px-3 text-[12px] font-semibold uppercase",
                  format === f
                    ? "bg-brand-primary text-fg-on-brand"
                    : "text-fg-secondary",
                ].join(" ")}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="primary"
              leadingIcon={<Printer />}
              onClick={() => window.print()}
              className="min-h-touch"
            >
              Print / PDF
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
          </div>
        </div>

        {shareMsg && (
          <p className="no-print rounded-lg border border-info-border bg-info-soft px-3 py-2 text-[12px] text-info-text">
            {shareMsg}
          </p>
        )}

        <article
          className={[
            "return-sheet rounded-2xl border border-edge-default bg-surface text-fg-primary shadow-xs",
            format === "a4"
              ? "return-sheet-a4 p-6"
              : format === "80mm"
                ? "return-sheet-80mm p-3"
                : "return-sheet-58mm p-2.5",
          ].join(" ")}
        >
          <header
            className={`border-b border-edge-default pb-3 ${isThermal ? "text-center" : "flex justify-between gap-3"}`}
          >
            <div className={isThermal ? "flex flex-col items-center" : ""}>
              <ApartsLogo width={isThermal ? 92 : 128} />
              <p className="mt-1 font-bold">APARTS Marketing</p>
              <p className="text-[0.85em] text-fg-secondary">
                Sales Return Receipt
              </p>
            </div>
            <div className={isThermal ? "mt-2" : "text-right"}>
              <span className="inline-block rounded border border-warning-border bg-warning-soft px-2 py-0.5 text-[10px] font-bold uppercase text-warning-text">
                DEMO RECEIPT
              </span>
              <p className="ds-numeric mt-1 font-bold">{record.returnRef}</p>
              <p className="text-[0.85em] text-fg-secondary">
                Orig: {record.invoiceNumber}
              </p>
            </div>
          </header>

          <section className="border-b border-edge-subtle py-2.5 text-[0.9em]">
            <p className="font-bold">{record.customerName}</p>
            <p className="text-fg-secondary">
              Resolution: {RETURN_RESOLUTION_LABELS[record.resolution]}
              {record.exchangeSaleRef ? ` (${record.exchangeSaleRef})` : ""}
            </p>
          </section>

          <ul className="divide-y divide-edge-subtle py-2 text-[0.9em]">
            {record.lines.map((l) => (
              <li key={l.lineId} className="flex justify-between gap-2 py-1.5">
                <div className="min-w-0">
                  <p className="font-semibold">{l.productName}</p>
                  <p className="text-[0.88em] text-fg-secondary">
                    Qty {l.quantity} · {l.reason}
                  </p>
                </div>
                <span className="ds-numeric shrink-0 font-bold">
                  {formatINRPaise(l.returnValuePaise)}
                </span>
              </li>
            ))}
          </ul>

          <dl className="mt-2 flex flex-col gap-1 border-t border-edge-default pt-2.5 text-[0.92em]">
            <div className="flex justify-between">
              <dt>Return Value</dt>
              <dd className="ds-numeric font-bold">
                {formatINRPaise(record.breakdown.eligibleReturnValuePaise)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt>Credit Adjustment</dt>
              <dd className="ds-numeric">
                {formatINRPaise(record.breakdown.creditAdjustmentPaise)}
              </dd>
            </div>
            <div className="flex justify-between font-bold">
              <dt>Refund Payable</dt>
              <dd className="ds-numeric">
                {formatINRPaise(record.breakdown.refundPayablePaise)}
              </dd>
            </div>
            {record.breakdown.customerPaysExtraPaise > 0 && (
              <div className="flex justify-between font-bold">
                <dt>Extra Paid (Exchange)</dt>
                <dd className="ds-numeric">
                  {formatINRPaise(record.breakdown.customerPaysExtraPaise)}
                </dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt>Updated Invoice Balance</dt>
              <dd className="ds-numeric">
                {formatINRPaise(record.breakdown.remainingInvoiceBalancePaise)}
              </dd>
            </div>
          </dl>

          <footer className="mt-4 border-t border-edge-subtle pt-2.5 text-center text-[0.8em] text-fg-muted">
            DEMO sample receipt — not a tax credit note.
          </footer>
        </article>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 py-4 pb-20">
      <section className="flex flex-col items-center rounded-2xl border border-edge-subtle bg-surface px-5 py-6 text-center shadow-xs">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success-text">
          <CheckCircle2 size={32} strokeWidth={2.2} />
        </span>
        <h2 className="mt-3 text-[21px] font-bold text-fg-primary">
          Return Confirmed
        </h2>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <span className="ds-numeric rounded-full border border-edge-default bg-bg-subtle px-3 py-1 text-[13px] font-bold">
            {record.returnRef}
          </span>
          <StatusBadge variant="warning">DEMO</StatusBadge>
        </div>
        {deduplicated && (
          <p className="mt-2 text-[12px] text-info-text">
            Duplicate submit prevented — showing existing return.
          </p>
        )}
        <p className="mt-2 text-[13px] text-fg-secondary">
          Orig {record.invoiceNumber} · {record.customerName}
        </p>

        <dl className="mt-5 grid w-full grid-cols-2 gap-2.5 text-left text-[13px]">
          <div className="rounded-xl border border-edge-subtle bg-surface-subtle p-3">
            <dt className="text-[11px] font-semibold uppercase text-fg-muted">
              Return Value
            </dt>
            <dd className="ds-numeric mt-0.5 text-[18px] font-bold text-fg-brand">
              {formatINRPaise(record.breakdown.eligibleReturnValuePaise)}
            </dd>
          </div>
          <div className="rounded-xl border border-edge-subtle bg-surface-subtle p-3">
            <dt className="text-[11px] font-semibold uppercase text-fg-muted">
              Refund Payable
            </dt>
            <dd className="ds-numeric mt-0.5 text-[18px] font-bold text-fg-primary">
              {formatINRPaise(record.breakdown.refundPayablePaise)}
            </dd>
          </div>
          <div className="rounded-xl border border-edge-subtle bg-surface-subtle p-3">
            <dt className="text-[11px] font-semibold uppercase text-fg-muted">
              Credit Adj.
            </dt>
            <dd className="ds-numeric mt-0.5 text-[16px] font-bold text-success-text">
              {formatINRPaise(record.breakdown.creditAdjustmentPaise)}
            </dd>
          </div>
          <div className="rounded-xl border border-edge-subtle bg-surface-subtle p-3">
            <dt className="text-[11px] font-semibold uppercase text-fg-muted">
              Updated Due
            </dt>
            <dd className="ds-numeric mt-0.5 text-[16px] font-bold text-warning-text">
              {formatINRPaise(record.breakdown.remainingInvoiceBalancePaise)}
            </dd>
          </div>
        </dl>

        {shareMsg && (
          <p className="mt-3 w-full rounded-lg border border-info-border bg-info-soft px-3 py-2 text-[12px] text-info-text">
            {shareMsg}
          </p>
        )}

        <div className="mt-5 grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
          <Button
            type="button"
            variant="primary"
            leadingIcon={<FileText />}
            onClick={() => setShowReceipt(true)}
            className="min-h-touch w-full sm:col-span-2"
          >
            View Return Receipt
          </Button>
          <Button
            type="button"
            variant="outline"
            leadingIcon={<Printer />}
            onClick={() => {
              setShowReceipt(true);
              window.setTimeout(() => window.print(), 180);
            }}
            className="min-h-touch w-full"
          >
            Print Receipt
          </Button>
          <Button
            type="button"
            variant="outline"
            leadingIcon={<Download />}
            onClick={() => {
              setShowReceipt(true);
              window.setTimeout(() => window.print(), 180);
            }}
            className="min-h-touch w-full"
          >
            Save as PDF
          </Button>
          <Button
            type="button"
            variant="outline"
            leadingIcon={<Share2 />}
            onClick={() => void handleShare()}
            className="min-h-touch w-full"
          >
            Share Receipt
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onDone}
            className="min-h-touch w-full"
          >
            Return History
          </Button>
        </div>
      </section>

      <Button
        type="button"
        variant="primary"
        leadingIcon={<Plus />}
        onClick={onNewReturn}
        className="min-h-touch w-full"
      >
        New Return
      </Button>
    </div>
  );
}
