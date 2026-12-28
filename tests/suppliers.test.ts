import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { deriveSupplierFinancialSummaries } from "../src/suppliers/data/sampleSupplierFinancials.ts";
import { SAMPLE_SUPPLIERS } from "../src/suppliers/data/sampleSuppliers.ts";
import {
  MockSupplierRepository,
  SupplierRepositoryError,
} from "../src/suppliers/services/supplierRepository.ts";
import {
  computeSupplierDirectorySummary,
  createDefaultSupplierFilters,
  getAvailableSupplierSortOptions,
  querySuppliers,
  resolveEffectiveSupplierSort,
} from "../src/suppliers/utils/supplierQuery.ts";
import {
  createEmptySupplierFormValues,
  findSupplierDuplicates,
  parseIndianPhone,
  validateSupplierForm,
} from "../src/suppliers/utils/supplierValidation.ts";
import {
  formatSupplierDate,
  getSupplierInitials,
} from "../src/suppliers/utils/supplierFormatting.ts";

describe("Phase 11.1 — Supplier validation & Indian phone normalization", () => {
  it("normalizes Indian mobile numbers with optional +91, 91, or 0 prefix", () => {
    const a = parseIndianPhone("9000010101");
    assert.equal(a.valid, true);
    assert.equal(a.kind, "mobile");
    assert.equal(a.key, "9000010101");
    assert.equal(a.formatted, "+91 90000 10101");

    const b = parseIndianPhone("+91 90000-10101");
    assert.equal(b.valid, true);
    assert.equal(b.key, "9000010101");

    const c = parseIndianPhone("090000 10101");
    assert.equal(c.valid, true);
    assert.equal(c.key, "9000010101");
  });

  it("supports common Indian STD landline formats", () => {
    const kochi = parseIndianPhone("0484-2000106");
    assert.equal(kochi.valid, true);
    assert.equal(kochi.kind, "landline");
    assert.equal(kochi.key, "04842000106");

    const blr = parseIndianPhone("+91 80 20001080");
    assert.equal(blr.valid, true);
    assert.equal(blr.kind, "landline");
    assert.equal(blr.formatted, "080-20001080");
  });

  it("rejects invalid phones, non-Indian country codes, bad emails, and non-6-digit PINs", () => {
    assert.equal(parseIndianPhone("12345").valid, false);
    assert.equal(parseIndianPhone("+1 415 555 1234").valid, false);
    assert.equal(parseIndianPhone("abc9000010101").valid, false);

    const errors = validateSupplierForm({
      ...createEmptySupplierFormValues(),
      businessName: "   ",
      primaryPhone: "5000010101", // starts with 5 (invalid Indian mobile)
      alternativePhone: "123",
      location: "",
      email: "invalid-email",
      pinCode: "6730",
    });
    assert.ok(errors.businessName);
    assert.ok(errors.primaryPhone);
    assert.ok(errors.alternativePhone);
    assert.ok(errors.location);
    assert.ok(errors.email);
    assert.ok(errors.pinCode);
  });

  it("passes with minimum required fields (businessName, primaryPhone, location)", () => {
    const errors = validateSupplierForm({
      ...createEmptySupplierFormValues(),
      businessName: "Waynad Demo Spares",
      primaryPhone: "9000099999",
      location: "Kalpetta",
    });
    assert.deepEqual(errors, {});
  });
});

describe("Phase 11.1 — Duplicate supplier detection", () => {
  it("blocks exact normalized business name + location or phone", () => {
    const dupByLoc = findSupplierDuplicates(
      {
        businessName: "  malabar   electrical spares ",
        primaryPhone: "9000099991",
        location: "KOZHIKODE",
      },
      SAMPLE_SUPPLIERS,
    );
    assert.equal(dupByLoc[0]?.matchType, "exact");

    const dupByPhone = findSupplierDuplicates(
      {
        businessName: "Malabar Electrical Spares",
        primaryPhone: "9000010101",
        location: "Kochi",
      },
      SAMPLE_SUPPLIERS,
    );
    assert.equal(dupByPhone[0]?.matchType, "exact");
  });

  it("flags similar name or shared phone as potential match (never blocks distinct businesses)", () => {
    const sharedPhone = findSupplierDuplicates(
      {
        businessName: "Completely Different Spares",
        primaryPhone: "9000010101",
        location: "Kozhikode",
      },
      SAMPLE_SUPPLIERS,
    );
    assert.equal(sharedPhone.length, 1);
    assert.equal(sharedPhone[0]?.matchType, "potential");

    const similar = findSupplierDuplicates(
      {
        businessName: "Malabar Electrical Spares Branch",
        primaryPhone: "9000098888",
        location: "Thrissur",
      },
      SAMPLE_SUPPLIERS,
    );
    assert.equal(similar[0]?.matchType, "potential");
  });
});

