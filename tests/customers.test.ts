import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SAMPLE_CUSTOMERS } from "../src/customers/data/sampleCustomers.ts";
import { SAMPLE_CUSTOMER_TRANSACTIONS } from "../src/customers/data/sampleFinancialFixtures.ts";
import {
  createCustomerRepository,
  CUSTOMERS_PREVIEW_STORAGE_KEY,
} from "../src/customers/repository/customerRepository.ts";
import { detectDuplicateCustomers } from "../src/customers/services/customerDuplicateService.ts";
import {
  DEFAULT_CUSTOMER_FILTER_STATE,
  filterAndSortCustomers,
  getAvailableSortOptions,
} from "../src/customers/services/customerFilterSortService.ts";
import {
  buildCustomerViewItems,
  computeCustomerFinancialSummaries,
  computeCustomerSummaryMetrics,
} from "../src/customers/services/customerFinancialService.ts";
import { getNextCustomerReference } from "../src/customers/services/customerIdService.ts";
import {
  getHighlightSegments,
  matchesCustomerQuery,
} from "../src/customers/services/customerSearchService.ts";
import {
  createEmptyCustomerFormValues,
  customerRecordToFormValues,
  validateCustomerForm,
} from "../src/customers/services/customerValidationService.ts";
import {
  formatCustomerRupees,
  getCustomerInitials,
} from "../src/customers/utils/customerFormatters.ts";
import {
  isValidIndianPhone,
  maskPhoneNumber,
  normalizeIndianPhone,
} from "../src/customers/utils/phoneValidation.ts";

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, val: string) => {
      map.set(key, val);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
    raw: map,
  };
}

describe("Customer Management — Phone, Email & PIN Validation", () => {
  it("normalizes and validates Indian mobile and landline numbers", () => {
    assert.equal(normalizeIndianPhone("+91 98000 00101"), "9800000101");
    assert.equal(normalizeIndianPhone("91-98000-00101"), "9800000101");
    assert.equal(normalizeIndianPhone("09800000101"), "9800000101");

    assert.equal(isValidIndianPhone("+91 98000 00101"), true);
    assert.equal(isValidIndianPhone("0483-2760101"), true);
    assert.equal(isValidIndianPhone("0495 2701234"), true);
    assert.equal(isValidIndianPhone("12345"), false);
    assert.equal(isValidIndianPhone("abc9800000101"), false);
    assert.equal(maskPhoneNumber("+91 98000 00101"), "98XXXXXX01");
  });

  it("enforces wholesale mandatory fields and optional retail contacts", () => {
    const emptyWholesale = createEmptyCustomerFormValues("wholesale");
    const wErr = validateCustomerForm(emptyWholesale);
    assert.ok(wErr.shopName);
    assert.ok(wErr.primaryPhone);
    assert.ok(wErr.location);

    // Valid wholesale with trimmed whitespace
    const validWholesale = {
      ...emptyWholesale,
      shopName: "  Kerala Parts Demo  ",
      primaryPhone: "+91 98000 00999",
      location: "  Kozhikode  ",
      pinCode: "673001",
      email: "demo@example.invalid",
    };
    assert.deepEqual(validateCustomerForm(validWholesale), {});

    // Invalid PIN & email caught
    const badExtra = { ...validWholesale, pinCode: "6730", email: "bad-email" };
    const extraErr = validateCustomerForm(badExtra);
    assert.ok(extraErr.pinCode);
    assert.ok(extraErr.email);

    // Retail requires ONLY customerName
    const minimalRetail = {
      ...createEmptyCustomerFormValues("retail"),
      customerName: "Ananya Demo",
    };
    assert.deepEqual(validateCustomerForm(minimalRetail), {});
    assert.ok(
      validateCustomerForm(createEmptyCustomerFormValues("retail"))
        .customerName,
    );
  });
});

