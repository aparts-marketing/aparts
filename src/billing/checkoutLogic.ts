import { parseOptionalPriceToPaise } from "../products/productPricing.ts";
import type { BillingCartItem, UserRole } from "./types.ts";
import type {
  BillingCheckoutDraft,
  BillingCustomerRecord,
  BillingDiscount,
  CalculatedCheckoutLine,
  CalculatedCheckoutSummary,
} from "./checkoutTypes.ts";

export const BILLING_CUSTOMERS_STORAGE_KEY = "aparts.billing.customers.v1";
export const BILLING_CHECKOUT_DRAFT_STORAGE_KEY =
  "aparts.billing.checkout.v1";

export const WALK_IN_CUSTOMER: BillingCustomerRecord = {
  id: "walk-in",
  name: "Walk-in Customer",
  phone: "",
  location: "Counter Sale",
  type: "retail",
  outstandingPaise: 0,
  isWalkIn: true,
};

/**
 * Isolated fictional Phase 14-compatible sample customers.
 * Kept strictly inside src/billing/ without modifying any customer module.
 */
export const SAMPLE_BILLING_CUSTOMERS: readonly BillingCustomerRecord[] = [
  WALK_IN_CUSTOMER,
  {
    id: "cust-001",
    name: "Malabar Home Care",
    phone: "+91 90000 21001",
    location: "Kozhikode",
    type: "wholesale",
    outstandingPaise: 200000, // ₹2,000
  },
  {
    id: "cust-002",
    name: "Ernad Appliance Service",
    phone: "+91 90000 21002",
    location: "Manjeri",
    type: "wholesale",
    outstandingPaise: 450000, // ₹4,500
  },
  {
    id: "cust-003",
    name: "Demo Retail Buyer A",
    phone: "+91 90000 21003",
    location: "Perinthalmanna",
    type: "retail",
    outstandingPaise: 35000, // ₹350
  },
  {
    id: "cust-004",
    name: "Demo Retail Buyer B",
    phone: "+91 90000 21004",
    location: "Malappuram",
    type: "retail",
    outstandingPaise: 0,
  },
  {
    id: "cust-005",
    name: "Legacy Inactive Buyer",
    phone: "+91 90000 21099",
    location: "Thrissur",
    type: "wholesale",
    outstandingPaise: 120000,
    archived: true, // Excluded from normal selection!
  },
];

export function createEmptyCheckoutDraft(): BillingCheckoutDraft {
  return {
    customerId: WALK_IN_CUSTOMER.id,
    itemDiscounts: {},
    billDiscount: { mode: "amount", value: "" },
    payment: {
      method: "cash",
      cashInput: "",
      upiInput: "",
      partialChannel: "cash",
      upiReference: "",
      upiConfirmed: false,
    },
  };
}

export function canApplyBillingDiscount(role: UserRole): boolean {
  return role === "owner";
}

export function canAllowCreditSale(role: UserRole): boolean {
  return role === "owner";
}

export function loadBillingCustomers(): BillingCustomerRecord[] {
  if (typeof window === "undefined") return [...SAMPLE_BILLING_CUSTOMERS];
  try {
    const raw = window.localStorage.getItem(BILLING_CUSTOMERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as BillingCustomerRecord[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fall through
  }
  return [...SAMPLE_BILLING_CUSTOMERS];
}

export function saveQuickAddBillingCustomer(
  existing: readonly BillingCustomerRecord[],
  input: {
    name: string;
    phone: string;
    location: string;
    type: "retail" | "wholesale";
  },
): { ok: true; customer: BillingCustomerRecord; all: BillingCustomerRecord[] } | { ok: false; error: string } {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const location = input.location.trim();
  if (!name) return { ok: false, error: "Customer name is required." };
  if (input.type === "wholesale" && (!phone || !location)) {
    return {
      ok: false,
      error: "Phone and location are required for wholesale customers.",
    };
  }
  const customer: BillingCustomerRecord = {
    id: `cust-local-${Date.now().toString(36)}`,
    name,
    phone,
    location: location || "Local",
    type: input.type,
    outstandingPaise: 0,
  };
  const all = [...existing, customer];
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        BILLING_CUSTOMERS_STORAGE_KEY,
        JSON.stringify(all),
      );
    } catch {
      // Ignore
    }
  }
  return { ok: true, customer, all };
}

export function loadCheckoutDraft(): BillingCheckoutDraft {
  if (typeof window === "undefined") return createEmptyCheckoutDraft();
  try {
    const raw = window.localStorage.getItem(BILLING_CHECKOUT_DRAFT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<BillingCheckoutDraft>;
      if (parsed && parsed.payment) {
        return {
          ...createEmptyCheckoutDraft(),
          ...parsed,
          payment: {
            ...createEmptyCheckoutDraft().payment,
            ...parsed.payment,
          },
          billDiscount: parsed.billDiscount ?? { mode: "amount", value: "" },
          itemDiscounts: parsed.itemDiscounts ?? {},
        };
      }
    }
  } catch {
    // Ignore
  }
  return createEmptyCheckoutDraft();
}

