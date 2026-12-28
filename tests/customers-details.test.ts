import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SAMPLE_CUSTOMERS } from "../src/customers/data/sampleCustomers.ts";
import {
  SAMPLE_BILLS,
  SAMPLE_LEDGER_DATASET,
} from "../src/customers/data/sampleLedgerData.ts";
import {
  createCustomerLedgerRepository,
  validateOpeningBalanceInput,
} from "../src/customers/repository/customerLedgerRepository.ts";
import { createCustomerRepository } from "../src/customers/repository/customerRepository.ts";
import {
  buildCustomerViewItems,
  computeCustomerFinancialSummaries,
} from "../src/customers/services/customerFinancialService.ts";
import {
  allocatePaymentOldestFirst,
  computeCustomerDetailsFinancials,
  filterLedgerByDateRange,
  ledgerDatasetToTransactionFixtures,
  resolveLedgerDateRange,
} from "../src/customers/services/customerLedgerEngine.ts";
import type {
  CustomerBillRecord,
  LedgerDataset,
} from "../src/customers/types/customerLedgerTypes.ts";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

function makeBill(
  id: string,
  billNumber: string,
  accountId: string,
  soldAt: string,
  netAmountPaise: number,
  extra: Partial<CustomerBillRecord> = {},
): CustomerBillRecord {
  return {
    id,
    billNumber,
    accountId,
    soldAt,
    mode: "wholesale",
    status: extra.status ?? "posted",
    isHistoricalReference: extra.isHistoricalReference,
    customerSnapshot: {
      displayName: "Demo Shop",
      reference: "CUS-TEST",
      phone: "9800000001",
      location: "Manjeri",
    },
    lines: [
      {
        sku: "AP-1002",
        productName: "Prestige Cooker Gasket 5L",
        quantity: 1,
        unitPricePaise: netAmountPaise,
        itemDiscountPaise: 0,
      },
    ],
    billDiscountPaise: 0,
    roundOffPaise: 0,
    netAmountPaise,
  };
}