describe("Customer Management — Stable IDs, References & Repository", () => {
  it("generates unique collision-safe references without reusing archived IDs or array length", () => {
    assert.equal(getNextCustomerReference(SAMPLE_CUSTOMERS), "CUS-0021");
    const withGap = [
      { reference: "CUS-0001" },
      { reference: "CUS-0045" }, // archived or active
      { reference: "CUS-0002" },
    ];
    assert.equal(getNextCustomerReference(withGap), "CUS-0046");
    assert.equal(getNextCustomerReference([]), "CUS-0001");
  });

  it("persists contacts only, keeps financial fixtures separate, preserves immutable IDs on edit, and locks type with history", () => {
    const storage = createMemoryStorage();
    const repo = createCustomerRepository({ storage });

    const created = repo.createCustomer({
      ...createEmptyCustomerFormValues("wholesale"),
      shopName: "  New Malappuram Spares  ",
      primaryPhone: "+91 98000 00777",
      location: "Malappuram",
    });

    assert.equal(created.reference, "CUS-0021");
    assert.equal(created.shopName, "New Malappuram Spares");
    assert.equal(created.primaryPhoneNormalized, "9800000777");

    // Verify storage namespace contains NO financial fields
    const savedJson = storage.raw.get(CUSTOMERS_PREVIEW_STORAGE_KEY) ?? "";
    assert.equal(savedJson.includes("outstandingPaise"), false);
    assert.equal(savedJson.includes("totalBilledPaise"), false);
    assert.equal(savedJson.includes("INV-1042"), false);

    // Reload repository from storage to verify persistence
    const reloadedRepo = createCustomerRepository({ storage });
    assert.equal(reloadedRepo.listCustomers().length, 21);

    // Edit preserves immutable IDs and creation timestamp
    const updated = reloadedRepo.updateCustomer(created.accountId, {
      ...customerRecordToFormValues(created),
      location: "Tirur",
    });
    assert.equal(updated.partyId, created.partyId);
    assert.equal(updated.accountId, created.accountId);
    assert.equal(updated.reference, created.reference);
    assert.equal(updated.createdAt, created.createdAt);
    assert.equal(updated.location, "Tirur");

    // Type change blocked on existing customer with historical transactions (CUS-0001)
    const c1 = reloadedRepo
      .listCustomers()
      .find((c) => c.reference === "CUS-0001")!;
    assert.throws(
      () =>
        reloadedRepo.updateCustomer(c1.accountId, {
          ...customerRecordToFormValues(c1),
          customerType: "retail",
        }),
      /historical transactions/i,
    );

    // Archive and restore preserve all fields without deletion
    const archived = reloadedRepo.archiveCustomer(c1.accountId);
    assert.equal(archived.status, "archived");
    assert.ok(archived.archivedAt);
    const restored = reloadedRepo.restoreCustomer(c1.accountId);
    assert.equal(restored.status, "active");
    assert.equal(restored.archivedAt, null);
  });
});

describe("Customer Management — Duplicate Detection & Shared Phone Numbers", () => {
  it("blocks exact duplicates (including archived) while allowing shared phone numbers with warning", () => {
    // Exact duplicate of active wholesale customer (CUS-0001)
    const exactActive = detectDuplicateCustomers(
      {
        ...createEmptyCustomerFormValues("wholesale"),
        shopName: "malabar home appliance service",
        primaryPhone: "9800000101",
        location: "manjeri",
      },
      SAMPLE_CUSTOMERS,
    );
    assert.equal(exactActive[0]?.severity, "exact");
    assert.equal(exactActive[0]?.customer.reference, "CUS-0001");

    // Exact duplicate of ARCHIVED customer (CUS-0011)
    const exactArchived = detectDuplicateCustomers(
      {
        ...createEmptyCustomerFormValues("wholesale"),
        shopName: "Old Town Burner Mart",
        primaryPhone: "9800000111",
        location: "Kozhikode",
      },
      SAMPLE_CUSTOMERS,
    );
    assert.equal(exactArchived[0]?.severity, "exact");
    assert.equal(exactArchived[0]?.customer.reference, "CUS-0011");
    assert.ok(exactArchived[0]?.reasons.includes("Archived"));

    // Shared phone with DIFFERENT family member name -> similar warning ONLY (not blocked!)
    const sharedFamily = detectDuplicateCustomers(
      {
        ...createEmptyCustomerFormValues("retail"),
        customerName: "Suresh Nair (Demo)",
        primaryPhone: "9000000114",
        location: "Kottakkal",
      },
      SAMPLE_CUSTOMERS,
    );
    assert.ok(sharedFamily.length > 0);
    assert.equal(
      sharedFamily.some((m) => m.severity === "exact"),
      false,
    );
    assert.ok(
      sharedFamily.some((m) => m.reasons.includes("Shared contact number")),
    );
  });
});

