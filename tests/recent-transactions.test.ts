import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getRecentTransactions,
  getTransactionOutstandingPaise,
  getTransactionPaymentStatus,
  getTransactionPrimaryLabel,
  type TransactionRecord,
} from "../src/home/recentTransactions.ts";
import { createSampleRecentTransactions } from "../src/home/recentTransactionsSampleData.ts";
import {
  formatTransactionFullDateTime,
  formatTransactionTime,
} from "../src/home/TransactionDateFormatter.ts";

const REF_DATE = new Date("2026-12-27T06:00:00Z"); // 2026-12-27 11:30 IST

describe("TransactionDateFormatter (Asia/Kolkata)", () => {
  it("formats today, yesterday, same-year older dates, and earlier-year dates", () => {
    assert.equal(
      formatTransactionTime("2026-12-27T10:45:00+05:30", REF_DATE),
      "10:45 AM",
    );
    assert.equal(
      formatTransactionTime("2026-12-26T16:30:00+05:30", REF_DATE),
      "Yesterday, 04:30 PM",
    );
    assert.equal(
      formatTransactionTime("2026-12-24T14:15:00+05:30", REF_DATE),
      "24 Dec, 02:15 PM",
    );
    assert.equal(
      formatTransactionTime("2025-12-24T14:15:00+05:30", REF_DATE),
      "24 Dec 2025, 02:15 PM",
    );
    assert.equal(
      formatTransactionFullDateTime("2026-12-27T10:45:00+05:30"),
      "27 Dec 2026, 10:45 AM",
    );
  });
});

describe("recentTransactions business rules", () => {
  it("derives Paid, Partial, Unpaid strictly for sales and purchases", () => {
    const paidSale: TransactionRecord = {
      id: "1",
      type: "sale",
      status: "completed",
      occurredAt: "2026-12-27T10:00:00+05:30",
      totalPaise: 125_000,
      paidPaise: 125_000,
    };
    const partialPurchase: TransactionRecord = {
      id: "2",
      type: "purchase",
      status: "completed",
      occurredAt: "2026-12-27T09:00:00+05:30",
      totalPaise: 850_000,
      paidPaise: 500_000,
    };
    const unpaidSale: TransactionRecord = {
      id: "3",
      type: "sale",
      status: "completed",
      occurredAt: "2026-12-26T11:00:00+05:30",
      totalPaise: 350_000,
      paidPaise: 0,
    };
    const standalonePayment: TransactionRecord = {
      id: "4",
      type: "payment_received",
      status: "completed",
      occurredAt: "2026-12-26T12:00:00+05:30",
      totalPaise: 200_000,
    };
    const salesReturn: TransactionRecord = {
      id: "5",
      type: "sales_return",
      status: "completed",
      occurredAt: "2026-12-25T12:00:00+05:30",
      totalPaise: 35_000,
    };

    assert.equal(getTransactionPaymentStatus(paidSale), "paid");
    assert.equal(getTransactionOutstandingPaise(paidSale), 0);
    assert.equal(getTransactionPaymentStatus(partialPurchase), "partial");
    assert.equal(getTransactionOutstandingPaise(partialPurchase), 350_000);
    assert.equal(getTransactionPaymentStatus(unpaidSale), "unpaid");
    assert.equal(getTransactionOutstandingPaise(unpaidSale), 350_000);
    assert.equal(getTransactionPaymentStatus(standalonePayment), null);
    assert.equal(getTransactionOutstandingPaise(standalonePayment), null);
    assert.equal(getTransactionPaymentStatus(salesReturn), null);
    assert.equal(getTransactionOutstandingPaise(salesReturn), null);
  });

  it("excludes drafts, cancellations, checkout payment duplicates, and duplicate ids, and sorts reverse chronologically", () => {
    const sample = createSampleRecentTransactions(REF_DATE);
    const homeFive = getRecentTransactions(sample, 5);
    const allCompleted = getRecentTransactions(sample);

    assert.equal(homeFive.totalCount, 6);
    assert.equal(homeFive.items.length, 5);
    assert.deepEqual(
      homeFive.items.map((t) => t.id),
      ["TX-1024", "TX-PUR-308", "TX-REC-204", "TX-1023", "TX-PAY-118"],
    );

    // All 5 transaction types exist across the 6 completed records
    assert.deepEqual(
      new Set(allCompleted.items.map((t) => t.type)),
      new Set([
        "sale",
        "purchase",
        "payment_received",
        "payment_made",
        "sales_return",
      ]),
    );
  });

  it("resolves primary labels for anonymous retail sales, returns, and named parties", () => {
    assert.equal(
      getTransactionPrimaryLabel({
        id: "A",
        type: "sale",
        status: "completed",
        saleMode: "retail",
        occurredAt: "2026-12-27T10:00:00+05:30",
        totalPaise: 10_000,
      }),
      "Retail Sale",
    );
    assert.equal(
      getTransactionPrimaryLabel({
        id: "B",
        type: "sale",
        status: "completed",
        saleMode: "wholesale",
        partyName: "Metro Home Appliances",
        occurredAt: "2026-12-27T10:00:00+05:30",
        totalPaise: 10_000,
      }),
      "Metro Home Appliances",
    );
    assert.equal(
      getTransactionPrimaryLabel({
        id: "C",
        type: "sales_return",
        status: "completed",
        saleMode: "retail",
        occurredAt: "2026-12-27T10:00:00+05:30",
        totalPaise: 10_000,
      }),
      "Retail Sales Return",
    );
  });

  it("returns empty items when there are no valid transactions", () => {
    const res = getRecentTransactions([], 5);
    assert.equal(res.totalCount, 0);
    assert.deepEqual(res.items, []);
  });
});

it("applies a return credit to the outstanding sale without inflating cash receipts", () => {
  const sale: TransactionRecord = {
    id: "sample-credit",
    type: "sale",
    status: "completed",
    occurredAt: REF_DATE.toISOString(),
    totalPaise: 28000,
    paidPaise: 20000,
    returnCreditPaise: 3000,
  };
  assert.equal(getTransactionOutstandingPaise(sale), 5000);
  assert.equal(getTransactionPaymentStatus(sale), "partial");
  assert.equal(sale.paidPaise, 20000);
  const settled = { ...sale, returnCreditPaise: 8000 };
  assert.equal(getTransactionOutstandingPaise(settled), 0);
  assert.equal(getTransactionPaymentStatus(settled), "paid");
});
