import type { PaymentAllocation } from "../../suppliers/types/supplier.ts";

export interface OutstandingBillAllocationCandidate {
  purchaseId: string;
  billRef: string;
  billDate: string;
  balancePaise: number;
}

/**
 * Computes a proposed oldest-bill-first allocation up to `paymentAmountPaise`.
 * Never allocates more than each bill's remaining balance or the total payment.
 */
export function suggestOldestFirstAllocations(
  outstandingBills: readonly OutstandingBillAllocationCandidate[],
  paymentAmountPaise: number,
): Record<string, number> {
  const result: Record<string, number> = {};
  let remaining = Math.max(0, Math.round(paymentAmountPaise));
  const sorted = [...outstandingBills]
    .filter((b) => b.balancePaise > 0)
    .sort((a, b) => {
      const cmp = a.billDate.localeCompare(b.billDate);
      if (cmp !== 0) return cmp;
      return a.purchaseId.localeCompare(b.purchaseId);
    });

  for (const bill of sorted) {
    if (remaining <= 0) break;
    const apply = Math.min(remaining, bill.balancePaise);
    if (apply > 0) {
      result[bill.purchaseId] = apply;
      remaining -= apply;
    }
  }
  return result;
}

export interface PaymentAllocationValidationResult {
  valid: boolean;
  error?: string;
  allocations: PaymentAllocation[];
}

/**
 * Strictly validates Phase 11.4 supplier payment allocations:
 * - Positive payment amount
 * - No overpayment above total outstanding (advances deferred until approved)
 * - No bill allocated more than its remaining balance
 * - Total allocated MUST equal payment amount exactly
 */
export function validateSupplierPaymentAllocation(params: {
  paymentAmountPaise: number | null;
  outstandingBills: readonly OutstandingBillAllocationCandidate[];
  allocationByPurchaseId: Readonly<Record<string, number>>;
}): PaymentAllocationValidationResult {
  const { paymentAmountPaise, outstandingBills, allocationByPurchaseId } =
    params;

  if (paymentAmountPaise === null || paymentAmountPaise <= 0) {
    return {
      valid: false,
      error: "Enter a payment amount greater than ₹0.",
      allocations: [],
    };
  }

  const totalOutstanding = outstandingBills.reduce(
    (sum, b) => sum + Math.max(0, b.balancePaise),
    0,
  );
  if (totalOutstanding <= 0) {
    return {
      valid: false,
      error: "This supplier has no outstanding bills to settle.",
      allocations: [],
    };
  }
  if (paymentAmountPaise > totalOutstanding) {
    return {
      valid: false,
      error: "Payment cannot exceed the total outstanding balance.",
      allocations: [],
    };
  }

  const byId = new Map(outstandingBills.map((b) => [b.purchaseId, b]));
  const allocations: PaymentAllocation[] = [];
  let sumAllocated = 0;

  for (const [purchaseId, rawAmt] of Object.entries(allocationByPurchaseId)) {
    const amt = Math.round(rawAmt);
    if (amt <= 0) continue;
    const bill = byId.get(purchaseId);
    if (!bill) {
      return {
        valid: false,
        error: "Selected bill is not valid for this supplier.",
        allocations: [],
      };
    }
    if (amt > bill.balancePaise) {
      return {
        valid: false,
        error: `Allocation for Bill #${bill.billRef} exceeds its remaining balance.`,
        allocations: [],
      };
    }
    sumAllocated += amt;
    allocations.push({ purchaseId, amountPaise: amt });
  }

  if (sumAllocated !== paymentAmountPaise) {
    return {
      valid: false,
      error: "Total allocated amount must equal the payment amount.",
      allocations: [],
    };
  }

  return { valid: true, allocations };
}
