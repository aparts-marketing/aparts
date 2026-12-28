import { getDefaultPurchaseLedgerStore } from "../../purchases/services/purchaseLedgerStore.ts";
import { SAMPLE_SUPPLIERS } from "../data/sampleSuppliers.ts";
import { computeSupplierFinancialSummaryFromTransactions } from "../utils/supplierLedger.ts";
import type {
  CreateSupplierInput,
  SupplierFinancialSummary,
  SupplierRecord,
  SupplierRepository,
  SupplierTransactionsBundle,
  UpdateSupplierInput,
} from "../types/supplier.ts";
import {
  findSupplierDuplicates,
  parseIndianPhone,
  validateSupplierForm,
} from "../utils/supplierValidation.ts";

/**
 * Dedicated namespaced localStorage key storing ONLY non-sensitive fictional
 * supplier contact records. Financial fixtures stay strictly separate in
 * `sampleSupplierFinancials.ts`.
 */
export const SUPPLIERS_PREVIEW_STORAGE_KEY = "aparts.preview.suppliers.v1";

export class SupplierRepositoryError extends Error {
  code: "VALIDATION" | "DUPLICATE" | "NOT_FOUND" | "STORAGE";

  constructor(
    code: SupplierRepositoryError["code"],
    message: string,
    cause?: unknown,
  ) {
    super(message, cause ? { cause } : undefined);
    this.name = "SupplierRepositoryError";
    this.code = code;
  }
}

function createId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function cloneSupplier(record: SupplierRecord): SupplierRecord {
  return {
    ...record,
    linkedPartyRoles: record.linkedPartyRoles
      ? [...record.linkedPartyRoles]
      : undefined,
  };
}

/**
 * Isolated Mock Repository adhering to `SupplierRepository`.
 *
 * Designed for direct swap with the shared Dexie/API repository during
 * main-app integration without changing UI components or hooks.
 */
export class MockSupplierRepository implements SupplierRepository {
  private memoryStore: SupplierRecord[] | null = null;
  private submissionCache = new Map<string, string>();
  private readonly useLocalStorage: boolean;

  constructor(
    options: {
      seed?: readonly SupplierRecord[];
      useLocalStorage?: boolean;
    } = {},
  ) {
    this.useLocalStorage =
      options.useLocalStorage ?? typeof window !== "undefined";
    if (options.seed) {
      this.memoryStore = options.seed.map(cloneSupplier);
    }
  }

  private readAll(): SupplierRecord[] {
    if (this.memoryStore) {
      return this.memoryStore.map(cloneSupplier);
    }

    if (this.useLocalStorage && typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(SUPPLIERS_PREVIEW_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as unknown;
          if (Array.isArray(parsed)) {
            this.memoryStore = parsed.map((item) =>
              cloneSupplier(item as SupplierRecord),
            );
            return this.memoryStore.map(cloneSupplier);
          }
        }
      } catch {
        // Fall through to clean seed data if storage is unavailable or corrupted.
      }
    }

