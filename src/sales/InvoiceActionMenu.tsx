import {
  Ban,
  Eye,
  FileDown,
  Printer,
  RotateCcw,
  Share2,
  User,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, type ComponentType } from "react";
import { createPortal } from "react-dom";
import {
  canAuthorizedCancelInvoice,
  canReceiveInvoicePayment,
} from "./salesRules";
import type { PostedInvoiceRecord, SalesPermissionRole } from "./types";

export interface InvoiceActionMenuProps {
  invoice: PostedInvoiceRecord | null;
  role: SalesPermissionRole;
  hasCustomerCallback: boolean;
  hasReturnCallback: boolean;
  hasAtomicCancel: boolean;
  onClose: () => void;
  onView: () => void;
  onPrint: () => void;
  onDownloadPdf: () => void;
  onShare: () => void;
  onReceivePayment: () => void;
  onViewCustomer: () => void;
  onStartReturn: () => void;
  onCancelReview: () => void;
}

interface ActionRow {
  label: string;
  hint?: string;
  Icon: ComponentType<{ size?: number; className?: string }>;
  onClick: () => void;
  disabled?: boolean;
  tone?: "default" | "brand" | "danger";
}

export function InvoiceActionMenu({
  invoice,
  role,
  hasCustomerCallback,
  hasReturnCallback,
  hasAtomicCancel,
  onClose,
  onView,
  onPrint,
  onDownloadPdf,
  onShare,
  onReceivePayment,
  onViewCustomer,
  onStartReturn,
  onCancelReview,
}: InvoiceActionMenuProps) {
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

  const canPay =
    canReceiveInvoicePayment(role) &&
    invoice.paymentStatus !== "cancelled" &&
    invoice.remainingBalancePaise > 0;
  const payHint =
    invoice.paymentStatus === "cancelled"
      ? "Invoice cancelled"
      : invoice.remainingBalancePaise <= 0
        ? "Already settled"
        : !canReceiveInvoicePayment(role)
          ? "Owner/Staff only"
          : undefined;

  const isOwner = canAuthorizedCancelInvoice(role);
  const actions: ActionRow[] = [
    { label: "View Invoice", Icon: Eye, onClick: onView },
    { label: "Print Invoice", Icon: Printer, onClick: onPrint },
    {
      label: "Download PDF",
      hint: "Via browser print",
      Icon: FileDown,
      onClick: onDownloadPdf,
    },
    { label: "Share Invoice", Icon: Share2, onClick: onShare },
    {
      label: "Receive Payment",
      hint: payHint,
      Icon: Wallet,
      disabled: !canPay,
      tone: canPay ? "brand" : "default",
      onClick: onReceivePayment,
    },
    {
      label: "View Customer",
      hint: !invoice.customerId
        ? "Walk-in customer"
        : !hasCustomerCallback
          ? "Phase 14 link pending"
          : undefined,
      Icon: User,
      disabled: !invoice.customerId,
      onClick: onViewCustomer,
    },
    {
      label: "Start Sales Return",
      hint:
        invoice.paymentStatus === "cancelled"
          ? "Invoice cancelled"
          : invoice.returnStatus === "returned"
            ? "Already returned"
            : !hasReturnCallback
              ? "Phase 15 pending"
              : undefined,
      Icon: RotateCcw,
      disabled:
        invoice.paymentStatus === "cancelled" ||
        invoice.returnStatus === "returned",
      onClick: onStartReturn,
    },
  ];

  if (isOwner && invoice.paymentStatus !== "cancelled") {
    actions.push({
      label: "Cancel Invoice",
      hint: hasAtomicCancel ? "Owner authorization required" : "Read-only review",
      Icon: Ban,
      tone: "danger",
      onClick: onCancelReview,
    });
  }

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 md:items-center md:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Actions for ${invoice.invoiceNumber}`}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-sm flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg md:rounded-xl"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-bg-muted md:hidden"
        />
        <div className="flex min-h-[50px] shrink-0 items-center justify-between border-b border-edge-subtle px-4 py-2">
          <div className="min-w-0">
            <h3 className="ds-numeric truncate text-[15px] font-bold text-fg-primary">
              {invoice.invoiceNumber}
            </h3>
            <p className="truncate text-[12px] text-fg-muted">
              {invoice.customerName}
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

        <ul className="min-h-0 flex-1 divide-y divide-edge-subtle overflow-y-auto pb-[env(safe-area-inset-bottom)]">
          {actions.map(({ label, hint, Icon, onClick, disabled, tone }) => (
            <li key={label}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  onClose();
                  onClick();
                }}
                className={[
                  "ds-focus-ring flex min-h-[52px] w-full items-center gap-3 px-4 py-2 text-left transition-colors",
                  disabled
                    ? "cursor-not-allowed opacity-50"
                    : "hover:bg-surface-subtle active:bg-bg-subtle",
                  tone === "danger"
                    ? "text-error-text"
                    : tone === "brand"
                      ? "text-fg-brand"
                      : "text-fg-primary",
                ].join(" ")}
              >
                <Icon size={18} className="shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold leading-tight">{label}</p>
                  {hint && (
                    <p className="mt-0.5 text-[11px] font-normal text-fg-muted">
                      {hint}
                    </p>
                  )}
                </div>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>,
    document.body,
  );
}
