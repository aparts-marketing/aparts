import { formatINRPaise } from "../home/CurrencyFormatter.ts";
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  RETURN_STATUS_LABELS,
  type CancelInvoiceInput,
  type InvoiceCancellationRecord,
  type InvoicePaymentEntry,
  type InvoicePaymentStatus,
  type PostedInvoiceRecord,
  type ReceiveInvoicePaymentInput,
  type SalesDatePreset,
  type SalesFilterState,
  type SalesPermissionRole,
  type SalesPreviewOverlayState,
  type SalesSummaryMetrics,
} from "./types.ts";

export function canViewSalesFinancialSummary(
  role: SalesPermissionRole,
): boolean {
  return role === "owner";
}

export function canReceiveInvoicePayment(role: SalesPermissionRole): boolean {
  return role === "owner" || role === "employee";
}

export function canAuthorizedCancelInvoice(role: SalesPermissionRole): boolean {
  return role === "owner";
}

export function canOperateInvoiceActions(role: SalesPermissionRole): boolean {
  return role === "owner" || role === "employee";
}

export function formatReceiptRef(seq: number): string {
  return `RCPT-${String(Math.max(1001, Math.trunc(seq)))}`;
}

/** YYYY-MM-DD key in Asia/Kolkata timezone. */
export function getDateKeyIST(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) {
    return typeof value === "string" ? value.slice(0, 10) : "";
  }
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const y = parts.find((p) => p.type === "year")?.value ?? "";
    const m = parts.find((p) => p.type === "month")?.value ?? "";
    const d = parts.find((p) => p.type === "day")?.value ?? "";
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback below
  }
  return date.toISOString().slice(0, 10);
}

export function formatTimeIST(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function formatDateTimeIST(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatDateGroupLabelIST(
  value: string,
  now: Date = new Date(),
): string {
  const key = getDateKeyIST(value);
  const today = getDateKeyIST(now);
  const yesterday = getDateKeyIST(new Date(now.getTime() - 86_400_000));
  if (key === today) return "Today";
  if (key === yesterday) return "Yesterday";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(`${key}T12:00:00+05:30`));
  } catch {
    return key;
  }
}

export function getPresetRangeIST(
  preset: SalesDatePreset,
  customFrom = "",
  customTo = "",
  now: Date = new Date(),
): { from: string; to: string } {
  const today = getDateKeyIST(now);
  switch (preset) {
    case "all":
      return { from: "", to: "" };
    case "today":
      return { from: today, to: today };
    case "yesterday": {
      const y = getDateKeyIST(new Date(now.getTime() - 86_400_000));
      return { from: y, to: y };
    }
    case "last_7_days": {
      const start = getDateKeyIST(new Date(now.getTime() - 6 * 86_400_000));
      return { from: start, to: today };
    }
    case "this_month": {
      const monthStart = `${today.slice(0, 7)}-01`;
      return { from: monthStart, to: today };
    }
    case "custom":
      return { from: customFrom, to: customTo };
  }
}

export function parseRupeesToPaise(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(trimmed)) return null;
  return Math.round(Number(trimmed) * 100);
}

/** Derived payment breakdown for an individual invoice snapshot without mutating the snapshot. */
export function getInvoicePaymentBreakdown(inv: PostedInvoiceRecord): {
  checkoutReceivedPaise: number;
  subsequentReceivedPaise: number;
  returnAdjustmentsPaise: number;
  totalReceivedPaise: number;
  remainingBalancePaise: number;
} {
  let checkoutReceivedPaise = 0;
  let subsequentReceivedPaise = 0;
  for (const p of inv.payments) {
    if (p.isCheckout) checkoutReceivedPaise += p.amountPaise;
    else subsequentReceivedPaise += p.amountPaise;
  }
  const returnAdjustmentsPaise = inv.returns.reduce(
    (sum, r) => sum + r.amountPaise,
    0,
  );
  const totalReceivedPaise = checkoutReceivedPaise + subsequentReceivedPaise;
  const remainingBalancePaise =
    inv.paymentStatus === "cancelled" ? 0 : inv.remainingBalancePaise;
  return {
    checkoutReceivedPaise,
    subsequentReceivedPaise,
    returnAdjustmentsPaise,
    totalReceivedPaise,
    remainingBalancePaise,
  };
}

