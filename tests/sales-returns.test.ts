import test from "node:test";
import assert from "node:assert/strict";
import { SAMPLE_RETURNABLE_INVOICES as invoices } from "../src/sales-returns/sampleData.ts";
import {
  calculateLineReturnValuePaise,
  isInvoiceEligibleForReturn,
} from "../src/sales-returns/returnLogic.ts";
import { calculateRefundBreakdown } from "../src/sales-returns/resolutionService.ts";
test("discounted returns and cancelled invoices", () => {
  assert.equal(calculateLineReturnValuePaise(invoices[2].lines[0], 2), 36000);
  assert.equal(isInvoiceEligibleForReturn(invoices[7]), false);
});
test("apply outstanding balance before cash refund", () => {
  const result = calculateRefundBreakdown({
    invoice: {
      ...invoices[4],
      grandTotalPaise: 100000,
      cashPaidPaise: 60000,
      upiPaidPaise: 0,
      invoiceOutstandingPaise: 40000,
    },
    eligibleReturnValuePaise: 50000,
    resolution: "cash_refund",
  });
  assert.equal(result.creditAdjustmentPaise, 40000);
  assert.equal(result.refundPayablePaise, 10000);
  assert.equal(result.remainingInvoiceBalancePaise, 0);
});
