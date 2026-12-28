import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SAMPLE_CUSTOMERS } from "../src/customers/data/sampleCustomers.ts";
import { SAMPLE_LEDGER_DATASET } from "../src/customers/data/sampleLedgerData.ts";
import {
  createCustomerLedgerRepository,
  getNextReceiptReference,
} from "../src/customers/repository/customerLedgerRepository.ts";
import { computeCustomerDetailsFinancials } from "../src/customers/services/customerLedgerEngine.ts";
import {
  buildAutoAllocationPreview,
  buildManualAllocationPreview,
  distributeAcrossSelectedDebts,
  getEligibleDebtsForDate,
  hasDuplicateUpiReference,
  parsePaymentAmountToPaise,
  validatePaymentDate,
} from "../src/customers/services/customerPaymentService.ts";
import type {
  CustomerBillRecord,
  CustomerOpeningBalanceRecord,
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
      displayName: "Demo Customer",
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

function makeOpening(
  id: string,
  reference: string,
  accountId: string,
  asOfDate: string,
  amountPaise: number,
): CustomerOpeningBalanceRecord {
  return {
    id,
    accountId,
    reference,
    amountPaise,
    asOfDate,
    customReference: "",
    notes: "",
    createdAt: `${asOfDate}T09:00:00.000Z`,
    submissionId: `sub-${id}`,
    immutable: true,
  };
}

const TODAY = "2026-12-28";

describe("Customer Payment Collection", () => {
  it("TC1: Full payment settles balance to ₹0", () => {
    const seed: LedgerDataset = {
      openingBalances: [],
      bills: [makeBill("b1", "INV-1", "acc-1", "2026-12-01T10:00:00Z", 500000)],
      receipts: [],
      otherCredits: [],
    };
    const repo = createCustomerLedgerRepository({
      storage: memoryStorage(),
      seedDataset: seed,
    });
    const res = repo.recordPayment(
      {
        accountId: "acc-1",
        amountPaise: 500000,
        method: "Cash",
        paymentDate: "2026-12-10",
        allocations: [
          {
            targetType: "bill",
            targetId: "b1",
            targetReference: "INV-1",
            amountPaise: 500000,
          },
        ],
        operationId: "op-tc1",
      },
      TODAY,
    );
    assert.equal(res.duplicateIgnored, false);
    assert.equal(res.receipt.reference, "RCP-0001");
    assert.equal(res.receipt.previousBalancePaise, 500000);
    assert.equal(res.receipt.newBalancePaise, 0);

    const fin = computeCustomerDetailsFinancials("acc-1", repo.getDataset());
    assert.equal(fin.outstandingPaise, 0);
    assert.equal(fin.outstandingBillCount, 0);
    assert.equal(fin.bills[0]!.paymentStatus, "paid");
  });

  it("TC2: Partial payment updates remaining balance accurately", () => {
    const seed: LedgerDataset = {
      openingBalances: [],
      bills: [makeBill("b1", "INV-1", "acc-1", "2026-12-01T10:00:00Z", 500000)],
      receipts: [],
      otherCredits: [],
    };
    const repo = createCustomerLedgerRepository({
      storage: memoryStorage(),
      seedDataset: seed,
    });
    repo.recordPayment(
      {
        accountId: "acc-1",
        amountPaise: 200000,
        method: "UPI",
        transactionReference: "UTR10002",
        paymentDate: "2026-12-10",
        allocations: [
          {
            targetType: "bill",
            targetId: "b1",
            targetReference: "INV-1",
            amountPaise: 200000,
          },
        ],
        operationId: "op-tc2",
      },
      TODAY,
    );
    const fin = computeCustomerDetailsFinancials("acc-1", repo.getDataset());
    assert.equal(fin.outstandingPaise, 300000);
    assert.equal(fin.bills[0]!.paymentStatus, "partially_paid");
    assert.equal(fin.bills[0]!.amountReceivedPaise, 200000);
    assert.equal(fin.bills[0]!.remainingBalancePaise, 300000);
  });

  it("TC3: Automatic oldest-first allocation settles opening balance before bills", () => {
    const seed: LedgerDataset = {
      openingBalances: [
        makeOpening("ob1", "OB-0001", "acc-1", "2026-11-01", 100000),
      ],
      bills: [
        makeBill("bA", "INV-A", "acc-1", "2026-11-10T10:00:00Z", 70000),
        makeBill("bB", "INV-B", "acc-1", "2026-11-20T10:00:00Z", 30000),
      ],
      receipts: [],
      otherCredits: [],
    };
    const finBefore = computeCustomerDetailsFinancials("acc-1", seed);
    const eligible = getEligibleDebtsForDate(finBefore, "2026-12-10");
    const preview = buildAutoAllocationPreview(eligible, 120000);

    assert.equal(preview.allocatedPaise, 120000);
    assert.equal(preview.unallocatedPaise, 0);
    assert.deepEqual(preview.allocations, [
      {
        targetType: "opening_balance",
        targetId: "ob1",
        targetReference: "OB-0001",
        amountPaise: 100000,
      },
      {
        targetType: "bill",
        targetId: "bA",
        targetReference: "INV-A",
        amountPaise: 20000,
      },
    ]);

    const repo = createCustomerLedgerRepository({
      storage: memoryStorage(),
      seedDataset: seed,
    });
    repo.recordPayment(
      {
        accountId: "acc-1",
        amountPaise: 120000,
        method: "Cash",
        paymentDate: "2026-12-10",
        allocations: preview.allocations,
        operationId: "op-tc3",
      },
      TODAY,
    );
    const finAfter = computeCustomerDetailsFinancials(
      "acc-1",
      repo.getDataset(),
    );
    assert.equal(finAfter.outstandingPaise, 80000);
    assert.equal(finAfter.remainingOpeningDuePaise, 0);
    assert.equal(
      finAfter.bills.find((b) => b.id === "bA")!.remainingBalancePaise,
      50000,
    );
    assert.equal(
      finAfter.bills.find((b) => b.id === "bB")!.remainingBalancePaise,
      30000,
    );
  });

  it("TC4: Targeted bill payment leaves older opening balance and older bills unchanged", () => {
    const seed: LedgerDataset = {
      openingBalances: [
        makeOpening("ob1", "OB-0001", "acc-1", "2026-11-01", 100000),
      ],
      bills: [
        makeBill("bA", "INV-A", "acc-1", "2026-11-10T10:00:00Z", 70000),
        makeBill("bB", "INV-B", "acc-1", "2026-11-20T10:00:00Z", 30000),
      ],
      receipts: [],
      otherCredits: [],
    };
    const finBefore = computeCustomerDetailsFinancials("acc-1", seed);
    const eligible = getEligibleDebtsForDate(finBefore, "2026-12-10");
    const manual = buildManualAllocationPreview(
      eligible,
      new Set(["bB"]),
      { bB: "300" },
      30000,
    );
    assert.equal(manual.error, undefined);
    assert.equal(manual.allocatedPaise, 30000);

    const repo = createCustomerLedgerRepository({
      storage: memoryStorage(),
      seedDataset: seed,
    });
    repo.recordPayment(
      {
        accountId: "acc-1",
        amountPaise: 30000,
        method: "UPI",
        paymentDate: "2026-12-10",
        allocations: manual.allocations,
        operationId: "op-tc4",
      },
      TODAY,
    );
    const finAfter = computeCustomerDetailsFinancials(
      "acc-1",
      repo.getDataset(),
    );
    assert.equal(finAfter.outstandingPaise, 170000);
    assert.equal(finAfter.remainingOpeningDuePaise, 100000);
    assert.equal(
      finAfter.bills.find((b) => b.id === "bA")!.remainingBalancePaise,
      70000,
    );
    assert.equal(
      finAfter.bills.find((b) => b.id === "bB")!.remainingBalancePaise,
      0,
    );
  });

  it("TC5: Multiple bill allocation counts as ONE receipt and splits cleanly", () => {
    const seed: LedgerDataset = {
      openingBalances: [],
      bills: [
        makeBill("bA", "INV-A", "acc-1", "2026-11-01T10:00:00Z", 250000),
        makeBill("bB", "INV-B", "acc-1", "2026-11-05T10:00:00Z", 350000),
        makeBill("bC", "INV-C", "acc-1", "2026-11-10T10:00:00Z", 400000),
      ],
      receipts: [],
      otherCredits: [],
    };
    const finBefore = computeCustomerDetailsFinancials("acc-1", seed);
    const eligible = getEligibleDebtsForDate(finBefore, "2026-12-10");
    const preview = buildAutoAllocationPreview(eligible, 500000);

    const repo = createCustomerLedgerRepository({
      storage: memoryStorage(),
      seedDataset: seed,
    });
    repo.recordPayment(
      {
        accountId: "acc-1",
        amountPaise: 500000,
        method: "Cash",
        paymentDate: "2026-12-10",
        allocations: preview.allocations,
        operationId: "op-tc5",
      },
      TODAY,
    );
    const finAfter = computeCustomerDetailsFinancials(
      "acc-1",
      repo.getDataset(),
    );
    assert.equal(finAfter.receipts.length, 1);
    assert.equal(finAfter.totalReceivedPaise, 500000);
    assert.equal(finAfter.outstandingPaise, 500000);
    assert.equal(
      finAfter.bills.find((b) => b.id === "bA")!.remainingBalancePaise,
      0,
    );
    assert.equal(
      finAfter.bills.find((b) => b.id === "bB")!.remainingBalancePaise,
      100000,
    );
    assert.equal(
      finAfter.bills.find((b) => b.id === "bC")!.remainingBalancePaise,
      400000,
    );
  });

  it("TC6: Rejects excess payment without modifying balances", () => {
    const seed: LedgerDataset = {
      openingBalances: [],
      bills: [makeBill("b1", "INV-1", "acc-1", "2026-12-01T10:00:00Z", 100000)],
      receipts: [],
      otherCredits: [],
    };
    const repo = createCustomerLedgerRepository({
      storage: memoryStorage(),
      seedDataset: seed,
    });
    assert.throws(
      () =>
        repo.recordPayment(
          {
            accountId: "acc-1",
            amountPaise: 150000,
            method: "Cash",
            paymentDate: "2026-12-10",
            allocations: [
              {
                targetType: "bill",
                targetId: "b1",
                targetReference: "INV-1",
                amountPaise: 150000,
              },
            ],
            operationId: "op-tc6",
          },
          TODAY,
        ),
      /exceed/i,
    );
    const fin = computeCustomerDetailsFinancials("acc-1", repo.getDataset());
    assert.equal(fin.outstandingPaise, 100000);
    assert.equal(fin.receipts.length, 0);
  });

  it("TC7: Duplicate submission with same operationId posts exactly once", () => {
    const seed: LedgerDataset = {
      openingBalances: [],
      bills: [makeBill("b1", "INV-1", "acc-1", "2026-12-01T10:00:00Z", 500000)],
      receipts: [],
      otherCredits: [],
    };
    const repo = createCustomerLedgerRepository({
      storage: memoryStorage(),
      seedDataset: seed,
    });
    const input = {
      accountId: "acc-1",
      amountPaise: 200000,
      method: "Cash" as const,
      paymentDate: "2026-12-10",
      allocations: [
        {
          targetType: "bill" as const,
          targetId: "b1",
          targetReference: "INV-1",
          amountPaise: 200000,
        },
      ],
      operationId: "op-tc7-idempotent",
    };
    const first = repo.recordPayment(input, TODAY);
    const second = repo.recordPayment(input, TODAY);

    assert.equal(first.duplicateIgnored, false);
    assert.equal(second.duplicateIgnored, true);
    assert.equal(second.receipt.id, first.receipt.id);

    const fin = computeCustomerDetailsFinancials("acc-1", repo.getDataset());
    assert.equal(fin.receipts.length, 1);
    assert.equal(fin.outstandingPaise, 300000);
    const paymentLedgerRows = fin.ledgerEntries.filter(
      (e) => e.sourceKind === "receipt",
    );
    assert.equal(paymentLedgerRows.length, 1);
  });

  it("TC8: Decimal currency arithmetic stays exact in integer paise", () => {
    const parsed = parsePaymentAmountToPaise("500.25");
    assert.equal(parsed.valid, true);
    assert.equal(parsed.paise, 50025);
    assert.equal(parsePaymentAmountToPaise("10.123").valid, false);
    assert.equal(parsePaymentAmountToPaise("-5").valid, false);
    assert.equal(parsePaymentAmountToPaise("0").valid, false);

    const seed: LedgerDataset = {
      openingBalances: [],
      bills: [makeBill("b1", "INV-1", "acc-1", "2026-12-01T10:00:00Z", 125075)],
      receipts: [],
      otherCredits: [],
    };
    const repo = createCustomerLedgerRepository({
      storage: memoryStorage(),
      seedDataset: seed,
    });
    repo.recordPayment(
      {
        accountId: "acc-1",
        amountPaise: parsed.paise,
        method: "UPI",
        paymentDate: "2026-12-10",
        allocations: [
          {
            targetType: "bill",
            targetId: "b1",
            targetReference: "INV-1",
            amountPaise: parsed.paise,
          },
        ],
        operationId: "op-tc8",
      },
      TODAY,
    );
    const fin = computeCustomerDetailsFinancials("acc-1", repo.getDataset());
    assert.equal(fin.outstandingPaise, 75050);
  });

  it("TC9: Archived customer with outstanding dues accepts payment and stays archived", () => {
    const archivedCustomer = SAMPLE_CUSTOMERS.find(
      (c) => c.reference === "CUS-0011",
    )!;
    assert.equal(archivedCustomer.status, "archived");

    const repo = createCustomerLedgerRepository({ storage: memoryStorage() });
    const before = computeCustomerDetailsFinancials(
      archivedCustomer.accountId,
      repo.getDataset(),
    );
    assert.equal(before.outstandingPaise, 320000);

    const eligible = getEligibleDebtsForDate(before, "2026-12-20");
    const auto = buildAutoAllocationPreview(eligible, 100000);
    repo.recordPayment(
      {
        accountId: archivedCustomer.accountId,
        amountPaise: 100000,
        method: "Cash",
        paymentDate: "2026-12-20",
        allocations: auto.allocations,
        operationId: "op-tc9",
      },
      TODAY,
    );
    const after = computeCustomerDetailsFinancials(
      archivedCustomer.accountId,
      repo.getDataset(),
    );
    assert.equal(after.outstandingPaise, 220000);
    assert.equal(archivedCustomer.status, "archived");
  });

  it("TC10: Simulated failure rolls back atomically with zero partial state", () => {
    const seed: LedgerDataset = {
      openingBalances: [],
      bills: [makeBill("b1", "INV-1", "acc-1", "2026-12-01T10:00:00Z", 400000)],
      receipts: [],
      otherCredits: [],
    };
    const repo = createCustomerLedgerRepository({
      storage: memoryStorage(),
      seedDataset: seed,
    });
    assert.throws(
      () =>
        repo.recordPayment(
          {
            accountId: "acc-1",
            amountPaise: 150000,
            method: "Cash",
            paymentDate: "2026-12-10",
            allocations: [
              {
                targetType: "bill",
                targetId: "b1",
                targetReference: "INV-1",
                amountPaise: 150000,
              },
            ],
            operationId: "op-tc10",
            simulateFailure: true,
          },
          TODAY,
        ),
      /Simulated storage error/i,
    );
    const fin = computeCustomerDetailsFinancials("acc-1", repo.getDataset());
    assert.equal(fin.outstandingPaise, 400000);
    assert.equal(fin.receipts.length, 0);
  });

  it("TC11: Reload persistence keeps receipt, balance, and next reference collision-safe", () => {
    const storage = memoryStorage();
    const firstRepo = createCustomerLedgerRepository({ storage });
    const nextExpectedRef = getNextReceiptReference(
      SAMPLE_LEDGER_DATASET.receipts,
    );

    const before = computeCustomerDetailsFinancials(
      "cust-demo-0001",
      firstRepo.getDataset(),
    );
    const eligible = getEligibleDebtsForDate(before, "2026-12-20");
    const auto = buildAutoAllocationPreview(eligible, 200000);
    const res = firstRepo.recordPayment(
      {
        accountId: "cust-demo-0001",
        amountPaise: 200000,
        method: "UPI",
        transactionReference: "UTR-PERSIST-1",
        paymentDate: "2026-12-20",
        allocations: auto.allocations,
        operationId: "op-tc11",
      },
      TODAY,
    );
    assert.equal(res.receipt.reference, nextExpectedRef);

    // Simulate page refresh with a brand-new repository instance on the same storage
    const reloadedRepo = createCustomerLedgerRepository({ storage });
    const after = computeCustomerDetailsFinancials(
      "cust-demo-0001",
      reloadedRepo.getDataset(),
    );
    assert.equal(after.outstandingPaise, before.outstandingPaise - 200000);
    assert.equal(
      after.receipts.filter((r) => r.operationId === "op-tc11").length,
      1,
    );
    assert.notEqual(
      getNextReceiptReference(reloadedRepo.getDataset().receipts),
      nextExpectedRef,
    );
  });

  it("rejects stale balance, post-dated allocations, future dates, and detects duplicate UPI references", () => {
    const seed: LedgerDataset = {
      openingBalances: [],
      bills: [makeBill("b1", "INV-1", "acc-1", "2026-12-15T10:00:00Z", 200000)],
      receipts: [
        {
          id: "rcp-existing",
          reference: "RCP-0010",
          accountId: "acc-1",
          receivedAt: "2026-12-16T10:00:00Z",
          amountPaise: 50000,
          method: "UPI",
          transactionReference: "UTR-DUP-99",
          allocations: [
            {
              targetType: "bill",
              targetId: "b1",
              targetReference: "INV-1",
              amountPaise: 50000,
            },
          ],
        },
      ],
      otherCredits: [],
    };
    const repo = createCustomerLedgerRepository({
      storage: memoryStorage(),
      seedDataset: seed,
    });

    // Future date rejected
    assert.ok(validatePaymentDate("2026-12-30", TODAY));

    // Duplicate UPI ref detected case-insensitively
    assert.equal(hasDuplicateUpiReference(seed.receipts, " utr-dup-99 "), true);
    assert.equal(hasDuplicateUpiReference(seed.receipts, "UTR-NEW"), false);

    // Stale expectedPreviousBalancePaise rejected
    assert.throws(
      () =>
        repo.recordPayment(
          {
            accountId: "acc-1",
            amountPaise: 50000,
            method: "Cash",
            paymentDate: "2026-12-20",
            expectedPreviousBalancePaise: 200000, // actual is 150000
            allocations: [
              {
                targetType: "bill",
                targetId: "b1",
                targetReference: "INV-1",
                amountPaise: 50000,
              },
            ],
            operationId: "op-stale",
          },
          TODAY,
        ),
      /balance changed/i,
    );

    // Post-dated allocation (payment dated 2026-12-10 before bill dated 2026-12-15) rejected
    assert.throws(
      () =>
        repo.recordPayment(
          {
            accountId: "acc-1",
            amountPaise: 50000,
            method: "Cash",
            paymentDate: "2026-12-10",
            allocations: [
              {
                targetType: "bill",
                targetId: "b1",
                targetReference: "INV-1",
                amountPaise: 50000,
              },
            ],
            operationId: "op-predate",
          },
          TODAY,
        ),
      /cannot be earlier/i,
    );

    // Helper distributes across selected debts cleanly without touching unselected debts
    const fin = computeCustomerDetailsFinancials("acc-1", seed);
    const distributed = distributeAcrossSelectedDebts(
      fin.outstandingItems,
      new Set(["b1"]),
      100000,
    );
    assert.equal(distributed.b1, "1000");
  });
});
