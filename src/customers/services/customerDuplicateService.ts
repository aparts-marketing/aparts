import type {
  CustomerDuplicateMatch,
  CustomerFormValues,
  CustomerRecord,
} from "../types/customerTypes.ts";
import { getCustomerDisplayName } from "../utils/customerFormatters.ts";
import { normalizeIndianPhone } from "../utils/phoneValidation.ts";

/**
 * Duplicate customer detection service.
 *
 * Rules:
 * - Includes BOTH active and archived customers.
 * - Blocks EXACT duplicates (same identity name + same location or same name + same phone).
 * - Does NOT assume everyone sharing a phone number is the same customer
 *   (supports family members & multi-business shared contacts via a "similar" warning).
 * - Never merges records automatically.
 */

export function normalizeCompareText(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr.push(Math.min(curr[j - 1]! + 1, prev[j]! + 1, prev[j - 1]! + cost));
    }
    prev = curr;
  }
  return prev[b.length]!;
}

function isSimilarName(normA: string, normB: string): boolean {
  if (!normA || !normB || normA.length < 4 || normB.length < 4) return false;
  if (normA === normB) return true;
  if (normA.includes(normB) || normB.includes(normA)) {
    const minLen = Math.min(normA.length, normB.length);
    if (minLen >= 6) return true;
  }
  const dist = levenshtein(normA, normB);
  const maxAllowed = Math.min(
    2,
    Math.max(1, Math.floor(Math.min(normA.length, normB.length) / 5)),
  );
  return dist <= maxAllowed;
}

export function detectDuplicateCustomers(
  values: CustomerFormValues,
  existingCustomers: readonly CustomerRecord[],
  excludeAccountId?: string,
): CustomerDuplicateMatch[] {
  const inputNameRaw =
    values.customerType === "wholesale" ? values.shopName : values.customerName;
  const inputName = normalizeCompareText(inputNameRaw);
  const inputLocation = normalizeCompareText(values.location);
  const inputPrimaryPhone = normalizeIndianPhone(values.primaryPhone);
  const inputAltPhone = normalizeIndianPhone(values.alternativePhone);
  const inputPhones = new Set(
    [inputPrimaryPhone, inputAltPhone].filter((p) => p.length >= 6),
  );

  const matches: CustomerDuplicateMatch[] = [];

  for (let i = 0; i < existingCustomers.length; i++) {
    const existing = existingCustomers[i]!;
    if (excludeAccountId && existing.accountId === excludeAccountId) continue;

    const existingNameRaw = getCustomerDisplayName(existing);
    const existingName = normalizeCompareText(existingNameRaw);
    const existingLocation = normalizeCompareText(existing.location);
    const existingPhones = new Set(
      [
        existing.primaryPhoneNormalized ||
          normalizeIndianPhone(existing.primaryPhone),
        existing.alternativePhoneNormalized ||
          normalizeIndianPhone(existing.alternativePhone),
      ].filter((p) => p.length >= 6),
    );

    const sameName = Boolean(
      inputName && existingName && inputName === existingName,
    );
    const sameLocation = Boolean(
      inputLocation && existingLocation && inputLocation === existingLocation,
    );
    const hasSharedPhone = Array.from(inputPhones).some((p) =>
      existingPhones.has(p),
    );

    const reasons: string[] = [];
    let severity: CustomerDuplicateMatch["severity"] | null = null;

    if (sameName && (sameLocation || hasSharedPhone)) {
      severity = "exact";
      reasons.push("Same name");
      if (sameLocation) reasons.push("Same location");
      if (hasSharedPhone) reasons.push("Same phone number");
    } else if (sameName) {
      severity = "similar";
      reasons.push("Same name at a different location");
    } else if (hasSharedPhone) {
      severity = "similar";
      reasons.push("Shared contact number");
    } else if (isSimilarName(inputName, existingName)) {
      severity = "similar";
      reasons.push(
        sameLocation ? "Similar name in same location" : "Similar name",
      );
    }

    if (severity) {
      if (existing.status === "archived") {
        reasons.push("Archived");
      }
      matches.push({
        customer: existing,
        displayName: existingNameRaw,
        severity,
        reasons,
      });
    }
  }

  // Always surface exact matches before similar warnings.
  matches.sort((a, b) => {
    if (a.severity !== b.severity) {
      return a.severity === "exact" ? -1 : 1;
    }
    return a.displayName.localeCompare(b.displayName);
  });

  return matches;
}
