import { accountSeed } from "../../integration/accounts.ts";
import { SAMPLE_LEDGER_DATASET } from "../data/sampleLedgerData.ts";
import {
  computeCustomerDetailsFinancials,
  getTodayLocalDateKey,
} from "../services/customerLedgerEngine.ts";
import { validatePaymentDate } from "../services/customerPaymentService.ts";
import type {
  CustomerOpeningBalanceRecord,
  CustomerReceiptAllocation,
  CustomerReceiptRecord,
  LedgerDataset,
  ReceiptPaymentMethod,
} from "../types/customerLedgerTypes.ts";

/**
 * Isolated Owner-only Financial Preview Repository.
 *
 * Storage namespace: aparts.preview.customer-ledger.v1
 * Strictly separate from aparts.preview.customers.v1 (contact storage).
 * Stores ONLY user-created opening balances, payment receipts, and processed
 * idempotency keys; seeded fixtures remain read-only so reload NEVER duplicates entries.
 */

export const CUSTOMER_LEDGER_STORAGE_KEY = "aparts.preview.customer-ledger.v1";

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

interface StoredLedgerState {
  addedOpeningBalances: CustomerOpeningBalanceRecord[];
  processedSubmissionIds: string[];
  addedReceipts: CustomerReceiptRecord[];
  processedPaymentOperationIds: string[];
}

export interface AddOpeningBalanceInput {
  accountId: string;
  amountPaise: number;
  asOfDate: string;
  customReference?: string;
  notes?: string;
  submissionId: string;
  acknowledgeOverlap?: boolean;
}

export interface RecordPaymentInput {
  accountId: string;
  amountPaise: number;
  method: ReceiptPaymentMethod;
  paymentDate: string;
  transactionReference?: string;
  notes?: string;
  allocations: readonly CustomerReceiptAllocation[];
  operationId: string;
  actor?: string;
  expectedPreviousBalancePaise?: number;
  customerSnapshot?: CustomerReceiptRecord["customerSnapshot"];
  /** Testing hook to simulate an atomic persistence failure (rolls back completely). */
  simulateFailure?: boolean;
}

export interface OpeningBalanceValidationResult {
  valid: boolean;
  error?: string;
  overlapWarning?: string;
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

const OB_REF_PATTERN = /^OB-(\d+)$/i;
const RCP_REF_PATTERN = /^RCP-(\d+)$/i;

export function getNextOpeningBalanceReference(
  existing: ReadonlyArray<Pick<CustomerOpeningBalanceRecord, "reference">>,
): string {
  let max = 0;
  for (const ob of existing) {
    const match = OB_REF_PATTERN.exec(ob.reference.trim());
    if (match) {
      const n = Number.parseInt(match[1]!, 10);
      if (Number.isSafeInteger(n) && n > max) max = n;
    }
  }
  return `OB-${String(max + 1).padStart(4, "0")}`;
}

export function getNextReceiptReference(
  existing: ReadonlyArray<Pick<CustomerReceiptRecord, "reference">>,
): string {
  let max = 0;
  for (const r of existing) {
    const match = RCP_REF_PATTERN.exec(r.reference.trim());
    if (match) {
      const n = Number.parseInt(match[1]!, 10);
      if (Number.isSafeInteger(n) && n > max) max = n;
    }
  }
  return `RCP-${String(max + 1).padStart(4, "0")}`;
}

export function validateOpeningBalanceInput(
  input: Pick<AddOpeningBalanceInput, "accountId" | "amountPaise" | "asOfDate">,
  dataset: LedgerDataset,
  todayKey: string = getTodayLocalDateKey(),
): OpeningBalanceValidationResult {
  if (!Number.isSafeInteger(input.amountPaise) || input.amountPaise <= 0) {
    return {
      valid: false,
      error: "Enter a positive opening balance amount.",
    };
  }

  const dateStr = input.asOfDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return { valid: false, error: "Choose a valid Balance As Of date." };
  }
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return { valid: false, error: "Choose a valid Balance As Of date." };
  }
  if (dateStr > todayKey) {
    return {
      valid: false,
      error: "Opening balance date cannot be in the future.",
    };
  }

  const alreadyHasOb = dataset.openingBalances.some(
    (ob) => ob.accountId === input.accountId,
  );
  if (alreadyHasOb) {
    return {
      valid: false,
      error:
        "This customer already has a posted opening balance. Use a controlled adjustment workflow for future corrections.",
    };
  }

  const overlappingBills = dataset.bills.filter(
    (b) =>
      b.accountId === input.accountId &&
      b.status === "posted" &&
      !b.isHistoricalReference &&
      b.soldAt.slice(0, 10) <= dateStr,
  );
  const overlappingReceipts = dataset.receipts.filter(
    (r) =>
      r.accountId === input.accountId &&
      !r.isHistoricalReference &&
      r.receivedAt.slice(0, 10) <= dateStr,
  );

  if (overlappingBills.length > 0 || overlappingReceipts.length > 0) {
    return {
      valid: true,
      overlapWarning: `This customer already has ${overlappingBills.length} posted bill(s) and ${overlappingReceipts.length} receipt(s) on or before ${dateStr}. Verify that this opening amount does not double-count those transactions before posting.`,
    };
  }

  return { valid: true };
}