/** Applies isolated overlay payments/cancellations non-destructively onto original snapshots. */
export function applyOverlayToInvoices(
  baseInvoices: readonly PostedInvoiceRecord[],
  overlay: SalesPreviewOverlayState,
): PostedInvoiceRecord[] {
  return baseInvoices.map((inv) => {
    const extra = overlay.additionalPayments[inv.id] ?? [];
    const cancel = overlay.cancellations[inv.id];
    if (extra.length === 0 && !cancel) return inv;

    const mergedPayments = [...inv.payments, ...extra];
    const totalReceived = mergedPayments.reduce(
      (sum, p) => sum + p.amountPaise,
      0,
    );
    const remaining = cancel
      ? 0
      : Math.max(
          0,
          inv.remainingBalancePaise -
            extra.reduce((s, p) => s + p.amountPaise, 0),
        );
    const nextPaymentStatus: InvoicePaymentStatus = cancel
      ? "cancelled"
      : remaining === 0
        ? "paid"
        : totalReceived > 0
          ? "partial"
          : "unpaid";

    return {
      ...inv,
      payments: mergedPayments,
      amountReceivedPaise: totalReceived,
      remainingBalancePaise: remaining,
      paymentStatus: nextPaymentStatus,
      cancellation: cancel ?? inv.cancellation,
    };
  });
}

/**
 * Validates and applies a subsequent Cash/UPI payment into the isolated overlay.
 * - Never mutates original invoice snapshot.
 * - Prevents duplicate submissions via operationId.
 * - Prevents overpayment, zero/invalid amounts, and payments on cancelled/settled bills.
 * - Never counts credit collections as new sales or deducts inventory.
 */
export function recordInvoicePaymentAtomic(
  baseInvoices: readonly PostedInvoiceRecord[],
  overlay: SalesPreviewOverlayState,
  input: ReceiveInvoicePaymentInput,
):
  | {
      ok: true;
      overlay: SalesPreviewOverlayState;
      payment: InvoicePaymentEntry;
      updatedInvoice: PostedInvoiceRecord;
      duplicate?: boolean;
    }
  | { ok: false; error: string } {
  if (!canReceiveInvoicePayment(input.recordedByRole)) {
    return {
      ok: false,
      error: "You do not have permission to receive payments.",
    };
  }

  if (overlay.processedOperationIds.includes(input.operationId)) {
    const existingEntry = (
      overlay.additionalPayments[input.invoiceId] ?? []
    ).find((p) => p.operationId === input.operationId);
    const effective = applyOverlayToInvoices(baseInvoices, overlay).find(
      (i) => i.id === input.invoiceId,
    );
    if (existingEntry && effective) {
      return {
        ok: true,
        overlay,
        payment: existingEntry,
        updatedInvoice: effective,
        duplicate: true,
      };
    }
    return { ok: false, error: "Duplicate payment submission ignored." };
  }

  const currentInvoices = applyOverlayToInvoices(baseInvoices, overlay);
  const target = currentInvoices.find((i) => i.id === input.invoiceId);
  if (!target) {
    return { ok: false, error: "Invoice not found." };
  }
  if (target.paymentStatus === "cancelled") {
    return {
      ok: false,
      error: "Cannot receive payment for a cancelled invoice.",
    };
  }
  if (target.remainingBalancePaise <= 0) {
    return { ok: false, error: "This invoice is already fully settled." };
  }
  if (input.method !== "cash" && input.method !== "upi") {
    return { ok: false, error: "Select Cash or UPI payment method." };
  }
  const amount = Math.round(input.amountPaise);
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return {
      ok: false,
      error: "Enter a valid payment amount greater than ₹0.",
    };
  }
  if (amount > target.remainingBalancePaise) {
    return {
      ok: false,
      error: `Amount exceeds remaining balance (${formatINRPaise(target.remainingBalancePaise)}).`,
    };
  }

  const timestamp = input.timestamp ?? new Date().toISOString();
  const payment: InvoicePaymentEntry = {
    id: `pay-col-${overlay.nextReceiptSeq}-${Date.now().toString(36)}`,
    operationId: input.operationId,
    receiptRef: formatReceiptRef(overlay.nextReceiptSeq),
    method: input.method,
    amountPaise: amount,
    isCheckout: false, // Strictly a subsequent credit collection — never counted as new sales.
    reference: input.reference?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
    recordedBy: input.recordedBy,
    recordedByRole: input.recordedByRole,
    timestamp,
  };

  const nextOverlay: SalesPreviewOverlayState = {
    ...overlay,
    additionalPayments: {
      ...overlay.additionalPayments,
      [target.id]: [...(overlay.additionalPayments[target.id] ?? []), payment],
    },
    processedOperationIds: [
      ...overlay.processedOperationIds,
      input.operationId,
    ],
    nextReceiptSeq: overlay.nextReceiptSeq + 1,
  };

  const updatedInvoice = applyOverlayToInvoices(baseInvoices, nextOverlay).find(
    (i) => i.id === target.id,
  )!;

  return { ok: true, overlay: nextOverlay, payment, updatedInvoice };
}

