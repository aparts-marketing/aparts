import type { BillingPriceMode } from "./types.ts";

export type DiscountMode = "amount" | "percent";

export interface BillingDiscount {
  mode: DiscountMode;
  /** Raw numeric input string (e.g. "100" or "10"). Empty string = no discount. */
  value: string;
}

export type BillingPaymentMethod =
  | "cash"
  | "upi"
  | "credit"
  | "partial"
  | "mixed";

export interface BillingCustomerRecord {
  id: string;
  name: string;
  phone: string;
  location: string;
  type: BillingPriceMode;
  /** Owner-only previous outstanding balance in integer INR paise. */
  outstandingPaise: number;
  archived?: boolean;
  isWalkIn?: boolean;
}

export interface BillingPaymentDraft {
  method: BillingPaymentMethod;
  /** Cash tendered by customer (for cash, partial-cash, or mixed). */
  cashInput: string;
  /** UPI amount received (for upi, partial-upi, or mixed). */
  upiInput: string;
  /** Sub-method when method === "partial". */
  partialChannel: "cash" | "upi";
  /** Optional manual UPI transaction reference. */
  upiReference: string;
  /** Explicit manual receipt confirmation for any UPI payment (> 0). */
  upiConfirmed: boolean;
}

export interface BillingCheckoutDraft {
  customerId: string;
  itemDiscounts: Record<string, BillingDiscount>;
  billDiscount: BillingDiscount;
  payment: BillingPaymentDraft;
}

export interface CalculatedCheckoutLine {
  lineId: string;
  sku: string;
  name: string;
  quantity: number;
  unitPricePaise: number | null;
  grossPaise: number;
  itemDiscountPaise: number;
  netBeforeBillDiscountPaise: number;
  allocatedBillDiscountPaise: number;
  finalLinePaise: number;
  itemDiscountError?: string;
}

export interface CalculatedCheckoutSummary {
  itemCount: number;
  totalQuantity: number;
  grossSubtotalPaise: number;
  itemDiscountsTotalPaise: number;
  subtotalAfterItemDiscountsPaise: number;
  billDiscountPaise: number;
  billDiscountError?: string;
  grandTotalPaise: number;
  cashReceivedPaise: number;
  upiReceivedPaise: number;
  totalReceivedPaise: number;
  /** Applied toward current bill (never exceeds grandTotalPaise). */
  appliedToBillPaise: number;
  /** Excess cash tendered to return to customer (NEVER confused with credit!). */
  changeToReturnPaise: number;
  /** Unpaid portion of current bill added to customer credit. */
  balanceDuePaise: number;
  previousOutstandingPaise: number;
  projectedOutstandingPaise: number;
  lines: CalculatedCheckoutLine[];
  validationErrors: string[];
  canReview: boolean;
}
