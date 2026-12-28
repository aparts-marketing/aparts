import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SAMPLE_CUSTOMERS } from "../src/customers/data/sampleCustomers.ts";
import { SAMPLE_LEDGER_DATASET } from "../src/customers/data/sampleLedgerData.ts";
import { createCustomerLedgerRepository } from "../src/customers/repository/customerLedgerRepository.ts";
import { createCustomerRepository } from "../src/customers/repository/customerRepository.ts";
import {
  classifyDebtAgeBucket,
  computeDebtAgingReport,
} from "../src/customers/services/customerAgingService.ts";
import {
  computeCollectionsSummary,
  isEligibleDebtCollectionReceipt,
  resolveCollectionDateRange,
} from "../src/customers/services/customerCollectionsService.ts";
import { buildCustomerViewItems } from "../src/customers/services/customerFinancialService.ts";
import {
  computeCustomerDetailsFinancials,
  ledgerDatasetToTransactionFixtures,
} from "../src/customers/services/customerLedgerEngine.ts";
import {
  buildAutoAllocationPreview,
  buildManualAllocationPreview,
  getEligibleDebtsForDate,
} from "../src/customers/services/customerPaymentService.ts";
import { generateLargeCustomerBenchmarkDataset } from "../src/customers/services/customerPerformanceFixture.ts";
import { reconcileCustomerAccounts } from "../src/customers/services/customerReconciliationService.ts";
import { matchesCustomerQuery } from "../src/customers/services/customerSearchService.ts";
import type {
  CustomerBillRecord,
  CustomerDetailsFinancials,
  CustomerOpeningBalanceRecord,
  CustomerReceiptRecord,
  LedgerDataset,
} from "../src/customers/types/customerLedgerTypes.ts";
import type { CustomerRecord } from "../src/customers/types/customerTypes.ts";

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

function buildFinMap(
  customers: readonly CustomerRecord[],
  dataset: LedgerDataset,
): Map<string, CustomerDetailsFinancials> {
  const map = new Map<string, CustomerDetailsFinancials>();
  for (const c of customers) {
    map.set(
      c.accountId,
      computeCustomerDetailsFinancials(c.accountId, dataset),
    );
  }
  return map;
}

const TODAY = "2026-12-28";