/**
 * Pure atomic cancellation audit builder (only called when host confirms atomic
 * reversal across inventory, customer ledger, and payments). Never deletes the
 * original posted invoice and never assumes money was refunded automatically.
 */
export function buildInvoiceCancellationAtomic(
  baseInvoices: readonly PostedInvoiceRecord[],
  overlay: SalesPreviewOverlayState,
  input: CancelInvoiceInput,
):
  | {
      ok: true;
      overlay: SalesPreviewOverlayState;
      cancellation: InvoiceCancellationRecord;
    }
  | { ok: false; error: string } {
  if (!canAuthorizedCancelInvoice(input.authorizedRole)) {
    return { ok: false, error: "Only the Owner can cancel posted invoices." };
  }
  if (!input.confirmed) {
    return {
      ok: false,
      error: "Explicit cancellation confirmation is required.",
    };
  }
  if (!input.reason.trim()) {
    return { ok: false, error: "Cancellation reason is required." };
  }
  if (overlay.processedOperationIds.includes(input.operationId)) {
    return { ok: false, error: "Duplicate cancellation request ignored." };
  }
  const current = applyOverlayToInvoices(baseInvoices, overlay).find(
    (i) => i.id === input.invoiceId,
  );
  if (!current) return { ok: false, error: "Invoice not found." };
  if (
    current.paymentStatus === "cancelled" ||
    overlay.cancellations[current.id]
  ) {
    return { ok: false, error: "This invoice is already cancelled." };
  }

  if (
    !current.isSample &&
    (current.returns.length || current.payments.some((p) => !p.isCheckout))
  )
    return {
      ok: false,
      error: "Cannot cancel an invoice with returns or subsequent payments.",
    };
  const cancellation: InvoiceCancellationRecord = {
    operationId: input.operationId,
    reason: input.reason.trim(),
    notes: (input.notes ?? "").trim(),
    refundAssumed: false,
    authorizedBy: input.authorizedBy,
    authorizedRole: input.authorizedRole,
    timestamp: input.timestamp ?? new Date().toISOString(),
    affectedStockSummary: current.items
      .map((i) => `${i.sku} (+${i.qty} ${i.unit})`)
      .join(", "),
    paymentsAtCancelPaise: current.amountReceivedPaise,
  };

  return {
    ok: true,
    cancellation,
    overlay: {
      ...overlay,
      cancellations: {
        ...overlay.cancellations,
        [current.id]: cancellation,
      },
      processedOperationIds: [
        ...overlay.processedOperationIds,
        input.operationId,
      ],
    },
  };
}