export function saveCheckoutDraft(draft: BillingCheckoutDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      BILLING_CHECKOUT_DRAFT_STORAGE_KEY,
      JSON.stringify(draft),
    );
  } catch {
    // Ignore
  }
}

export function clearCheckoutDraftStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(BILLING_CHECKOUT_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

function resolveDiscountPaise(
  discount: BillingDiscount | undefined,
  basePaise: number,
  allowDiscount: boolean,
): { paise: number; error?: string } {
  if (!discount || discount.value.trim() === "") {
    return { paise: 0 };
  }
  if (!allowDiscount) {
    return {
      paise: 0,
      error: "Only Owner can apply discounts.",
    };
  }
  const trimmed = discount.value.trim();
  if (trimmed.startsWith("-")) {
    return { paise: 0, error: "Discount cannot be negative." };
  }
  if (discount.mode === "percent") {
    if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
      return { paise: 0, error: "Enter a valid percentage." };
    }
    const [whole, frac = ""] = trimmed.split(".");
    const basisPoints =
      Number.parseInt(whole!, 10) * 100 +
      Number.parseInt(frac.padEnd(2, "0"), 10);
    if (basisPoints > 10_000) {
      return { paise: 0, error: "Percentage cannot exceed 100%." };
    }
    // Exact integer arithmetic in basis points (100.00% = 10000 bps).
    const amount = Number(
      (BigInt(Math.max(0, basePaise)) * BigInt(basisPoints) + 5000n) / 10000n,
    );
    return { paise: Math.min(amount, Math.max(0, basePaise)) };
  }

  const parsed = parseOptionalPriceToPaise(trimmed);
  if (parsed.status === "invalid" || parsed.paise === null) {
    return { paise: 0, error: parsed.error ?? "Enter a valid discount." };
  }
  if (parsed.paise > Math.max(0, basePaise)) {
    return { paise: 0, error: "Discount exceeds applicable total." };
  }
  return { paise: parsed.paise };
}

/**
 * Complete integer-paise Phase 12.2 checkout calculation engine.
 * - Matches src/model.ts cumulative proportional bill-discount rounding.
 * - Keeps Change to Return strictly separate from Customer Credit (Balance Due).
 */