describe("Phase 14.4 — Mandatory End-to-End Scenarios (TC1–TC13)", () => {
  it("TC1: Customer lifecycle (create -> OB ₹5,000 -> bill ₹3,000 -> pay ₹2,000 = ₹6,000 reconciled everywhere)", () => {
    const custStorage = memoryStorage();
    const ledgerStorage = memoryStorage();
    const custRepo = createCustomerRepository({ storage: custStorage });
    const created = custRepo.createCustomer({
      customerType: "wholesale",
      shopName: "Lifecycle Spares",
      customerName: "",
      contactPerson: "Demo",
      primaryPhone: "9800001234",
      alternativePhone: "",
      location: "Manjeri",
      address: "",
      district: "Malappuram",
      state: "Kerala",
      pinCode: "",
      email: "",
      notes: "",
    });
    const seed: LedgerDataset = {
      openingBalances: [],
      bills: [
        makeBill(
          "b-lc-1",
          "INV-LC-1",
          created.accountId,
          "2026-12-10T10:00:00.000Z",
          300000,
        ),
      ],
      receipts: [],
      otherCredits: [],
    };
    const ledgerRepo = createCustomerLedgerRepository({
      storage: ledgerStorage,
      seedDataset: seed,
    });
    ledgerRepo.addOpeningBalance(
      {
        accountId: created.accountId,
        amountPaise: 500000,
        asOfDate: "2026-12-01",
        submissionId: "ob-lc-1",
        acknowledgeOverlap: true,
      },
      TODAY,
    );
    const finBefore = computeCustomerDetailsFinancials(
      created.accountId,
      ledgerRepo.getDataset(),
    );
    const auto = buildAutoAllocationPreview(
      getEligibleDebtsForDate(finBefore, "2026-12-20"),
      200000,
    );
    ledgerRepo.recordPayment(
      {
        accountId: created.accountId,
        amountPaise: 200000,
        method: "Cash",
        paymentDate: "2026-12-20",
        allocations: auto.allocations,
        operationId: "op-lc-1",
      },
      TODAY,
    );

    const ds = ledgerRepo.getDataset();
    const finMap = buildFinMap([created], ds);
    const tx = ledgerDatasetToTransactionFixtures(ds);
    const dirItem = buildCustomerViewItems([created], tx, "owner")[0]!;
    const recon = reconcileCustomerAccounts([created], ds, finMap, TODAY);

    assert.equal(dirItem.financial?.outstandingPaise, 600000);
    assert.equal(finMap.get(created.accountId)!.outstandingPaise, 600000);
    assert.equal(
      finMap.get(created.accountId)!.ledgerEntries.at(-1)!.runningBalancePaise,
      600000,
    );
    assert.equal(recon.ok, true);
    assert.equal(recon.totalCustomerOutstandingPaise, 600000);
  });

  it("TC2: Full settlement reduces outstanding to ₹0, preserves receipt history, and closes ledger at ₹0", () => {
    const seed: LedgerDataset = {
      openingBalances: [],
      bills: [makeBill("b1", "INV-1", "acc-1", "2026-12-01T10:00:00Z", 600000)],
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
        amountPaise: 600000,
        method: "UPI",
        paymentDate: "2026-12-20",
        allocations: [
          {
            targetType: "bill",
            targetId: "b1",
            targetReference: "INV-1",
            amountPaise: 600000,
          },
        ],
        operationId: "op-tc2-full",
      },
      TODAY,
    );
    const fin = computeCustomerDetailsFinancials("acc-1", repo.getDataset());
    assert.equal(fin.outstandingPaise, 0);
    assert.equal(fin.receipts.length, 1);
    assert.equal(fin.ledgerEntries.at(-1)!.runningBalancePaise, 0);
  });

  it("TC3: Per-debt aging splits one customer's debts across 0–7, 31–60, and >90 day buckets", () => {
    const cust: CustomerRecord = {
      ...SAMPLE_CUSTOMERS[0]!,
      accountId: "acc-aging",
      reference: "CUS-AGE",
    };
    const dataset: LedgerDataset = {
      openingBalances: [],
      bills: [
        makeBill("dA", "INV-A", "acc-aging", "2026-12-23T10:00:00Z", 100000), // 5 days
        makeBill("dB", "INV-B", "acc-aging", "2026-11-13T10:00:00Z", 300000), // 45 days
        makeBill("dC", "INV-C", "acc-aging", "2026-09-19T10:00:00Z", 200000), // 100 days
      ],
      receipts: [],
      otherCredits: [],
    };
    const report = computeDebtAgingReport(
      [cust],
      buildFinMap([cust], dataset),
      TODAY,
    );
    const byId = new Map(report.buckets.map((b) => [b.id, b.totalPaise]));
    assert.equal(byId.get("0_7"), 100000);
    assert.equal(byId.get("8_30"), 0);
    assert.equal(byId.get("31_60"), 300000);
    assert.equal(byId.get("61_90"), 0);
    assert.equal(byId.get("over_90"), 200000);
    assert.equal(report.totalPaise, 600000);
  });

  it("TC4: Aging boundary days (0, 7, 8, 30, 31, 60, 61, 90, 91) never overlap or miss", () => {
    assert.equal(classifyDebtAgeBucket(0), "0_7");
    assert.equal(classifyDebtAgeBucket(7), "0_7");
    assert.equal(classifyDebtAgeBucket(8), "8_30");
    assert.equal(classifyDebtAgeBucket(30), "8_30");
    assert.equal(classifyDebtAgeBucket(31), "31_60");
    assert.equal(classifyDebtAgeBucket(60), "31_60");
    assert.equal(classifyDebtAgeBucket(61), "61_90");
    assert.equal(classifyDebtAgeBucket(90), "61_90");
    assert.equal(classifyDebtAgeBucket(91), "over_90");
  });

  it("TC5 & TC6: Oldest-debt-first vs specific bill settlement", () => {
    const seed: LedgerDataset = {
      openingBalances: [
        makeOpening("ob", "OB-1", "acc-1", "2026-11-01", 100000),
      ],
      bills: [
        makeBill("bA", "INV-A", "acc-1", "2026-11-10T10:00:00Z", 70000),
        makeBill("bB", "INV-B", "acc-1", "2026-11-20T10:00:00Z", 30000),
      ],
      receipts: [],
      otherCredits: [],
    };
    const fin = computeCustomerDetailsFinancials("acc-1", seed);
    const eligible = getEligibleDebtsForDate(fin, "2026-12-20");

    // TC5: Oldest first ₹1,200 -> OB ₹0, A ₹500, B ₹300 (total ₹800)
    const auto = buildAutoAllocationPreview(eligible, 120000);
    assert.equal(auto.allocations[0]!.targetId, "ob");
    assert.equal(auto.allocations[0]!.amountPaise, 100000);
    assert.equal(auto.allocations[1]!.targetId, "bA");
    assert.equal(auto.allocations[1]!.amountPaise, 20000);
    assert.equal(fin.outstandingPaise - auto.allocatedPaise, 80000);

    // TC6: Specific Bill B ₹300 -> total remaining ₹1,700, OB & A untouched
    const targeted = buildManualAllocationPreview(
      eligible,
      new Set(["bB"]),
      { bB: "300" },
      30000,
    );
    assert.equal(targeted.error, undefined);
    assert.equal(targeted.allocations.length, 1);
    assert.equal(targeted.allocations[0]!.targetId, "bB");
    assert.equal(fin.outstandingPaise - targeted.allocatedPaise, 170000);
  });

  it("TC7 & TC8: Daily collections exclude immediate sales/drafts/failed/reversed/historical and count multi-bill receipt once", () => {
    const receipts: CustomerReceiptRecord[] = [
      {
        id: "r1",
        reference: "RCP-1",
        accountId: "a1",
        receivedAt: `${TODAY}T10:00:00Z`,
        amountPaise: 500000,
        method: "Cash",
        source: "debt_collection",
        status: "posted",
        allocations: [
          {
            targetType: "bill",
            targetId: "b1",
            targetReference: "INV-1",
            amountPaise: 200000,
          },
          {
            targetType: "bill",
            targetId: "b2",
            targetReference: "INV-2",
            amountPaise: 150000,
          },
          {
            targetType: "bill",
            targetId: "b3",
            targetReference: "INV-3",
            amountPaise: 150000,
          },
        ],
      },
      {
        id: "r2",
        reference: "RCP-2",
        accountId: "a2",
        receivedAt: `${TODAY}T11:00:00Z`,
        amountPaise: 250000,
        method: "Cash",
        source: "debt_collection",
        status: "posted",
        allocations: [
          {
            targetType: "bill",
            targetId: "b4",
            targetReference: "INV-4",
            amountPaise: 250000,
          },
        ],
      },
      {
        id: "r3",
        reference: "RCP-3",
        accountId: "a3",
        receivedAt: `${TODAY}T12:00:00Z`,
        amountPaise: 500000,
        method: "UPI",
        source: "debt_collection",
        status: "posted",
        allocations: [
          {
            targetType: "bill",
            targetId: "b5",
            targetReference: "INV-5",
            amountPaise: 500000,
          },
        ],
      },
      // Excluded records:
      {
        id: "r-imm",
        reference: "RCP-IMM",
        accountId: "a4",
        receivedAt: `${TODAY}T13:00:00Z`,
        amountPaise: 99900,
        method: "Cash",
        source: "immediate_sale",
        status: "posted",
        allocations: [],
      },
      {
        id: "r-draft",
        reference: "RCP-DRF",
        accountId: "a4",
        receivedAt: `${TODAY}T13:00:00Z`,
        amountPaise: 50000,
        method: "Cash",
        status: "draft",
        allocations: [],
      },
      {
        id: "r-rev",
        reference: "RCP-REV",
        accountId: "a4",
        receivedAt: `${TODAY}T13:00:00Z`,
        amountPaise: 50000,
        method: "UPI",
        status: "reversed",
        allocations: [],
      },
      {
        id: "r-hist",
        reference: "RCP-HIST",
        accountId: "a4",
        receivedAt: `${TODAY}T13:00:00Z`,
        amountPaise: 50000,
        method: "Cash",
        isHistoricalReference: true,
        allocations: [],
      },
    ];

    const summary = computeCollectionsSummary(receipts, TODAY, TODAY, TODAY);
    assert.equal(summary.today.cashPaise, 750000);
    assert.equal(summary.today.upiPaise, 500000);
    assert.equal(summary.today.totalPaise, 1250000);
    assert.equal(summary.today.receiptCount, 3);
    assert.equal(summary.today.uniqueCustomerCount, 3);
    assert.equal(isEligibleDebtCollectionReceipt(receipts[3]!), false);
    assert.equal(isEligibleDebtCollectionReceipt(receipts[4]!), false);
    assert.equal(isEligibleDebtCollectionReceipt(receipts[5]!), false);
    assert.equal(isEligibleDebtCollectionReceipt(receipts[6]!), false);

    // Verify Indian FY range (April to March)
    const fy = resolveCollectionDateRange("this_fy", "", "", "2026-12-28");
    assert.deepEqual(fy, { fromDate: "2026-04-01", toDate: "2027-03-31" });
    const fyJan = resolveCollectionDateRange("this_fy", "", "", "2027-01-15");
    assert.deepEqual(fyJan, { fromDate: "2026-04-01", toDate: "2027-03-31" });
  });

  it("TC9, TC10, TC11, TC12, TC13: Archived dues, historical ref exclusion, idempotency, privacy, and reload persistence", () => {
    const cust: CustomerRecord = {
      ...SAMPLE_CUSTOMERS[0]!,
      accountId: "acc-arch",
      reference: "CUS-ARCH",
      status: "archived",
    };
    const seed: LedgerDataset = {
      openingBalances: [
        makeOpening("ob-a", "OB-A", "acc-arch", "2026-11-01", 400000),
      ],
      bills: [
        makeBill(
          "hist-b",
          "HIST-1",
          "acc-arch",
          "2026-10-01T10:00:00Z",
          300000,
          {
            isHistoricalReference: true,
          },
        ),
      ],
      receipts: [],
      otherCredits: [],
    };
    const storage = memoryStorage();
    const repo = createCustomerLedgerRepository({ storage, seedDataset: seed });

    // TC10: Historical ref-only bill does NOT inflate balance
    const before = computeCustomerDetailsFinancials(
      "acc-arch",
      repo.getDataset(),
    );
    assert.equal(before.outstandingPaise, 400000);

    // TC9 + TC11: Receive ₹1,500 twice with same operationId -> single ₹1,500 effect
    const input = {
      accountId: "acc-arch",
      amountPaise: 150000,
      method: "Cash" as const,
      paymentDate: "2026-12-20",
      allocations: [
        {
          targetType: "opening_balance" as const,
          targetId: "ob-a",
          targetReference: "OB-A",
          amountPaise: 150000,
        },
      ],
      operationId: "op-arch-idem",
    };
    repo.recordPayment(input, TODAY);
    repo.recordPayment(input, TODAY);

    // TC13: Reload repository from same storage and reconcile
    const reloaded = createCustomerLedgerRepository({
      storage,
      seedDataset: seed,
    });
    const ds = reloaded.getDataset();
    const finMap = buildFinMap([cust], ds);
    assert.equal(finMap.get("acc-arch")!.outstandingPaise, 250000);
    assert.equal(finMap.get("acc-arch")!.receipts.length, 1);
    const recon = reconcileCustomerAccounts([cust], ds, finMap, TODAY);
    assert.equal(recon.ok, true);

    // TC12: Employee projection carries zero financial data
    const empItems = buildCustomerViewItems(
      [cust],
      ledgerDatasetToTransactionFixtures(ds),
      "admin",
    );
    assert.equal(empItems[0]!.financial, null);
  });

  it("reconciles full sample dataset AND detects intentional receipt mismatch without mutating history", () => {
    const finMap = buildFinMap(SAMPLE_CUSTOMERS, SAMPLE_LEDGER_DATASET);
    const recon = reconcileCustomerAccounts(
      SAMPLE_CUSTOMERS,
      SAMPLE_LEDGER_DATASET,
      finMap,
    );
    assert.equal(
      recon.ok,
      true,
      `Sample reconciliation failed: ${JSON.stringify(recon.issues)}`,
    );

    // Intentional corrupted receipt allocation should trigger warning & block account
    const brokenDs: LedgerDataset = {
      openingBalances: [],
      bills: [
        makeBill("b1", "INV-1", "acc-bad", "2026-12-01T10:00:00Z", 500000),
      ],
      receipts: [
        {
          id: "rcp-bad",
          reference: "RCP-BAD",
          accountId: "acc-bad",
          receivedAt: "2026-12-10T10:00:00Z",
          amountPaise: 200000,
          method: "Cash",
          source: "debt_collection",
          status: "posted",
          allocations: [
            {
              targetType: "bill",
              targetId: "b1",
              targetReference: "INV-1",
              amountPaise: 150000,
            },
          ],
        },
      ],
      otherCredits: [],
    };
    const badCust: CustomerRecord = {
      ...SAMPLE_CUSTOMERS[0]!,
      accountId: "acc-bad",
      reference: "CUS-BAD",
    };
    const badRecon = reconcileCustomerAccounts(
      [badCust],
      brokenDs,
      buildFinMap([badCust], brokenDs),
      TODAY,
    );
    assert.equal(badRecon.ok, false);
    assert.equal(badRecon.inconsistentAccountIds.has("acc-bad"), true);
  });

  it("benchmarks 1,000 customers / 5,000 bills / 3,000 receipts cleanly under performance budget", () => {
    const tGen0 = performance.now();
    const { customers, dataset } = generateLargeCustomerBenchmarkDataset(
      1000,
      5000,
      3000,
    );
    const tGen1 = performance.now();

    const tSearch0 = performance.now();
    const matches = customers.filter((c) =>
      matchesCustomerQuery(
        {
          customer: c,
          displayName: c.shopName || c.customerName,
          financial: null,
        },
        "Manjeri 10",
      ),
    );
    const tSearch1 = performance.now();
    assert.ok(matches.length > 0);

    const tCol0 = performance.now();
    const col = computeCollectionsSummary(dataset.receipts, null, null, TODAY);
    const tCol1 = performance.now();
    assert.equal(col.period.receiptCount, 3000);

    const tSample0 = performance.now();
    const finMap = buildFinMap(customers.slice(0, 100), dataset);
    const aging = computeDebtAgingReport(
      customers.slice(0, 100),
      finMap,
      TODAY,
    );
    const tSample1 = performance.now();
    assert.ok(aging.totalPaise > 0);

    // Log measured timings for transparent documentation (generous CI threshold)
    console.log(
      `[Perf] gen=${(tGen1 - tGen0).toFixed(1)}ms search=${(tSearch1 - tSearch0).toFixed(1)}ms collections(3000)=${(tCol1 - tCol0).toFixed(1)}ms sample100_fin+aging=${(tSample1 - tSample0).toFixed(1)}ms`,
    );
    assert.ok(tSearch1 - tSearch0 < 500);
    assert.ok(tCol1 - tCol0 < 500);
  });
});