/**
 * Computes accurate integer-paise summary metrics strictly distinguishing
 * Gross Sales, Discounts, Net Sales, Cash/UPI Received, Credit Issued,
 * Outstanding Balance, Subsequent Collections, Returns, and Cancellations.
 */
export function computeSalesSummary(
  invoices: readonly PostedInvoiceRecord[],
): SalesSummaryMetrics {
  let grossSalesPaise = 0;
  let discountsPaise = 0;
  let netSalesPaise = 0;
  let totalBills = 0;
  let cashReceivedPaise = 0;
  let upiReceivedPaise = 0;
  let creditIssuedPaise = 0;
  let outstandingBalancePaise = 0;
  let subsequentCollectionsPaise = 0;
  let returnsPaise = 0;
  let cancelledBills = 0;
  let cancelledAmountPaise = 0;

  for (const inv of invoices) {
    if (inv.paymentStatus === "cancelled") {
      cancelledBills += 1;
      cancelledAmountPaise += inv.grandTotalPaise;
      continue;
    }

    totalBills += 1;
    let lineGross = 0;
    let lineDiscounts = 0;
    for (const item of inv.items) {
      lineGross += item.unitPricePaise * item.qty;
      lineDiscounts += item.discountPaise;
    }
    grossSalesPaise += lineGross;
    discountsPaise += lineDiscounts + inv.billDiscountPaise;
    netSalesPaise += inv.grandTotalPaise;
    outstandingBalancePaise += Math.max(0, inv.remainingBalancePaise);
    returnsPaise += inv.returns.reduce((sum, r) => sum + r.amountPaise, 0);

    let checkoutReceived = 0;
    for (const p of inv.payments) {
      if (p.isCheckout) {
        checkoutReceived += p.amountPaise;
        if (p.method === "cash") cashReceivedPaise += p.amountPaise;
        if (p.method === "upi") upiReceivedPaise += p.amountPaise;
      } else {
        subsequentCollectionsPaise += p.amountPaise;
      }
    }
    creditIssuedPaise += Math.max(0, inv.grandTotalPaise - checkoutReceived);
  }

  return {
    grossSalesPaise,
    discountsPaise,
    netSalesPaise,
    totalSalesPaise: netSalesPaise,
    totalBills,
    cashReceivedPaise,
    upiReceivedPaise,
    creditIssuedPaise,
    outstandingBalancePaise,
    subsequentCollectionsPaise,
    returnsPaise,
    cancelledBills,
    cancelledAmountPaise,
  };
}