describe("Customer Ledger — 8 Mandatory Accounting Test Cases", () => {
  it("TC1: Opening ₹5,000 + Sales ₹3,000 - Payment ₹2,000 = ₹6,000 (opening separate from sales)", () => {
    const ds: LedgerDataset = {
      openingBalances: [
        {
          id: "ob1",
          accountId: "acc1",
          reference: "OB-0001",
          amountPaise: 500000,
          asOfDate: "2026-01-01",
          customReference: "",
          notes: "",
          createdAt: "2026-01-01T00:00:00.000Z",
          submissionId: "sub1",
          immutable: true,
        },
      ],
      bills: [
        makeBill("b1", "INV-1", "acc1", "2026-01-03T10:00:00.000Z", 300000),
      ],
      receipts: [
        {
          id: "r1",
          reference: "RCP-1",
          accountId: "acc1",
          receivedAt: "2026-01-05T10:00:00.000Z",
          amountPaise: 200000,
          method: "Cash",
          allocations: [
            {
              targetType: "opening_balance",
              targetId: "ob1",
              targetReference: "OB-0001",
              amountPaise: 200000,
            },
          ],
        },
      ],
      otherCredits: [],
    };
    const res = computeCustomerDetailsFinancials("acc1", ds);
    assert.equal(res.openingDuesPaise, 500000);
    assert.equal(res.totalSalesPaise, 300000);
    assert.equal(res.totalReceivedPaise, 200000);
    assert.equal(res.outstandingPaise, 600000);
    assert.equal(res.ledgerEntries.at(-1)?.runningBalancePaise, 600000);
  });

  it("TC2: Fully Paid Sale ₹1,000 with immediate receipt ₹1,000 increases outstanding by ₹0", () => {
    const ds: LedgerDataset = {
      openingBalances: [],
      bills: [
        makeBill("b1", "INV-1", "acc2", "2026-01-05T10:00:00.000Z", 100000),
      ],
      receipts: [
        {
          id: "r1",
          reference: "RCP-1",
          accountId: "acc2",
          receivedAt: "2026-01-05T10:00:00.000Z",
          amountPaise: 100000,
          method: "UPI",
          allocations: [
            {
              targetType: "bill",
              targetId: "b1",
              targetReference: "INV-1",
              amountPaise: 100000,
            },
          ],
        },
      ],
      otherCredits: [],
    };
    const res = computeCustomerDetailsFinancials("acc2", ds);
    assert.equal(res.outstandingPaise, 0);
    assert.equal(res.bills[0]?.paymentStatus, "paid");
  });

  it("TC3: Partial Payment — Bill ₹1,047 - Payment ₹1,000 = ₹47 outstanding", () => {
    const ds: LedgerDataset = {
      openingBalances: [],
      bills: [
        makeBill("b1", "INV-1", "acc3", "2026-01-06T10:00:00.000Z", 104700),
      ],
      receipts: [
        {
          id: "r1",
          reference: "RCP-1",
          accountId: "acc3",
          receivedAt: "2026-01-06T12:00:00.000Z",
          amountPaise: 100000,
          method: "Cash",
          allocations: [
            {
              targetType: "bill",
              targetId: "b1",
              targetReference: "INV-1",
              amountPaise: 100000,
            },
          ],
        },
      ],
      otherCredits: [],
    };
    const res = computeCustomerDetailsFinancials("acc3", ds);
    assert.equal(res.outstandingPaise, 4700);
    assert.equal(res.bills[0]?.paymentStatus, "partially_paid");
    assert.equal(res.bills[0]?.remainingBalancePaise, 4700);
  });

  it("TC4: Oldest Debt Allocation — OB ₹1,000 + Bill A ₹700 + Bill B ₹300, payment ₹1,200", () => {
    const plan = allocatePaymentOldestFirst(
      [
        {
          targetType: "bill",
          targetId: "billB",
          reference: "Bill B",
          date: "2026-01-10",
          remainingPaise: 30000,
        },
        {
          targetType: "opening_balance",
          targetId: "ob",
          reference: "OB-0001",
          date: "2026-01-01",
          remainingPaise: 100000,
        },
        {
          targetType: "bill",
          targetId: "billA",
          reference: "Bill A",
          date: "2026-01-05",
          remainingPaise: 70000,
        },
      ],
      120000,
    );
    const byId = new Map(plan.allocations.map((a) => [a.targetId, a]));
    assert.equal(byId.get("ob")?.remainingAfterPaise, 0);
    assert.equal(byId.get("billA")?.remainingAfterPaise, 50000);
    assert.equal(byId.get("billB")?.remainingAfterPaise, 30000);
    assert.equal(plan.unallocatedPaise, 0);
    const totalRemaining = plan.allocations.reduce(
      (s, a) => s + a.remainingAfterPaise,
      0,
    );
    assert.equal(totalRemaining, 80000);
  });

  it("TC5: Date Filter preserves period opening balance ₹5,000 -> closing ₹6,000", () => {
    const ds: LedgerDataset = {
      openingBalances: [
        {
          id: "ob1",
          accountId: "acc5",
          reference: "OB-0001",
          amountPaise: 500000,
          asOfDate: "2026-01-01",
          customReference: "",
          notes: "",
          createdAt: "2026-01-01T00:00:00.000Z",
          submissionId: "sub5",
          immutable: true,
        },
      ],
      bills: [
        makeBill("b1", "INV-1", "acc5", "2026-02-05T10:00:00.000Z", 300000),
      ],
      receipts: [
        {
          id: "r1",
          reference: "RCP-1",
          accountId: "acc5",
          receivedAt: "2026-02-10T10:00:00.000Z",
          amountPaise: 200000,
          method: "UPI",
          allocations: [
            {
              targetType: "bill",
              targetId: "b1",
              targetReference: "INV-1",
              amountPaise: 200000,
            },
          ],
        },
      ],
      otherCredits: [],
    };
    const full = computeCustomerDetailsFinancials("acc5", ds);
    const period = filterLedgerByDateRange(
      full.ledgerEntries,
      "2026-02-01",
      "2026-02-28",
    );
    assert.equal(period.openingBalancePaise, 500000);
    assert.equal(period.totalDueAddedPaise, 300000);
    assert.equal(period.totalReceivedPaise, 200000);
    assert.equal(period.closingBalancePaise, 600000);
    assert.equal(period.entries.at(-1)?.runningBalancePaise, 600000);

    // Indian Financial Year check (Feb 2027 -> FY 2026-04-01 to 2027-03-31)
    const fy = resolveLedgerDateRange("this_fy", "", "", new Date(2027, 1, 15));
    assert.equal(fy.fromDate, "2026-04-01");
    assert.equal(fy.toDate, "2027-03-31");
  });

  it("TC6: Historical reference-only bill ₹3,000 does NOT double-count Opening Balance ₹10,000", () => {
    const ds: LedgerDataset = {
      openingBalances: [
        {
          id: "ob1",
          accountId: "acc6",
          reference: "OB-0001",
          amountPaise: 1000000,
          asOfDate: "2026-12-31",
          customReference: "",
          notes: "",
          createdAt: "2026-12-31T00:00:00.000Z",
          submissionId: "sub6",
          immutable: true,
        },
      ],
      bills: [
        makeBill("bh", "HIST-1", "acc6", "2026-12-15T10:00:00.000Z", 300000, {
          isHistoricalReference: true,
        }),
      ],
      receipts: [],
      otherCredits: [],
    };
    const res = computeCustomerDetailsFinancials("acc6", ds);
    assert.equal(res.outstandingPaise, 1000000);
    assert.equal(res.totalSalesPaise, 0);
    assert.equal(res.historicalReferenceBills.length, 1);
  });

  it("TC7: Duplicate opening balance confirmation creates exactly ONE entry & validates future dates/overlaps", () => {
    const storage = memoryStorage();
    const repo = createCustomerLedgerRepository({ storage });

    // Future date blocked
    const futureCheck = validateOpeningBalanceInput(
      {
        accountId: "cust-demo-0006",
        amountPaise: 500000,
        asOfDate: "2099-01-01",
      },
      repo.getDataset(),
      "2026-12-28",
    );
    assert.equal(futureCheck.valid, false);

    // Overlap warning on customer with posted bill (CUS-0004)
    const overlapCheck = validateOpeningBalanceInput(
      {
        accountId: "cust-demo-0004",
        amountPaise: 200000,
        asOfDate: "2026-12-20",
      },
      repo.getDataset(),
      "2026-12-28",
    );
    assert.equal(overlapCheck.valid, true);
    assert.ok(overlapCheck.overlapWarning);

    // Idempotent duplicate submission creates exactly ONE record
    const first = repo.addOpeningBalance(
      {
        accountId: "cust-demo-0006",
        amountPaise: 500000,
        asOfDate: "2026-12-01",
        submissionId: "unique-sub-123",
      },
      "2026-12-28",
    );
    const second = repo.addOpeningBalance(
      {
        accountId: "cust-demo-0006",
        amountPaise: 500000,
        asOfDate: "2026-12-01",
        submissionId: "unique-sub-123",
      },
      "2026-12-28",
    );
    assert.equal(first.duplicateIgnored, false);
    assert.equal(second.duplicateIgnored, true);
    assert.equal(
      repo
        .getDataset()
        .openingBalances.filter((o) => o.accountId === "cust-demo-0006").length,
      1,
    );
    assert.equal(first.record.reference, "OB-0003");
  });

  it("TC8: Archiving a customer with ₹5,000 outstanding preserves full balance", () => {
    const custRepo = createCustomerRepository({ storage: memoryStorage() });
    const ledgerRepo = createCustomerLedgerRepository({
      storage: memoryStorage(),
    });
    const created = custRepo.createCustomer({
      customerType: "wholesale",
      shopName: "Archive Test Spares",
      customerName: "",
      contactPerson: "",
      primaryPhone: "9800000991",
      alternativePhone: "",
      location: "Tirur",
      address: "",
      district: "Malappuram",
      state: "Kerala",
      pinCode: "",
      email: "",
      notes: "",
    });
    ledgerRepo.addOpeningBalance(
      {
        accountId: created.accountId,
        amountPaise: 500000,
        asOfDate: "2026-12-01",
        submissionId: "arch-test-1",
      },
      "2026-12-28",
    );
    const archived = custRepo.archiveCustomer(created.accountId);
    assert.equal(archived.status, "archived");
    const fin = computeCustomerDetailsFinancials(
      created.accountId,
      ledgerRepo.getDataset(),
    );
    assert.equal(fin.outstandingPaise, 500000);
  });
});

