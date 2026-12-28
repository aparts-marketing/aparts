import { formatINRPaise } from "../home/CurrencyFormatter.ts";
import type { PostedSaleInvoice } from "./postingService.ts";

export type InvoicePrintFormat = "a4" | "80mm" | "58mm";

export interface InvoiceShopProfile {
  businessName: string;
  addressLine: string;
  contactPhone: string;
  thankYouMessage: string;
  isDemo: boolean;
}

/**
 * Configurable shop profile.
 * Intentionally avoids inventing real business addresses, GSTINs, tax rates,
 * or legal claims.
 */
export const DEFAULT_INVOICE_SHOP_PROFILE: InvoiceShopProfile = {
  businessName: "APARTS Marketing",
  addressLine: "Shop address not configured (DEMO)",
  contactPhone: "Contact not configured",
  thankYouMessage: "Thank you for your business!",
  isDemo: true,
};

export const PAYMENT_METHOD_DISPLAY: Record<
  PostedSaleInvoice["payment"]["method"],
  string
> = {
  cash: "Cash",
  upi: "UPI",
  credit: "Credit",
  partial: "Partial Payment",
  mixed: "Mixed (Cash + UPI)",
};

export function formatInvoiceDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

/**
 * Formats a clean shareable text summary for an invoice.
 * Privacy guarantee: includes ONLY current invoice details.
 * Never includes purchase costs, profits, private notes, internal stock counts,
 * or previous customer balances unrelated to this bill.
 */
export function formatInvoiceShareText(
  invoice: PostedSaleInvoice,
  profile: InvoiceShopProfile = {
    ...DEFAULT_INVOICE_SHOP_PROFILE,
    businessName: invoice.shopName || DEFAULT_INVOICE_SHOP_PROFILE.businessName,
  },
): string {
  const lines: string[] = [
    `${profile.businessName}${invoice.isDemo ? " [DEMO]" : ""}`,
    `Invoice: ${invoice.invoiceNumber}`,
    `Date: ${formatInvoiceDateTime(invoice.createdAt)}`,
    `Customer: ${invoice.customer.name} (${invoice.priceMode === "retail" ? "Retail" : "Wholesale"})`,
    "--------------------------------",
  ];

  for (const item of invoice.lines) {
    lines.push(
      `${item.serialNo}. ${item.name} — ${item.quantity} ${item.unit} × ${formatINRPaise(item.unitPricePaise)} = ${formatINRPaise(item.finalLinePaise)}`,
    );
    if (item.totalDiscountPaise > 0) {
      lines.push(`   Discount: -${formatINRPaise(item.totalDiscountPaise)}`);
    }
  }

  lines.push("--------------------------------");
  lines.push(`Subtotal: ${formatINRPaise(invoice.subtotalPaise)}`);
  if (invoice.totalDiscountPaise > 0) {
    lines.push(
      `Total Discount: -${formatINRPaise(invoice.totalDiscountPaise)}`,
    );
  }
  lines.push(`Grand Total: ${formatINRPaise(invoice.grandTotalPaise)}`);
  lines.push(
    `Payment: ${PAYMENT_METHOD_DISPLAY[invoice.payment.method]} | Received: ${formatINRPaise(invoice.payment.totalReceivedPaise)}`,
  );
  if (invoice.payment.changeToReturnPaise > 0) {
    lines.push(
      `Change Returned: ${formatINRPaise(invoice.payment.changeToReturnPaise)}`,
    );
  }
  lines.push(`Balance Due: ${formatINRPaise(invoice.payment.balanceDuePaise)}`);
  lines.push("--------------------------------");
  lines.push(profile.thankYouMessage);
  if (invoice.isDemo) {
    lines.push("Sample DEMO invoice — not a tax invoice.");
  }

  return lines.join("\n");
}

export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export interface ShareInvoiceOutcome {
  channel: "web_share" | "clipboard" | "unsupported";
  message: string;
}

/**
 * User-initiated invoice sharing with graceful fallback.
 * Never sends messages automatically.
 */
export async function shareInvoiceText(
  invoice: PostedSaleInvoice,
  profile: InvoiceShopProfile = {
    ...DEFAULT_INVOICE_SHOP_PROFILE,
    businessName: invoice.shopName || DEFAULT_INVOICE_SHOP_PROFILE.businessName,
  },
): Promise<ShareInvoiceOutcome> {
  const text = formatInvoiceShareText(invoice, profile);

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function"
  ) {
    try {
      await navigator.share({
        title: `${profile.businessName} — ${invoice.invoiceNumber}`,
        text,
      });
      return {
        channel: "web_share",
        message: "Invoice shared.",
      };
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return {
          channel: "web_share",
          message: "Share cancelled.",
        };
      }
      // Fall through to clipboard copy fallback
    }
  }

  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === "function"
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return {
        channel: "clipboard",
        message:
          "Native share unavailable on this device. Invoice summary copied to clipboard.",
      };
    } catch {
      // Fall through
    }
  }

  return {
    channel: "unsupported",
    message:
      "Sharing and clipboard copy are not supported in this browser. Use Print / Save as PDF instead.",
  };
}