export function filterAndSortInvoices(
  invoices: readonly PostedInvoiceRecord[],
  filters: SalesFilterState,
  now: Date = new Date(),
): PostedInvoiceRecord[] {
  const q = filters.query.trim().toLowerCase();
  const range = getPresetRangeIST(
    filters.datePreset,
    filters.dateFrom,
    filters.dateTo,
    now,
  );
  const minPaise = parseRupeesToPaise(filters.minAmountRupees);
  const maxPaise = parseRupeesToPaise(filters.maxAmountRupees);

  const matched = invoices.filter((inv) => {
    const key = getDateKeyIST(inv.timestamp);
    if (range.from && key < range.from) return false;
    if (range.to && key > range.to) return false;
    if (filters.staff !== "all" && inv.recordedBy !== filters.staff) {
      return false;
    }
    if (
      filters.paymentMethod !== "all" &&
      inv.paymentMethod !== filters.paymentMethod
    ) {
      return false;
    }
    if (
      filters.paymentStatus !== "all" &&
      inv.paymentStatus !== filters.paymentStatus
    ) {
      return false;
    }
    if (
      filters.returnStatus !== "all" &&
      inv.returnStatus !== filters.returnStatus
    ) {
      return false;
    }
    if (filters.priceMode !== "all" && inv.priceMode !== filters.priceMode) {
      return false;
    }
    if (minPaise !== null && inv.grandTotalPaise < minPaise) return false;
    if (maxPaise !== null && inv.grandTotalPaise > maxPaise) return false;

    if (q) {
      const hay = [
        inv.invoiceNumber,
        inv.customerName,
        inv.customerPhone ?? "",
        inv.recordedBy,
        ...inv.items.flatMap((i) => [i.name, i.sku]),
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });

  return matched.sort((a, b) =>
    filters.sortOrder === "newest"
      ? b.timestamp.localeCompare(a.timestamp)
      : a.timestamp.localeCompare(b.timestamp),
  );
}

export function groupInvoicesByDate(
  invoices: readonly PostedInvoiceRecord[],
  now: Date = new Date(),
): Array<{ key: string; label: string; items: PostedInvoiceRecord[] }> {
  const map = new Map<
    string,
    { label: string; items: PostedInvoiceRecord[] }
  >();
  for (const inv of invoices) {
    const key = getDateKeyIST(inv.timestamp);
    const existing = map.get(key);
    if (existing) {
      existing.items.push(inv);
    } else {
      map.set(key, {
        label: formatDateGroupLabelIST(inv.timestamp, now),
        items: [inv],
      });
    }
  }
  return Array.from(map.entries()).map(([key, v]) => ({
    key,
    label: v.label,
    items: v.items,
  }));
}

export function countInvoiceItems(inv: PostedInvoiceRecord): number {
  return inv.items.reduce((sum, item) => sum + item.qty, 0);
}

/** Customer-safe invoice summary text for Share/Copy (never contains cost/profit). */
export function formatInvoiceShareText(inv: PostedInvoiceRecord): string {
  const lines = [
    inv.shopName || "APARTS Marketing",
    `Invoice: ${inv.invoiceNumber}`,
    `Date: ${formatDateTimeIST(inv.timestamp)}`,
    `Customer: ${inv.customerName}${inv.customerPhone ? ` (${inv.customerPhone})` : ""}`,
    `Type: ${inv.priceMode === "wholesale" ? "Wholesale" : "Retail"}`,
    `---`,
    ...inv.items.map(
      (item) =>
        `${item.name} (${item.qty} ${item.unit}) - ${formatINRPaise(item.lineTotalPaise)}`,
    ),
    `---`,
    `Grand Total: ${formatINRPaise(inv.grandTotalPaise)}`,
    `Payment: ${PAYMENT_METHOD_LABELS[inv.paymentMethod]} · ${PAYMENT_STATUS_LABELS[inv.paymentStatus]}`,
    `Received: ${formatINRPaise(inv.amountReceivedPaise)}`,
  ];
  if (inv.remainingBalancePaise > 0) {
    lines.push(`Balance Due: ${formatINRPaise(inv.remainingBalancePaise)}`);
  }
  if (inv.returnStatus !== "none") {
    lines.push(`Return Status: ${RETURN_STATUS_LABELS[inv.returnStatus]}`);
  }
  return lines.join("\n");
}

export function formatReceiptShareText(
  inv: PostedInvoiceRecord,
  payment: InvoicePaymentEntry,
): string {
  return [
    `${inv.shopName || "APARTS Marketing"} — Payment Receipt`,
    `Receipt: ${payment.receiptRef ?? payment.id}`,
    `Invoice: ${inv.invoiceNumber}`,
    `Customer: ${inv.customerName}`,
    `Date: ${formatDateTimeIST(payment.timestamp)}`,
    `Method: ${payment.method.toUpperCase()}${payment.reference ? ` (${payment.reference})` : ""}`,
    `Amount Paid: ${formatINRPaise(payment.amountPaise)}`,
    `Remaining Balance: ${formatINRPaise(inv.remainingBalancePaise)}`,
  ].join("\n");
}
