import type { CustomerRecord } from "../types/customerTypes.ts";

/**
 * Stable customer identity & collision-safe reference helpers.
 *
 * - Internal partyId & accountId are opaque UUIDs (never derived from array length).
 * - Display reference follows CUS-0001, CUS-0002, ... strictly incrementing past
 *   the highest existing sequence including archived customers.
 * - Preserves separation between party identity and customer account for future
 *   shared Parties & Accounts (e.g. a party that is both customer & supplier).
 */

export const CUSTOMER_REF_PREFIX = "CUS-";
const REF_PATTERN = /^CUS-(\d+)$/i;

export function createStableEntityId(prefix: "party" | "cust"): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  const bytes = new Uint8Array(12);
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.getRandomValues === "function"
  ) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  return `${prefix}-${hex}`;
}

export function parseCustomerReferenceNumber(reference: string): number | null {
  const match = REF_PATTERN.exec(reference.trim());
  if (!match) return null;
  const parsed = Number.parseInt(match[1]!, 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) return null;
  return parsed;
}

export function formatCustomerReference(sequence: number): string {
  if (!Number.isSafeInteger(sequence) || sequence <= 0) {
    throw new Error("Customer reference sequence must be a positive integer.");
  }
  return `${CUSTOMER_REF_PREFIX}${String(sequence).padStart(4, "0")}`;
}

/**
 * Generates the next collision-safe readable customer reference across ALL
 * customers (active AND archived) without relying on array length.
 */
export function getNextCustomerReference(
  existingCustomers: ReadonlyArray<Pick<CustomerRecord, "reference">>,
): string {
  const used = new Set<string>();
  let maxSeq = 0;

  for (let i = 0; i < existingCustomers.length; i++) {
    const raw = existingCustomers[i]!.reference.trim();
    if (!raw) continue;
    used.add(raw.toUpperCase());
    const seq = parseCustomerReferenceNumber(raw);
    if (seq !== null && seq > maxSeq) {
      maxSeq = seq;
    }
  }

  let candidateSeq = maxSeq + 1;
  let candidate = formatCustomerReference(candidateSeq);
  while (used.has(candidate.toUpperCase())) {
    candidateSeq += 1;
    candidate = formatCustomerReference(candidateSeq);
  }
  return candidate;
}
