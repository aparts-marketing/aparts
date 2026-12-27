import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatINRPaise,
  MASKED_AMOUNT,
} from "../src/home/CurrencyFormatter.ts";
import {
  calculateTodaySalesSummary,
  getKolkataDateKey,
  type SummaryTransactionRecord,
} from "../src/home/salesSummary.ts";
import { createSampleTodayTransactions } from "../src/home/todaySummarySampleData.ts";

const REF_DATE = new Date("2026-12-27T06:00:00Z"); // 2026-12-27 11:30 IST
const TODAY_ISO = "2026-12-27T11:30:00+05:30";

describe("CurrencyFormatter", () => {
  it("formats Indian Rupee amounts with en-IN grouping, omits .00, preserves non-zero paise", () => {
    assert.equal(formatINRPaise(0), "₹0");
    assert.equal(formatINRPaise(85_000), "₹850");
    assert.equal(formatINRPaise(125_000), "₹1,250");
    assert.equal(formatINRPaise(1_875_000), "₹18,750");
    assert.equal(formatINRPaise(12_500_000), "₹1,25,000");
    assert.equal(formatINRPaise(125_050), "₹1,250.50");
    assert.equal(formatINRPaise(105), "₹1.05");
    assert.equal(formatINRPaise(123_456_789_050), "₹1,23,45,67,890.50");
    assert.equal(MASKED_AMOUNT, "₹••••");
  });
});

