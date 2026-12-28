import type {
  ConditionSplit,
  ReturnableInvoice,
  ReturnableInvoiceLine,
  ReturnDraft,
  ReturnDraftLine,
  ReturnResolutionOption,
  SalesReturnRecord,
} from "./types.ts";

/**
 * Isolated draft storage key strictly separate from completed returns and Dexie DB.
 */
export const SALES_RETURN_DRAFT_KEY = "aparts.salesReturns.draft.v1";

export function emptyConditions(): ConditionSplit {
  return { good: 0, damaged: 0, defective: 0, pending_inspection: 0 };
}

export function sumConditions(c: ConditionSplit): number {
  return (
    Math.max(0, Math.trunc(c.good)) +
    Math.max(0, Math.trunc(c.damaged)) +
    Math.max(0, Math.trunc(c.defective)) +
    Math.max(0, Math.trunc(c.pending_inspection))
  );
}

export function getRemainingReturnableQty(line: ReturnableInvoiceLine): number {
  return Math.max(0, line.originalQty - line.previouslyReturnedQty);
}

export function getRemainingEligibleNetPaise(
  line: ReturnableInvoiceLine,
): number {
  return Math.max(0, line.originalNetPaise - line.previouslyReturnedNetPaise);
}

export function isInvoiceEligibleForReturn(inv: ReturnableInvoice): boolean {
  if (inv.status === "cancelled") return false;
  return inv.lines.some((line) => getRemainingReturnableQty(line) > 0);
}

export function isInvoiceFullyReturned(inv: ReturnableInvoice): boolean {
  if (inv.status === "cancelled") return false;
  return inv.lines.every((line) => getRemainingReturnableQty(line) === 0);
}

/**
 * Computes exact historical return value in integer paise using cumulative rounding
 * so the sum of partial returns ALWAYS equals `originalNetPaise` and NEVER exceeds it.
 *
 * Example:
 *   originalQty = 5, originalNetPaise = 90000 (₹900 after ₹100 discount)
 *   returnQty = 2, previouslyReturnedQty = 0
 *   => Math.round((2 / 5) * 90000) = 36000 (₹360)
 */
export function calculateLineReturnValuePaise(
  line: ReturnableInvoiceLine,
  returnQty: number,
): number {
  const safeQty = Math.max(
    0,
    Math.min(Math.trunc(returnQty), getRemainingReturnableQty(line)),
  );
  if (safeQty === 0 || line.originalQty <= 0) return 0;

  const remainingQty = getRemainingReturnableQty(line);
  const remainingNet = getRemainingEligibleNetPaise(line);

  // Final returning units always absorb the exact remaining paise (no rounding drift!).
  if (safeQty >= remainingQty) {
    return remainingNet;
  }

  // Exact BigInt cumulative target: round((prevQty + safeQty) * originalNet / originalQty)
  const targetCumulative = Number(
    (BigInt(line.previouslyReturnedQty + safeQty) *
      BigInt(line.originalNetPaise) +
      BigInt(line.originalQty) / 2n) /
      BigInt(line.originalQty),
  );
  const computed = targetCumulative - line.previouslyReturnedNetPaise;
  return Math.max(0, Math.min(computed, remainingNet));
}

export function createDraftForInvoice(inv: ReturnableInvoice): ReturnDraft {
  return {
    id: `sr-draft-${Date.now().toString(36)}`,
    invoiceId: inv.id,
    lines: inv.lines.map((l) => ({
      lineId: l.lineId,
      sku: l.sku,
      productName: l.productName,
      selected: false,
      returnQty: 0,
      conditions: emptyConditions(),
      reason: "",
      notes: "",
      photos: [],
    })),
    preferredResolution: null,
    updatedAt: new Date().toISOString(),
  };
}

export function createEmptyReturnDraft(): ReturnDraft {
  return {
    id: `sr-draft-${Date.now().toString(36)}`,
    invoiceId: null,
    lines: [],
    preferredResolution: null,
    updatedAt: new Date().toISOString(),
  };
}