export function calculateCheckoutSummary(params: {
  items: readonly BillingCartItem[];
  checkout: BillingCheckoutDraft;
  customer: BillingCustomerRecord;
  role: UserRole;
}): CalculatedCheckoutSummary {
  const { items, checkout, customer, role } = params;
  const allowDiscount = canApplyBillingDiscount(role);
  const allowCredit = canAllowCreditSale(role);
  const validationErrors: string[] = [];

  if (items.length === 0) {
    validationErrors.push("Cart is empty. Add at least one product.");
  }

  let totalQuantity = 0;
  let grossSubtotalPaise = 0;
  let itemDiscountsTotalPaise = 0;

  const baseLines = items.map((item) => {
    const qty = Math.max(0, Math.trunc(item.quantity));
    totalQuantity += qty;
    if (item.unitPricePaise === null) {
      validationErrors.push(`Enter a selling price for ${item.name}.`);
    }
    const grossPaise =
      item.unitPricePaise === null ? 0 : qty * item.unitPricePaise;
    grossSubtotalPaise += grossPaise;

    const disc = resolveDiscountPaise(
      checkout.itemDiscounts[item.lineId],
      grossPaise,
      allowDiscount,
    );
    if (disc.error) {
      validationErrors.push(`${item.name}: ${disc.error}`);
    }
    itemDiscountsTotalPaise += disc.paise;
    return {
      item,
      qty,
      grossPaise,
      itemDiscountPaise: disc.paise,
      netBeforeBillDiscountPaise: Math.max(0, grossPaise - disc.paise),
      itemDiscountError: disc.error,
    };
  });

  const subtotalAfterItemDiscountsPaise = Math.max(
    0,
    grossSubtotalPaise - itemDiscountsTotalPaise,
  );

  const billDisc = resolveDiscountPaise(
    checkout.billDiscount,
    subtotalAfterItemDiscountsPaise,
    allowDiscount,
  );
  if (billDisc.error) {
    validationErrors.push(`Bill discount: ${billDisc.error}`);
  }
  const billDiscountPaise = billDisc.paise;
  const grandTotalPaise = Math.max(
    0,
    subtotalAfterItemDiscountsPaise - billDiscountPaise,
  );

  // Proportional cumulative bill-discount allocation matching src/model.ts!
  let runningNet = 0;
  let allocatedSoFar = 0;
  const lines: CalculatedCheckoutLine[] = baseLines.map((bl) => {
    runningNet += bl.netBeforeBillDiscountPaise;
    const targetAllocated =
      subtotalAfterItemDiscountsPaise > 0 && billDiscountPaise > 0
        ? Number(
            (BigInt(runningNet) * BigInt(billDiscountPaise) +
              BigInt(subtotalAfterItemDiscountsPaise) / 2n) /
              BigInt(subtotalAfterItemDiscountsPaise),
          )
        : 0;
    const allocatedBillDiscountPaise = Math.max(
      0,
      targetAllocated - allocatedSoFar,
    );
    allocatedSoFar += allocatedBillDiscountPaise;
    return {
      lineId: bl.item.lineId,
      sku: bl.item.sku,
      name: bl.item.name,
      quantity: bl.qty,
      unitPricePaise: bl.item.unitPricePaise,
      grossPaise: bl.grossPaise,
      itemDiscountPaise: bl.itemDiscountPaise,
      netBeforeBillDiscountPaise: bl.netBeforeBillDiscountPaise,
      allocatedBillDiscountPaise,
      finalLinePaise: Math.max(
        0,
        bl.netBeforeBillDiscountPaise - allocatedBillDiscountPaise,
      ),
      itemDiscountError: bl.itemDiscountError,
    };
  });

  // Payment parsing & separation (Change NEVER confused with Credit!)
  const { payment } = checkout;
  let cashReceivedPaise = 0;
  let upiReceivedPaise = 0;

  if (payment.method === "cash") {
    const parsed = parseOptionalPriceToPaise(payment.cashInput);
    if (parsed.status === "invalid") {
      validationErrors.push("Enter a valid cash amount.");
    } else {
      cashReceivedPaise = parsed.paise ?? 0;
    }
  } else if (payment.method === "upi") {
    const parsed = parseOptionalPriceToPaise(payment.upiInput);
    if (parsed.status === "invalid") {
      validationErrors.push("Enter a valid UPI amount.");
    } else {
      upiReceivedPaise = parsed.paise ?? 0;
    }
  } else if (payment.method === "partial") {
    const raw =
      payment.partialChannel === "cash" ? payment.cashInput : payment.upiInput;
    const parsed = parseOptionalPriceToPaise(raw);
    if (parsed.status === "invalid") {
      validationErrors.push("Enter a valid partial payment amount.");
    } else if (payment.partialChannel === "cash") {
      cashReceivedPaise = parsed.paise ?? 0;
    } else {
      upiReceivedPaise = parsed.paise ?? 0;
    }
  } else if (payment.method === "mixed") {
    const cParsed = parseOptionalPriceToPaise(payment.cashInput);
    const uParsed = parseOptionalPriceToPaise(payment.upiInput);
    if (cParsed.status === "invalid" || uParsed.status === "invalid") {
      validationErrors.push("Enter valid Cash and UPI amounts.");
    } else {
      cashReceivedPaise = cParsed.paise ?? 0;
      upiReceivedPaise = uParsed.paise ?? 0;
    }
  }

  // UPI cannot exceed remaining total (excess cash yields change; excess UPI is invalid!).
  if (upiReceivedPaise > grandTotalPaise && grandTotalPaise > 0) {
    validationErrors.push("UPI amount cannot exceed the grand total.");
  }
  if (upiReceivedPaise > 0 && !payment.upiConfirmed) {
    validationErrors.push(
      "Confirm UPI payment receipt manually before continuing.",
    );
  }

  const totalReceivedPaise = cashReceivedPaise + upiReceivedPaise;
  const remainingAfterUpi = Math.max(0, grandTotalPaise - upiReceivedPaise);
  const changeToReturnPaise =
    cashReceivedPaise > remainingAfterUpi
      ? cashReceivedPaise - remainingAfterUpi
      : 0;
  const appliedToBillPaise = Math.min(grandTotalPaise, totalReceivedPaise);
  const balanceDuePaise = Math.max(0, grandTotalPaise - appliedToBillPaise);

  if (payment.method === "cash" && balanceDuePaise > 0) {
    validationErrors.push(
      "Cash received is less than Grand Total. Use Partial Payment for credit balance.",
    );
  }
  if (payment.method === "upi" && balanceDuePaise > 0) {
    validationErrors.push(
      "UPI amount is less than Grand Total. Use Partial Payment for credit balance.",
    );
  }
  if (balanceDuePaise > 0) {
    if (!allowCredit) {
      validationErrors.push("Only Owner can approve credit balance.");
    }
    if (customer.isWalkIn) {
      validationErrors.push(
        "Select a valid customer to record an unpaid credit balance.",
      );
    }
  }

  const previousOutstandingPaise = customer.isWalkIn
    ? 0
    : customer.outstandingPaise;
  const projectedOutstandingPaise = previousOutstandingPaise + balanceDuePaise;

  return {
    itemCount: items.length,
    totalQuantity,
    grossSubtotalPaise,
    itemDiscountsTotalPaise,
    subtotalAfterItemDiscountsPaise,
    billDiscountPaise,
    billDiscountError: billDisc.error,
    grandTotalPaise,
    cashReceivedPaise,
    upiReceivedPaise,
    totalReceivedPaise,
    appliedToBillPaise,
    changeToReturnPaise,
    balanceDuePaise,
    previousOutstandingPaise,
    projectedOutstandingPaise,
    lines,
    validationErrors,
    canReview: items.length > 0 && validationErrors.length === 0,
  };
}