describe("calculateTodaySalesSummary", () => {
  it("returns all zeros when there are no completed sales today", () => {
    const summary = calculateTodaySalesSummary([], REF_DATE);
    assert.deepEqual(summary, {
      dateKey: "2026-12-27",
      totalSalesPaise: 0,
      billCount: 0,
      cashPaise: 0,
      upiPaise: 0,
      creditPaise: 0,
    });
  });

  it("includes both retail and wholesale completed bills", () => {
    const records: SummaryTransactionRecord[] = [
      {
        id: "R1",
        kind: "sale",
        status: "completed",
        saleType: "retail",
        occurredAt: TODAY_ISO,
        totalPaise: 125_000,
        cashReceivedPaise: 125_000,
      },
      {
        id: "W1",
        kind: "sale",
        status: "completed",
        saleType: "wholesale",
        occurredAt: TODAY_ISO,
        totalPaise: 450_000,
        upiReceivedPaise: 450_000,
      },
    ];
    const summary = calculateTodaySalesSummary(records, REF_DATE);
    assert.equal(summary.billCount, 2);
    assert.equal(summary.totalSalesPaise, 575_000);
    assert.equal(summary.cashPaise, 125_000);
    assert.equal(summary.upiPaise, 450_000);
    assert.equal(summary.creditPaise, 0);
  });

  it("calculates partially paid and split checkout bills accurately", () => {
    const records: SummaryTransactionRecord[] = [
      {
        id: "P1",
        kind: "sale",
        status: "completed",
        saleType: "wholesale",
        occurredAt: TODAY_ISO,
        totalPaise: 225_000,
        cashReceivedPaise: 100_000,
        upiReceivedPaise: 75_000,
      },
    ];
    const summary = calculateTodaySalesSummary(records, REF_DATE);
    assert.equal(summary.totalSalesPaise, 225_000);
    assert.equal(summary.cashPaise, 100_000);
    assert.equal(summary.upiPaise, 75_000);
    assert.equal(summary.creditPaise, 50_000);
    assert.equal(
      summary.cashPaise + summary.upiPaise + summary.creditPaise,
      summary.totalSalesPaise,
    );
  });

  it("handles large monetary amounts cleanly in integer paise", () => {
    const records: SummaryTransactionRecord[] = [
      {
        id: "L1",
        kind: "sale",
        status: "completed",
        occurredAt: TODAY_ISO,
        totalPaise: 125_000_050, // ₹12,50,000.50
        cashReceivedPaise: 50_000_000,
        upiReceivedPaise: 45_000_050,
      },
    ];
    const summary = calculateTodaySalesSummary(records, REF_DATE);
    assert.equal(formatINRPaise(summary.totalSalesPaise), "₹12,50,000.50");
    assert.equal(formatINRPaise(summary.cashPaise), "₹5,00,000");
    assert.equal(formatINRPaise(summary.upiPaise), "₹4,50,000.50");
    assert.equal(formatINRPaise(summary.creditPaise), "₹3,00,000");
  });

  it("excludes drafts, cancellations, purchases, older due collections, yesterday sales, and duplicate bills/payments", () => {
    const records: SummaryTransactionRecord[] = [
      {
        id: "VALID",
        kind: "sale",
        status: "completed",
        occurredAt: TODAY_ISO,
        totalPaise: 100_000,
        payments: [
          {
            id: "PAY-1",
            method: "cash",
            amountPaise: 40_000,
            againstCurrentSale: true,
          },
          {
            id: "PAY-1",
            method: "cash",
            amountPaise: 40_000,
            againstCurrentSale: true,
          },
          {
            id: "PAY-OLD",
            method: "upi",
            amountPaise: 50_000,
            againstCurrentSale: false,
          },
          {
            id: "PAY-2",
            method: "upi",
            amountPaise: 30_000,
            againstCurrentSale: true,
          },
        ],
      },
      // Duplicate bill id ignored:
      {
        id: "VALID",
        kind: "sale",
        status: "completed",
        occurredAt: TODAY_ISO,
        totalPaise: 100_000,
        cashReceivedPaise: 100_000,
      },
      {
        id: "DRAFT",
        kind: "sale",
        status: "draft",
        occurredAt: TODAY_ISO,
        totalPaise: 90_000,
        cashReceivedPaise: 90_000,
      },
      {
        id: "CANCELLED",
        kind: "sale",
        status: "cancelled",
        occurredAt: TODAY_ISO,
        totalPaise: 80_000,
        upiReceivedPaise: 80_000,
      },
      {
        id: "PURCHASE",
        kind: "purchase",
        status: "completed",
        occurredAt: TODAY_ISO,
        totalPaise: 500_000,
        cashReceivedPaise: 500_000,
      },
      {
        id: "DEBT_COLLECTION",
        kind: "debt_collection",
        status: "completed",
        occurredAt: TODAY_ISO,
        totalPaise: 75_000,
        cashReceivedPaise: 75_000,
      },
      {
        id: "YESTERDAY",
        kind: "sale",
        status: "completed",
        occurredAt: "2026-12-26T23:59:00+05:30",
        totalPaise: 200_000,
        cashReceivedPaise: 200_000,
      },
      {
        id: "IST_MIDNIGHT",
        kind: "sale",
        status: "completed",
        occurredAt: "2026-12-26T18:30:00Z", // 00:00 IST on 2026-12-27
        totalPaise: 25_000,
        upiReceivedPaise: 25_000,
      },
    ];

    const summary = calculateTodaySalesSummary(records, REF_DATE);
    assert.equal(summary.billCount, 2);
    assert.equal(summary.totalSalesPaise, 125_000);
    assert.equal(summary.cashPaise, 40_000);
    assert.equal(summary.upiPaise, 55_000);
    assert.equal(summary.creditPaise, 30_000);
  });

  it("sample preview dataset reconciles to 12 bills, ₹18,750 total (₹8,500 Cash, ₹7,250 UPI, ₹3,000 Credit)", () => {
    const sample = createSampleTodayTransactions(REF_DATE);
    const summary = calculateTodaySalesSummary(sample, REF_DATE);
    assert.equal(summary.dateKey, getKolkataDateKey(REF_DATE));
    assert.equal(summary.billCount, 12);
    assert.equal(summary.totalSalesPaise, 1_875_000);
    assert.equal(summary.cashPaise, 850_000);
    assert.equal(summary.upiPaise, 725_000);
    assert.equal(summary.creditPaise, 300_000);
    assert.equal(
      summary.cashPaise + summary.upiPaise + summary.creditPaise,
      summary.totalSalesPaise,
    );
  });
});