describe("Customer Management — Search, Filters, Sorting & Financial Privacy", () => {
  it("supports multi-word, location, normalized phone, +91, and last-4-digit search with safe highlights", () => {
    const ownerItems = buildCustomerViewItems(
      SAMPLE_CUSTOMERS,
      SAMPLE_CUSTOMER_TRANSACTIONS,
      "owner",
    );

    const malabar = ownerItems.find(
      (i) => i.customer.reference === "CUS-0001",
    )!;
    assert.equal(matchesCustomerQuery(malabar, "Malabar Manjeri"), true);
    assert.equal(matchesCustomerQuery(malabar, "+919800000101"), true);
    assert.equal(matchesCustomerQuery(malabar, "98000-00101"), true);
    assert.equal(matchesCustomerQuery(malabar, "0101"), true);
    assert.equal(matchesCustomerQuery(malabar, "CUS-0001"), true);
    assert.equal(matchesCustomerQuery(malabar, "Kozhikode"), false);

    const segs = getHighlightSegments("Malabar Home Appliance", "malabar");
    assert.deepEqual(segs[0], { text: "Malabar", highlighted: true });
    assert.equal(getCustomerInitials("Malabar Home Appliance Service"), "MH");
    assert.equal(formatCustomerRupees(1250000), "₹12,500");
    assert.equal(formatCustomerRupees(2475050), "₹24,750.50");
  });

  it("derives balances accurately in integer paise and preserves dues on archived accounts", () => {
    const summaries = computeCustomerFinancialSummaries(
      SAMPLE_CUSTOMER_TRANSACTIONS,
    );
    // CUS-0001: Opening 5000 + Credit 12500 - Receipt 5000 = ₹12,500 (1,250,000 paise)
    assert.equal(summaries.get("cust-demo-0001")?.outstandingPaise, 1250000);
    assert.equal(summaries.get("cust-demo-0001")?.balanceStatus, "outstanding");
    // CUS-0002: Fully settled
    assert.equal(summaries.get("cust-demo-0002")?.outstandingPaise, 0);
    assert.equal(summaries.get("cust-demo-0002")?.balanceStatus, "settled");
    // CUS-0005: 6800 - 4000 - 1000 return credit = ₹1,800
    assert.equal(summaries.get("cust-demo-0005")?.outstandingPaise, 180000);
    // CUS-0011 (Archived): retains ₹3,200 due!
    assert.equal(summaries.get("cust-demo-0011")?.outstandingPaise, 320000);
    assert.equal(summaries.get("cust-demo-0011")?.balanceStatus, "outstanding");
  });

  it("strictly strips financial data, balance filters, and financial sorts for employee role", () => {
    const employeeItems = buildCustomerViewItems(
      SAMPLE_CUSTOMERS,
      SAMPLE_CUSTOMER_TRANSACTIONS,
      "admin",
    );
    for (const item of employeeItems) {
      assert.equal(item.financial, null);
    }

    const employeeSummary = computeCustomerSummaryMetrics(
      employeeItems,
      "admin",
    );
    assert.equal(employeeSummary.customersWithOutstanding, null);
    assert.equal(employeeSummary.totalOutstandingPaise, null);

    const employeeSorts = getAvailableSortOptions("admin");
    assert.equal(
      employeeSorts.some((o) => o.value === "highest_outstanding"),
      false,
    );
    assert.equal(
      employeeSorts.some((o) => o.value === "lowest_outstanding"),
      false,
    );
    assert.equal(
      employeeSorts.some((o) => o.value === "recently_purchased"),
      false,
    );

    // Passing a financial filter as employee gracefully falls back to all active
    const filtered = filterAndSortCustomers(
      employeeItems,
      {
        ...DEFAULT_CUSTOMER_FILTER_STATE,
        balance: "outstanding",
        sort: "highest_outstanding",
      },
      "admin",
    );
    assert.equal(filtered.length, 17); // all 17 active sample customers
  });
});
