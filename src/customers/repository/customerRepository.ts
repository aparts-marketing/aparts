import { mergeContacts } from "../../integration/accounts.ts";
import { SAMPLE_CUSTOMERS } from "../data/sampleCustomers.ts";
import { SAMPLE_CUSTOMER_TRANSACTIONS } from "../data/sampleFinancialFixtures.ts";
import {
  createStableEntityId,
  getNextCustomerReference,
} from "../services/customerIdService.ts";
import { trimCustomerFormValues } from "../services/customerValidationService.ts";
import type {
  CustomerFormValues,
  CustomerRecord,
  CustomerTransactionFixture,
} from "../types/customerTypes.ts";
import { normalizeIndianPhone } from "../utils/phoneValidation.ts";

/**
 * Isolated Customer Repository (preview namespace: aparts.preview.customers.v1).
 *
 * - Persists ONLY non-sensitive fictional customer contact records in localStorage.
 * - Keeps financial transaction fixtures strictly separate (NEVER stored inside
 *   aparts.preview.customers.v1 so employee-accessible contact data stays clean).
 * - Designed behind a clean interface ready to be swapped for the shared Dexie
 *   database and backend API during main-app integration.
 */

export const CUSTOMERS_PREVIEW_STORAGE_KEY = "aparts.preview.customers.v1";

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export interface CustomerRepository {
  listCustomers(): CustomerRecord[];
  listTransactions(): readonly CustomerTransactionFixture[];
  createCustomer(values: CustomerFormValues): CustomerRecord;
  updateCustomer(accountId: string, values: CustomerFormValues): CustomerRecord;
  archiveCustomer(accountId: string): CustomerRecord;
  restoreCustomer(accountId: string): CustomerRecord;
  resetDemoData(): CustomerRecord[];
}

function sanitizeStoredCustomers(raw: unknown): CustomerRecord[] | null {
  if (!Array.isArray(raw)) return null;
  const cleaned: CustomerRecord[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Partial<CustomerRecord>;
    if (!item.accountId || !item.partyId || !item.reference) continue;
    if (item.customerType !== "wholesale" && item.customerType !== "retail") {
      continue;
    }
    if (item.status !== "active" && item.status !== "archived") continue;
    const primaryPhone = String(item.primaryPhone ?? "");
    const alternativePhone = String(item.alternativePhone ?? "");
    cleaned.push({
      partyId: String(item.partyId),
      accountId: String(item.accountId),
      reference: String(item.reference),
      customerType: item.customerType,
      status: item.status,
      shopName: String(item.shopName ?? ""),
      customerName: String(item.customerName ?? ""),
      contactPerson: String(item.contactPerson ?? ""),
      primaryPhone,
      primaryPhoneNormalized: normalizeIndianPhone(primaryPhone),
      alternativePhone,
      alternativePhoneNormalized: normalizeIndianPhone(alternativePhone),
      location: String(item.location ?? ""),
      address: String(item.address ?? ""),
      district: String(item.district ?? ""),
      state: String(item.state ?? ""),
      pinCode: String(item.pinCode ?? ""),
      email: String(item.email ?? ""),
      notes: String(item.notes ?? ""),
      createdAt: String(item.createdAt ?? new Date().toISOString()),
      updatedAt: String(
        item.updatedAt ?? item.createdAt ?? new Date().toISOString(),
      ),
      archivedAt: item.archivedAt ? String(item.archivedAt) : null,
    });
  }
  return cleaned;
}