    this.memoryStore = SAMPLE_SUPPLIERS.map(cloneSupplier);
    this.persist();
    return this.memoryStore.map(cloneSupplier);
  }

  private persist(): void {
    if (
      !this.useLocalStorage ||
      !this.memoryStore ||
      typeof window === "undefined"
    ) {
      return;
    }
    try {
      // Strictly strip any accidental financial keys before persisting contacts.
      const contactOnly = this.memoryStore.map((s) => ({
        id: s.id,
        partyId: s.partyId,
        accountKind: s.accountKind,
        ...(s.linkedPartyRoles ? { linkedPartyRoles: s.linkedPartyRoles } : {}),
        businessName: s.businessName,
        ...(s.contactPerson ? { contactPerson: s.contactPerson } : {}),
        primaryPhone: s.primaryPhone,
        primaryPhoneKey: s.primaryPhoneKey,
        ...(s.alternativePhone ? { alternativePhone: s.alternativePhone } : {}),
        location: s.location,
        ...(s.district ? { district: s.district } : {}),
        ...(s.state ? { state: s.state } : {}),
        ...(s.pinCode ? { pinCode: s.pinCode } : {}),
        ...(s.address ? { address: s.address } : {}),
        ...(s.email ? { email: s.email } : {}),
        ...(s.notes ? { notes: s.notes } : {}),
        archived: s.archived,
        archivedAt: s.archivedAt ?? null,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
      }));
      window.localStorage.setItem(
        SUPPLIERS_PREVIEW_STORAGE_KEY,
        JSON.stringify(contactOnly),
      );
    } catch (err) {
      throw new SupplierRepositoryError(
        "STORAGE",
        "Unable to save supplier data on this device.",
        err,
      );
    }
  }

  async listSuppliers(): Promise<SupplierRecord[]> {
    return this.readAll();
  }

  async getFinancialSummaries(
    supplierIds: readonly string[],
  ): Promise<Record<string, SupplierFinancialSummary>> {
    const { bills, payments } =
      getDefaultPurchaseLedgerStore().getSupplierBillsAndPayments();
    const out: Record<string, SupplierFinancialSummary> = {};
    for (const id of supplierIds) {
      out[id] = computeSupplierFinancialSummaryFromTransactions(
        id,
        bills,
        payments,
      );
    }
    return out;
  }

  async getSupplierTransactions(
    supplierId: string,
  ): Promise<SupplierTransactionsBundle> {
    const { bills, payments } =
      getDefaultPurchaseLedgerStore().getSupplierBillsAndPayments();
    return {
      bills: bills.filter((b) => b.supplierId === supplierId),
      payments: payments.filter((p) => p.supplierId === supplierId),
    };
  }

  async createSupplier(input: CreateSupplierInput): Promise<SupplierRecord> {
    const all = this.readAll();

    // Idempotent duplicate submission guard
    if (input.submissionId) {
      const priorId = this.submissionCache.get(input.submissionId);
      if (priorId) {
        const existing = all.find((s) => s.id === priorId);
        if (existing) return existing;
      }
    }

    const errors = validateSupplierForm(input);
    const firstError = Object.values(errors)[0];
    if (firstError) {
      throw new SupplierRepositoryError("VALIDATION", firstError);
    }

    const exactDup = findSupplierDuplicates(input, all).find(
      (m) => m.matchType === "exact",
    );
    if (exactDup) {
      throw new SupplierRepositoryError(
        "DUPLICATE",
        exactDup.supplier.archived
          ? "An archived supplier with these details already exists."
          : "A supplier with these exact details already exists.",
      );
    }

    const primaryPhone = parseIndianPhone(input.primaryPhone, {
      required: true,
    });
    const altPhone = parseIndianPhone(input.alternativePhone, {
      required: false,
    });
    const nowIso = new Date().toISOString();

    const record: SupplierRecord = {
      id: createId("sup"),
      partyId: createId("party"),
      accountKind: "supplier",
      linkedPartyRoles: ["supplier"],
      businessName: input.businessName.trim(),
      ...(input.contactPerson.trim()
        ? { contactPerson: input.contactPerson.trim() }
        : {}),
      primaryPhone: primaryPhone.formatted,
      primaryPhoneKey: primaryPhone.key,
      ...(altPhone.formatted ? { alternativePhone: altPhone.formatted } : {}),
      location: input.location.trim(),
      ...(input.district.trim() ? { district: input.district.trim() } : {}),
      state: input.state.trim() || "Kerala",
      ...(input.pinCode.trim() ? { pinCode: input.pinCode.trim() } : {}),
      ...(input.address.trim() ? { address: input.address.trim() } : {}),
      ...(input.email.trim() ? { email: input.email.trim() } : {}),
      ...(input.notes.trim() ? { notes: input.notes.trim() } : {}),
      archived: false,
      archivedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.memoryStore = [record, ...all];
    this.persist();
    if (input.submissionId) {
      this.submissionCache.set(input.submissionId, record.id);
    }
    return cloneSupplier(record);
  }

  async updateSupplier(input: UpdateSupplierInput): Promise<SupplierRecord> {
    const all = this.readAll();
    const index = all.findIndex((s) => s.id === input.id);
    if (index === -1) {
      throw new SupplierRepositoryError("NOT_FOUND", "Supplier not found.");
    }

    const errors = validateSupplierForm(input);
    const firstError = Object.values(errors)[0];
    if (firstError) {
      throw new SupplierRepositoryError("VALIDATION", firstError);
    }

    const exactDup = findSupplierDuplicates(input, all, {
      excludeId: input.id,
    }).find((m) => m.matchType === "exact");
    if (exactDup) {
      throw new SupplierRepositoryError(
        "DUPLICATE",
        exactDup.supplier.archived
          ? "Another archived supplier already uses these details."
          : "Another supplier already uses these exact details.",
      );
    }

    const existing = all[index]!;
    const primaryPhone = parseIndianPhone(input.primaryPhone, {
      required: true,
    });
    const altPhone = parseIndianPhone(input.alternativePhone, {
      required: false,
    });

    // Preserve stable id, partyId, accountKind, linkedPartyRoles, archived, createdAt.
    const updated: SupplierRecord = {
      id: existing.id,
      partyId: existing.partyId,
      accountKind: existing.accountKind,
      linkedPartyRoles: existing.linkedPartyRoles,
      businessName: input.businessName.trim(),
      ...(input.contactPerson.trim()
        ? { contactPerson: input.contactPerson.trim() }
        : {}),
      primaryPhone: primaryPhone.formatted,
      primaryPhoneKey: primaryPhone.key,
      ...(altPhone.formatted ? { alternativePhone: altPhone.formatted } : {}),
      location: input.location.trim(),
      ...(input.district.trim() ? { district: input.district.trim() } : {}),
      state: input.state.trim() || "Kerala",
      ...(input.pinCode.trim() ? { pinCode: input.pinCode.trim() } : {}),
      ...(input.address.trim() ? { address: input.address.trim() } : {}),
      ...(input.email.trim() ? { email: input.email.trim() } : {}),
      ...(input.notes.trim() ? { notes: input.notes.trim() } : {}),
      archived: existing.archived,
      archivedAt: existing.archivedAt ?? null,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };

    all[index] = updated;
    this.memoryStore = all;
    this.persist();
    return cloneSupplier(updated);
  }

  async archiveSupplier(id: string): Promise<SupplierRecord> {
    const all = this.readAll();
    const index = all.findIndex((s) => s.id === id);
    if (index === -1) {
      throw new SupplierRepositoryError("NOT_FOUND", "Supplier not found.");
    }
    const nowIso = new Date().toISOString();
    const updated: SupplierRecord = {
      ...all[index]!,
      archived: true,
      archivedAt: nowIso,
      updatedAt: nowIso,
    };
    all[index] = updated;
    this.memoryStore = all;
    this.persist();
    return cloneSupplier(updated);
  }

  async restoreSupplier(id: string): Promise<SupplierRecord> {
    const all = this.readAll();
    const index = all.findIndex((s) => s.id === id);
    if (index === -1) {
      throw new SupplierRepositoryError("NOT_FOUND", "Supplier not found.");
    }
    const updated: SupplierRecord = {
      ...all[index]!,
      archived: false,
      archivedAt: null,
      updatedAt: new Date().toISOString(),
    };
    all[index] = updated;
    this.memoryStore = all;
    this.persist();
    return cloneSupplier(updated);
  }

  /** Helper used strictly in preview/tests to restore default fictional fixtures. */
  resetPreviewData(): void {
    this.memoryStore = SAMPLE_SUPPLIERS.map(cloneSupplier);
    this.submissionCache.clear();
    this.persist();
  }
}

let defaultRepoInstance: MockSupplierRepository | null = null;

export function getDefaultSupplierRepository(): MockSupplierRepository {
  if (!defaultRepoInstance) {
    defaultRepoInstance = new MockSupplierRepository();
  }
  return defaultRepoInstance;
}