export interface CustomerLedgerRepository {
  getDataset(): LedgerDataset;
  addOpeningBalance(
    input: AddOpeningBalanceInput,
    todayKey?: string,
  ): { record: CustomerOpeningBalanceRecord; duplicateIgnored: boolean };
  recordPayment(
    input: RecordPaymentInput,
    todayKey?: string,
  ): { receipt: CustomerReceiptRecord; duplicateIgnored: boolean };
  resetAddedEntries(): void;
}

export function createCustomerLedgerRepository(
  options: {
    storage?: StorageLike | null;
    integrated?: boolean;
    seedDataset?: LedgerDataset;
  } = {},
): CustomerLedgerRepository {
  const storage =
    options.storage === undefined ? getDefaultStorage() : options.storage;
  const seed =
    options.seedDataset ??
    (options.integrated ? accountSeed() : SAMPLE_LEDGER_DATASET);

  let memoryState: StoredLedgerState = {
    addedOpeningBalances: [],
    processedSubmissionIds: [],
    addedReceipts: [],
    processedPaymentOperationIds: [],
  };

  function readState(): StoredLedgerState {
    if (storage) {
      try {
        const raw = storage.getItem(CUSTOMER_LEDGER_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<StoredLedgerState>;
          const addedObs = Array.isArray(parsed.addedOpeningBalances)
            ? parsed.addedOpeningBalances.filter(
                (ob): ob is CustomerOpeningBalanceRecord =>
                  Boolean(
                    ob &&
                    ob.id &&
                    ob.accountId &&
                    ob.reference &&
                    Number.isSafeInteger(ob.amountPaise) &&
                    ob.amountPaise > 0 &&
                    typeof ob.asOfDate === "string",
                  ),
              )
            : [];
          const subs = Array.isArray(parsed.processedSubmissionIds)
            ? parsed.processedSubmissionIds.filter(
                (s): s is string => typeof s === "string",
              )
            : [];
          const addedReceipts = Array.isArray(parsed.addedReceipts)
            ? parsed.addedReceipts.filter((r): r is CustomerReceiptRecord =>
                Boolean(
                  r &&
                  r.id &&
                  r.accountId &&
                  r.reference &&
                  Number.isSafeInteger(r.amountPaise) &&
                  r.amountPaise > 0 &&
                  Array.isArray(r.allocations),
                ),
              )
            : [];
          const opIds = Array.isArray(parsed.processedPaymentOperationIds)
            ? parsed.processedPaymentOperationIds.filter(
                (s): s is string => typeof s === "string",
              )
            : [];
          memoryState = {
            addedOpeningBalances: addedObs,
            processedSubmissionIds: subs,
            addedReceipts,
            processedPaymentOperationIds: opIds,
          };
          return memoryState;
        }
      } catch {
        // Fall through cleanly to memory state.
      }
    }
    return memoryState;
  }

  function writeState(next: StoredLedgerState): void {
    const serialized = JSON.stringify(next);
    if (storage) {
      storage.setItem(CUSTOMER_LEDGER_STORAGE_KEY, serialized);
    }
    memoryState = next;
  }

  function buildCombinedDataset(): LedgerDataset {
    const state = readState();
    const seenObIds = new Set(seed.openingBalances.map((ob) => ob.id));
    const uniqueObs = state.addedOpeningBalances.filter(
      (ob) => !seenObIds.has(ob.id),
    );
    const seenRcpIds = new Set(seed.receipts.map((r) => r.id));
    const uniqueRcps = state.addedReceipts.filter((r) => !seenRcpIds.has(r.id));

    return {
      openingBalances: [...seed.openingBalances, ...uniqueObs],
      bills: seed.bills,
      receipts: [...seed.receipts, ...uniqueRcps],
      otherCredits: seed.otherCredits,
    };
  }

  return {
    getDataset(): LedgerDataset {
      return buildCombinedDataset();
    },

    addOpeningBalance(
      input: AddOpeningBalanceInput,
      todayKey: string = getTodayLocalDateKey(),
    ): { record: CustomerOpeningBalanceRecord; duplicateIgnored: boolean } {
      const state = readState();
      const dataset = buildCombinedDataset();

      if (state.processedSubmissionIds.includes(input.submissionId)) {
        const existing = dataset.openingBalances.find(
          (ob) => ob.submissionId === input.submissionId,
        );
        if (existing) {
          return { record: existing, duplicateIgnored: true };
        }
      }

      const check = validateOpeningBalanceInput(input, dataset, todayKey);
      if (!check.valid) {
        throw new Error(check.error ?? "Invalid opening balance.");
      }
      if (check.overlapWarning && !input.acknowledgeOverlap) {
        throw new Error(check.overlapWarning);
      }

      const reference = getNextOpeningBalanceReference(dataset.openingBalances);
      const record: CustomerOpeningBalanceRecord = {
        id: `ob-${input.submissionId}`,
        accountId: input.accountId,
        reference,
        amountPaise: Math.round(input.amountPaise),
        asOfDate: input.asOfDate.trim(),
        customReference: (input.customReference ?? "").trim(),
        notes: (input.notes ?? "").trim(),
        createdAt: new Date().toISOString(),
        submissionId: input.submissionId,
        immutable: true,
      };

      writeState({
        ...state,
        addedOpeningBalances: [...state.addedOpeningBalances, record],
        processedSubmissionIds: [
          ...state.processedSubmissionIds,
          input.submissionId,
        ],
      });

      return { record, duplicateIgnored: false };
    },

    recordPayment(
      input: RecordPaymentInput,
      todayKey: string = getTodayLocalDateKey(),
    ): { receipt: CustomerReceiptRecord; duplicateIgnored: boolean } {
      const state = readState();
      const dataset = buildCombinedDataset();

      // Strict idempotency: repeated operationId returns the original receipt cleanly.
      if (state.processedPaymentOperationIds.includes(input.operationId)) {
        const existing = dataset.receipts.find(
          (r) => r.operationId === input.operationId,
        );
        if (existing) {
          return { receipt: existing, duplicateIgnored: true };
        }
      }

      const dateError = validatePaymentDate(input.paymentDate, todayKey);
      if (dateError) {
        throw new Error(dateError);
      }

      if (!Number.isSafeInteger(input.amountPaise) || input.amountPaise <= 0) {
        throw new Error("Payment amount must be greater than zero.");
      }

      // Revalidate current customer balances immediately before posting.
      const currentFin = computeCustomerDetailsFinancials(
        input.accountId,
        dataset,
      );
      if (
        input.expectedPreviousBalancePaise !== undefined &&
        currentFin.outstandingPaise !== input.expectedPreviousBalancePaise
      ) {
        throw new Error(
          "Customer balance changed since preview. Please review the updated allocation.",
        );
      }
      if (input.amountPaise > currentFin.outstandingPaise) {
        throw new Error(
          "Payment amount cannot exceed current outstanding dues.",
        );
      }

      if (input.allocations.length === 0) {
        throw new Error("At least one debt allocation is required.");
      }

      const debtById = new Map(
        currentFin.outstandingItems.map((d) => [d.targetId, d]),
      );
      let allocationSum = 0;
      const seenTargets = new Set<string>();

      for (const alloc of input.allocations) {
        if (
          !Number.isSafeInteger(alloc.amountPaise) ||
          alloc.amountPaise <= 0
        ) {
          throw new Error("Each allocation amount must be positive.");
        }
        if (seenTargets.has(alloc.targetId)) {
          throw new Error("Duplicate debt allocation detected.");
        }
        seenTargets.add(alloc.targetId);

        const debt = debtById.get(alloc.targetId);
        if (!debt) {
          throw new Error(
            `Debt ${alloc.targetReference} is no longer eligible for payment.`,
          );
        }
        if (debt.originalDate.slice(0, 10) > input.paymentDate) {
          throw new Error(
            `Payment date cannot be earlier than ${debt.reference} (${debt.originalDate.slice(0, 10)}).`,
          );
        }
        if (alloc.amountPaise > debt.remainingPaise) {
          throw new Error(
            `Allocation for ${debt.reference} exceeds its remaining balance.`,
          );
        }
        allocationSum += alloc.amountPaise;
      }

      if (allocationSum !== input.amountPaise) {
        throw new Error("Total allocations must equal the payment amount.");
      }

      // Simulated atomic write failure (zero state mutation, zero half-created receipt!).
      if (input.simulateFailure) {
        throw new Error("Simulated storage error. Payment was not recorded.");
      }

      const reference = getNextReceiptReference(dataset.receipts);
      const nowIso = new Date().toISOString();
      const timeSuffix = nowIso.slice(11);
      const receivedAt = `${input.paymentDate}T${timeSuffix}`;

      const receipt: CustomerReceiptRecord = {
        id: `rcp-${input.operationId}`,
        reference,
        accountId: input.accountId,
        receivedAt,
        amountPaise: input.amountPaise,
        method: input.method,
        source: "debt_collection",
        status: "posted",
        transactionReference: input.transactionReference?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
        allocations: input.allocations.map((a) => ({
          targetType: a.targetType,
          targetId: a.targetId,
          targetReference: a.targetReference,
          amountPaise: a.amountPaise,
        })),
        operationId: input.operationId,
        actor: input.actor ?? "Shop Owner",
        createdAt: nowIso,
        previousBalancePaise: currentFin.outstandingPaise,
        newBalancePaise: currentFin.outstandingPaise - input.amountPaise,
        customerSnapshot: input.customerSnapshot,
        immutable: true,
      };

      // Atomic commit: receipt and operationId written together in ONE persistence call.
      writeState({
        ...state,
        addedReceipts: [...state.addedReceipts, receipt],
        processedPaymentOperationIds: [
          ...state.processedPaymentOperationIds,
          input.operationId,
        ],
      });

      return { receipt, duplicateIgnored: false };
    },

    resetAddedEntries(): void {
      writeState({
        addedOpeningBalances: [],
        processedSubmissionIds: [],
        addedReceipts: [],
        processedPaymentOperationIds: [],
      });
    },
  };
}