/** Ensures condition split stays balanced when returnQty changes. */
export function rebalanceConditionsToQty(
  prev: ConditionSplit,
  nextQty: number,
): ConditionSplit {
  const qty = Math.max(0, Math.trunc(nextQty));
  if (qty === 0) return emptyConditions();
  const total = sumConditions(prev);
  if (total === qty) return prev;
  // Default unallocated units to pending_inspection (safe: never auto-adds sellable stock!)
  if (total === 0) {
    return { good: 0, damaged: 0, defective: 0, pending_inspection: qty };
  }
  if (total < qty) {
    return {
      ...prev,
      pending_inspection: prev.pending_inspection + (qty - total),
    };
  }
  // Shrink from pending_inspection -> good -> damaged -> defective
  let excess = total - qty;
  const next = { ...prev };
  for (const key of [
    "pending_inspection",
    "good",
    "damaged",
    "defective",
  ] as const) {
    const take = Math.min(next[key], excess);
    next[key] -= take;
    excess -= take;
    if (excess === 0) break;
  }
  return next;
}

export function calculateDraftTotals(
  invoice: ReturnableInvoice | undefined,
  draft: ReturnDraft,
): {
  selectedLineCount: number;
  totalReturnQty: number;
  totalReturnPaise: number;
  goodQty: number;
  damagedOrDefectiveQty: number;
  pendingInspectionQty: number;
  validationErrors: string[];
  canReview: boolean;
} {
  const validationErrors: string[] = [];
  if (!invoice) {
    return {
      selectedLineCount: 0,
      totalReturnQty: 0,
      totalReturnPaise: 0,
      goodQty: 0,
      damagedOrDefectiveQty: 0,
      pendingInspectionQty: 0,
      validationErrors: ["Select an eligible invoice first."],
      canReview: false,
    };
  }

  if (!isInvoiceEligibleForReturn(invoice)) {
    return {
      selectedLineCount: 0,
      totalReturnQty: 0,
      totalReturnPaise: 0,
      goodQty: 0,
      damagedOrDefectiveQty: 0,
      pendingInspectionQty: 0,
      validationErrors: [
        "This invoice is no longer eligible for return (cancelled or fully returned).",
      ],
      canReview: false,
    };
  }

  const lineById = new Map(invoice.lines.map((l) => [l.lineId, l]));
  let selectedLineCount = 0;
  let totalReturnQty = 0;
  let totalReturnPaise = 0;
  let goodQty = 0;
  let damagedOrDefectiveQty = 0;
  let pendingInspectionQty = 0;

  for (const dl of draft.lines) {
    if (!dl.selected || dl.returnQty <= 0) continue;
    const orig = lineById.get(dl.lineId);
    if (!orig) {
      validationErrors.push(`${dl.productName}: Line not found on invoice.`);
      continue;
    }
    const maxQty = getRemainingReturnableQty(orig);
    if (!Number.isInteger(dl.returnQty) || dl.returnQty <= 0) {
      validationErrors.push(`${dl.productName}: Enter a valid whole quantity.`);
      continue;
    }
    if (dl.returnQty > maxQty) {
      validationErrors.push(
        `${dl.productName}: Cannot return ${dl.returnQty}; only ${maxQty} remaining.`,
      );
    }
    const condSum = sumConditions(dl.conditions);
    if (condSum !== dl.returnQty) {
      validationErrors.push(
        `${dl.productName}: Condition split (${condSum}) must equal return qty (${dl.returnQty}).`,
      );
    }
    if (!dl.reason) {
      validationErrors.push(`${dl.productName}: Select a return reason.`);
    } else if (dl.reason === "Other" && !dl.notes.trim()) {
      validationErrors.push(
        `${dl.productName}: Notes are required when reason is "Other".`,
      );
    }

    selectedLineCount += 1;
    totalReturnQty += dl.returnQty;
    totalReturnPaise += calculateLineReturnValuePaise(orig, dl.returnQty);
    goodQty += dl.conditions.good;
    damagedOrDefectiveQty += dl.conditions.damaged + dl.conditions.defective;
    pendingInspectionQty += dl.conditions.pending_inspection;
  }

  if (selectedLineCount === 0) {
    validationErrors.push(
      "Select at least one product and quantity to return.",
    );
  }

  return {
    selectedLineCount,
    totalReturnQty,
    totalReturnPaise,
    goodQty,
    damagedOrDefectiveQty,
    pendingInspectionQty,
    validationErrors,
    canReview: selectedLineCount > 0 && validationErrors.length === 0,
  };
}