export function createCustomerRepository(
  options: {
    storage?: StorageLike | null;
    integrated?: boolean;
    seedCustomers?: readonly CustomerRecord[];
    transactions?: readonly CustomerTransactionFixture[];
  } = {},
): CustomerRepository {
  const storage =
    options.storage === undefined ? getDefaultStorage() : options.storage;
  const seed = options.seedCustomers ?? SAMPLE_CUSTOMERS;
  const transactions = options.transactions ?? SAMPLE_CUSTOMER_TRANSACTIONS;

  let memoryFallback: CustomerRecord[] | null = null;

  function loadAll(): CustomerRecord[] {
    const records = loadStored();
    return options.integrated ? mergeContacts(records) : records;
  }
  function loadStored(): CustomerRecord[] {
    if (storage) {
      try {
        const raw = storage.getItem(CUSTOMERS_PREVIEW_STORAGE_KEY);
        if (raw) {
          const parsed = sanitizeStoredCustomers(JSON.parse(raw));
          if (parsed) {
            return parsed;
          }
        }
      } catch {
        // Fall through to memory/seed safely.
      }
    }
    if (memoryFallback) {
      return memoryFallback.map((c) => ({ ...c }));
    }
    const seeded = seed.map((c) => ({ ...c }));
    persist(seeded);
    return seeded;
  }

  function persist(records: CustomerRecord[]): void {
    // Strip any accidental non-contact fields before saving to contact storage.
    const contactOnly: CustomerRecord[] = records.map((c) => ({
      partyId: c.partyId,
      accountId: c.accountId,
      reference: c.reference,
      customerType: c.customerType,
      status: c.status,
      shopName: c.shopName,
      customerName: c.customerName,
      contactPerson: c.contactPerson,
      primaryPhone: c.primaryPhone,
      primaryPhoneNormalized: c.primaryPhoneNormalized,
      alternativePhone: c.alternativePhone,
      alternativePhoneNormalized: c.alternativePhoneNormalized,
      location: c.location,
      address: c.address,
      district: c.district,
      state: c.state,
      pinCode: c.pinCode,
      email: c.email,
      notes: c.notes,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      archivedAt: c.archivedAt,
    }));

    memoryFallback = contactOnly;
    if (!storage) return;
    try {
      storage.setItem(
        CUSTOMERS_PREVIEW_STORAGE_KEY,
        JSON.stringify(contactOnly),
      );
    } catch {
      // Retain in memory when localStorage is unavailable or quota is exceeded.
    }
  }

  function hasTransactionsForAccount(accountId: string): boolean {
    return transactions.some((tx) => tx.accountId === accountId);
  }

  return {
    listCustomers(): CustomerRecord[] {
      return loadAll();
    },

    listTransactions(): readonly CustomerTransactionFixture[] {
      return transactions;
    },

    createCustomer(rawValues: CustomerFormValues): CustomerRecord {
      const values = trimCustomerFormValues(rawValues);
      const current = loadAll();
      const now = new Date().toISOString();
      const record: CustomerRecord = {
        partyId: createStableEntityId("party"),
        accountId: createStableEntityId("cust"),
        reference: getNextCustomerReference(current),
        customerType: values.customerType,
        status: "active",
        shopName: values.shopName,
        customerName: values.customerName,
        contactPerson: values.contactPerson,
        primaryPhone: values.primaryPhone,
        primaryPhoneNormalized: normalizeIndianPhone(values.primaryPhone),
        alternativePhone: values.alternativePhone,
        alternativePhoneNormalized: normalizeIndianPhone(
          values.alternativePhone,
        ),
        location: values.location,
        address: values.address,
        district: values.district,
        state: values.state,
        pinCode: values.pinCode,
        email: values.email,
        notes: values.notes,
        createdAt: now,
        updatedAt: now,
        archivedAt: null,
      };
      persist([...current, record]);
      return record;
    },

    updateCustomer(
      accountId: string,
      rawValues: CustomerFormValues,
    ): CustomerRecord {
      const values = trimCustomerFormValues(rawValues);
      const current = loadAll();
      const idx = current.findIndex((c) => c.accountId === accountId);
      if (idx === -1) {
        throw new Error("Customer record not found.");
      }
      const existing = current[idx]!;
      const lockType = hasTransactionsForAccount(accountId);
      if (lockType && values.customerType !== existing.customerType) {
        throw new Error(
          "Customer type cannot be changed because historical transactions exist.",
        );
      }

      const updated: CustomerRecord = {
        ...existing,
        // Explicitly protect immutable identifiers and creation timestamp.
        partyId: existing.partyId,
        accountId: existing.accountId,
        reference: existing.reference,
        createdAt: existing.createdAt,
        customerType: lockType ? existing.customerType : values.customerType,
        shopName: values.shopName,
        customerName: values.customerName,
        contactPerson: values.contactPerson,
        primaryPhone: values.primaryPhone,
        primaryPhoneNormalized: normalizeIndianPhone(values.primaryPhone),
        alternativePhone: values.alternativePhone,
        alternativePhoneNormalized: normalizeIndianPhone(
          values.alternativePhone,
        ),
        location: values.location,
        address: values.address,
        district: values.district,
        state: values.state,
        pinCode: values.pinCode,
        email: values.email,
        notes: values.notes,
        updatedAt: new Date().toISOString(),
      };

      const next = [...current];
      next[idx] = updated;
      persist(next);
      return updated;
    },

    archiveCustomer(accountId: string): CustomerRecord {
      const current = loadAll();
      const idx = current.findIndex((c) => c.accountId === accountId);
      if (idx === -1) throw new Error("Customer record not found.");
      const now = new Date().toISOString();
      const updated: CustomerRecord = {
        ...current[idx]!,
        status: "archived",
        archivedAt: now,
        updatedAt: now,
      };
      const next = [...current];
      next[idx] = updated;
      persist(next);
      return updated;
    },

    restoreCustomer(accountId: string): CustomerRecord {
      const current = loadAll();
      const idx = current.findIndex((c) => c.accountId === accountId);
      if (idx === -1) throw new Error("Customer record not found.");
      const updated: CustomerRecord = {
        ...current[idx]!,
        status: "active",
        archivedAt: null,
        updatedAt: new Date().toISOString(),
      };
      const next = [...current];
      next[idx] = updated;
      persist(next);
      return updated;
    },

    resetDemoData(): CustomerRecord[] {
      const seeded = seed.map((c) => ({ ...c }));
      persist(seeded);
      return seeded;
    },
  };
}