describe("Phase 11.1 — Derived integer-paise balances & repository lifecycle", () => {
  it("derives balances strictly from bills minus payments in integer paise", () => {
    const summaries = deriveSupplierFinancialSummaries(
      SAMPLE_SUPPLIERS.map((s) => s.id),
    );
    assert.equal(summaries["sup-001"]?.outstandingPaise, 1250000); // ₹12,500
    assert.equal(summaries["sup-001"]?.status, "outstanding");
    assert.equal(summaries["sup-001"]?.lastPurchaseDate, "2026-12-20");

    assert.equal(summaries["sup-002"]?.outstandingPaise, 0);
    assert.equal(summaries["sup-002"]?.status, "paid");

    assert.equal(summaries["sup-003"]?.outstandingPaise, 485050); // ₹4,850.50
    assert.equal(summaries["sup-010"]?.status, "no_history");
    assert.equal(summaries["sup-010"]?.lastPurchaseDate, null);

    // Archived supplier keeps its pending due intact
    assert.equal(summaries["sup-014"]?.outstandingPaise, 960000);
    assert.equal(summaries["sup-014"]?.status, "outstanding");
  });

  it("supports create, edit (preserving id/createdAt), idempotent retry, archive, and restore", async () => {
    const repo = new MockSupplierRepository({
      seed: SAMPLE_SUPPLIERS,
      useLocalStorage: false,
    });

    const created = await repo.createSupplier({
      ...createEmptySupplierFormValues(),
      businessName: "Kasaragod Spare House",
      contactPerson: "Demo Contact Z",
      primaryPhone: "9000088888",
      location: "Kasaragod",
      submissionId: "retry-key-1",
    });
    assert.equal(created.primaryPhone, "+91 90000 88888");
    assert.equal(created.accountKind, "supplier");

    // Duplicate retry with same submissionId returns same record without duplicating
    const retried = await repo.createSupplier({
      ...createEmptySupplierFormValues(),
      businessName: "Kasaragod Spare House",
      primaryPhone: "9000088888",
      location: "Kasaragod",
      submissionId: "retry-key-1",
    });
    assert.equal(retried.id, created.id);

    // Exact duplicate with NEW submissionId throws DUPLICATE
    await assert.rejects(
      () =>
        repo.createSupplier({
          ...createEmptySupplierFormValues(),
          businessName: "kasaragod spare house",
          primaryPhone: "9000088888",
          location: "Kasaragod",
          submissionId: "retry-key-2",
        }),
      (err: unknown) =>
        err instanceof SupplierRepositoryError && err.code === "DUPLICATE",
    );

    // Edit preserves stable id & createdAt
    const edited = await repo.updateSupplier({
      ...createEmptySupplierFormValues(),
      id: created.id,
      businessName: "Kasaragod Appliance House",
      primaryPhone: "9000088889",
      location: "Kasaragod",
    });
    assert.equal(edited.id, created.id);
    assert.equal(edited.createdAt, created.createdAt);
    assert.equal(edited.primaryPhone, "+91 90000 88889");

    // Archive and restore preserve identity
    const archived = await repo.archiveSupplier(created.id);
    assert.equal(archived.archived, true);
    assert.ok(archived.archivedAt);

    const restored = await repo.restoreSupplier(created.id);
    assert.equal(restored.archived, false);
    assert.equal(restored.archivedAt, null);
  });
});

describe("Phase 11.1 — Search, filtering, sorting & RBAC protection", () => {
  const financials = deriveSupplierFinancialSummaries(
    SAMPLE_SUPPLIERS.map((s) => s.id),
  );
  const ownerItems = SAMPLE_SUPPLIERS.map((supplier) => ({
    supplier,
    financials: financials[supplier.id],
  }));
  const employeeItems = SAMPLE_SUPPLIERS.map((supplier) => ({ supplier }));

  it("hides financial summary, sort options, and balance filter for employees", () => {
    const ownerSummary = computeSupplierDirectorySummary(ownerItems, "owner");
    assert.equal(ownerSummary.suppliersWithDuesCount, 7);
    assert.ok((ownerSummary.totalOutstandingPaise ?? 0) > 0);

    const empSummary = computeSupplierDirectorySummary(
      employeeItems,
      "employee",
    );
    assert.equal(empSummary.suppliersWithDuesCount, undefined);
    assert.equal(empSummary.totalOutstandingPaise, undefined);

    assert.equal(
      getAvailableSupplierSortOptions("employee").some(
        (o) => o.value === "highest_due" || o.value === "recently_purchased",
      ),
      false,
    );
    assert.equal(
      resolveEffectiveSupplierSort("highest_due", "employee"),
      "name_asc",
    );
  });

  it("searches by name, contact person, normalized phone, and location, and filters archived", () => {
    const byPhone = querySuppliers(ownerItems, {
      query: "0484200",
      filters: createDefaultSupplierFilters(),
      sortBy: "name_asc",
      role: "owner",
    });
    assert.equal(byPhone[0]?.supplier.id, "sup-006");

    const byArchived = querySuppliers(ownerItems, {
      query: "Old Town",
      filters: { ...createDefaultSupplierFilters(), status: "archived" },
      sortBy: "name_asc",
      role: "owner",
    });
    assert.equal(byArchived.length, 1);
    assert.equal(byArchived[0]?.supplier.id, "sup-014");

    const highestDue = querySuppliers(ownerItems, {
      query: "",
      filters: {
        ...createDefaultSupplierFilters(),
        balanceStatus: "outstanding",
      },
      sortBy: "highest_due",
      role: "owner",
    });
    assert.equal(highestDue[0]?.supplier.id, "sup-004"); // ₹1,42,000 largest due
  });

  it("formats initials and display dates cleanly", () => {
    assert.equal(getSupplierInitials("Malabar Electrical Spares"), "ME");
    assert.equal(getSupplierInitials("Apex"), "AP");
    assert.equal(formatSupplierDate("2026-12-15"), "15 Dec 2026");
    assert.equal(formatSupplierDate(null), "—");
  });
});