describe("Sample Dataset Full Reconciliation (32 bills, 20 customers)", () => {
  it("contains >= 30 bills and reconciles Directory, Details, Ledger Closing & Debt Breakdown identically", () => {
    assert.ok(
      SAMPLE_BILLS.length >= 30,
      `Expected >= 30 bills, got ${SAMPLE_BILLS.length}`,
    );

    const txFixtures = ledgerDatasetToTransactionFixtures(
      SAMPLE_LEDGER_DATASET,
    );
    const directoryItems = buildCustomerViewItems(
      SAMPLE_CUSTOMERS,
      txFixtures,
      "owner",
    );

    for (const item of directoryItems) {
      const details = computeCustomerDetailsFinancials(
        item.customer.accountId,
        SAMPLE_LEDGER_DATASET,
      );
      const ledgerClosing =
        details.ledgerEntries.at(-1)?.runningBalancePaise ?? 0;
      const debtSum = details.outstandingItems.reduce(
        (s, d) => s + d.remainingPaise,
        0,
      );

      assert.equal(
        item.financial?.totalBilledPaise,
        details.totalSalesPaise,
        "Opening dues must not be included in billed sales",
      );
      assert.equal(
        item.financial?.totalReceivedPaise,
        details.totalReceivedPaise,
        "Return credits must not be included in payments",
      );
      assert.equal(
        item.financial?.outstandingPaise,
        details.outstandingPaise,
        `Directory vs Details mismatch for ${item.customer.reference}`,
      );
      assert.equal(
        details.outstandingPaise,
        ledgerClosing,
        `Details vs Ledger closing mismatch for ${item.customer.reference}`,
      );
      assert.equal(
        details.outstandingPaise,
        debtSum,
        `Details vs Debt breakdown mismatch for ${item.customer.reference}`,
      );
    }

    // Verify negative balance is flagged (never silently clamped to 0)
    const negativeDs: LedgerDataset = {
      openingBalances: [],
      bills: [],
      receipts: [
        {
          id: "adv-1",
          reference: "RCP-ADV",
          accountId: "cust-adv",
          receivedAt: "2026-12-20T10:00:00.000Z",
          amountPaise: 50000,
          method: "UPI",
          allocations: [],
        },
      ],
      otherCredits: [],
    };
    const negRes = computeCustomerDetailsFinancials("cust-adv", negativeDs);
    assert.equal(negRes.outstandingPaise, -50000);
    assert.equal(negRes.needsCreditReview, true);
    const credit = computeCustomerFinancialSummaries(
      ledgerDatasetToTransactionFixtures(negativeDs),
    ).get("cust-adv");
    assert.equal(credit?.outstandingPaise, -50000);
    assert.equal(credit?.balanceStatus, "credit_review");

    // Verify product return credit reduces net quantity (CUS-0005 AP-1006: 6 bought, 2 returned -> 4 net)
    const c5 = computeCustomerDetailsFinancials(
      "cust-demo-0005",
      SAMPLE_LEDGER_DATASET,
    );
    const pump = c5.productHistory.find((p) => p.sku === "AP-1006")!;
    assert.equal(pump.totalQuantity, 6);
    assert.equal(pump.returnedQuantity, 2);
    assert.equal(pump.netQuantity, 4);
  });
});