/** Permitted Phase 15.2 resolution options based on original invoice payment rules. */
export function getPermittedResolutions(
  invoice: ReturnableInvoice,
): { option: ReturnResolutionOption; allowed: boolean; note: string }[] {
  const canCreditAdj = !invoice.isWalkIn && invoice.invoiceOutstandingPaise > 0;
  return [
    {
      option: "cash_refund",
      allowed: invoice.cashPaidPaise > 0 || invoice.upiPaidPaise > 0,
      note:
        invoice.cashPaidPaise > 0 || invoice.upiPaidPaise > 0
          ? "Refund cash up to paid portion (Phase 15.2)"
          : "No cash/UPI collected on this credit bill",
    },
    {
      option: "upi_refund",
      allowed: invoice.upiPaidPaise > 0 || invoice.cashPaidPaise > 0,
      note:
        invoice.upiPaidPaise > 0
          ? "Manual UPI refund confirmation (Phase 15.2)"
          : "Allowed only with owner confirmation",
    },
    {
      option: "credit_adjustment",
      allowed: !invoice.isWalkIn,
      note: canCreditAdj
        ? "Reduces unpaid invoice/customer outstanding"
        : !invoice.isWalkIn
          ? "Records customer credit balance"
          : "Requires a named customer (not Walk-in)",
    },
    {
      option: "product_exchange",
      allowed: true,
      note: "Apply return value toward replacement item (Phase 15.2)",
    },
  ];
}

export function searchEligibleInvoices(
  invoices: readonly ReturnableInvoice[],
  query: string,
  fromDate: string,
  toDate: string,
): ReturnableInvoice[] {
  const q = query.trim().toLowerCase();
  return invoices.filter((inv) => {
    if (!isInvoiceEligibleForReturn(inv)) return false;
    if (fromDate && inv.date < fromDate) return false;
    if (toDate && inv.date > toDate) return false;
    if (!q) return true;
    return (
      inv.invoiceNumber.toLowerCase().includes(q) ||
      inv.customerName.toLowerCase().includes(q) ||
      inv.customerPhone.toLowerCase().includes(q) ||
      inv.lines.some(
        (l) =>
          l.productName.toLowerCase().includes(q) ||
          l.sku.toLowerCase().includes(q),
      )
    );
  });
}

export function computeDashboardSummary(records: readonly SalesReturnRecord[]) {
  let totalValuePaise = 0;
  let refundsPaise = 0;
  let pendingCount = 0;
  for (const r of records) {
    totalValuePaise += r.amountPaise;
    if (r.isRefunded) refundsPaise += r.amountPaise;
    if (r.status === "pending_resolution") pendingCount += 1;
  }
  return {
    totalReturns: records.length,
    totalValuePaise,
    refundsPaise,
    pendingCount,
  };
}

export function loadReturnDraft(): ReturnDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SALES_RETURN_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ReturnDraft;
    if (
      parsed &&
      typeof parsed.id === "string" &&
      Array.isArray(parsed.lines)
    ) {
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

export function saveReturnDraft(draft: ReturnDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      SALES_RETURN_DRAFT_KEY,
      JSON.stringify({ ...draft, updatedAt: new Date().toISOString() }),
    );
  } catch {
    // Ignore quota errors
  }
}

export function clearReturnDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SALES_RETURN_DRAFT_KEY);
  } catch {
    // Ignore
  }
}

export function hasDraftChanges(draft: ReturnDraft): boolean {
  return (
    draft.invoiceId !== null &&
    draft.lines.some((l) => l.selected || l.returnQty > 0)
  );
}

export function updateDraftLine(
  draft: ReturnDraft,
  lineId: string,
  updater: (line: ReturnDraftLine) => ReturnDraftLine,
): ReturnDraft {
  return {
    ...draft,
    lines: draft.lines.map((l) => (l.lineId === lineId ? updater(l) : l)),
    updatedAt: new Date().toISOString(),
  };
}
