/**
 * Collision-safe SKU allocation utilities following the project's AP-#### convention
 * (aligned with src/model.ts `skuFor`).
 *
 * Guarantees:
 * - Never depends on product name, category, or prices.
 * - Never uses array length alone (gaps or archived items cannot cause collisions).
 * - Never reuses an archived product's SKU.
 * - Never consumes a SKU merely by opening and cancelling the form.
 * - Structured for future server-authoritative SKU reservation and temporary
 *   offline client references (no backend/sync implemented in Phase 07.1).
 */

export const SKU_PREFIX = "AP-";
export const SKU_START_NUMBER = 1001;

const SKU_PATTERN = /^AP-(\d+)$/i;

export interface SkuRecordLike {
  sku: string;
  archived?: boolean;
}

export type SkuReservationState = "preview" | "assigned-on-save" | "reserved";

/**
 * Extracts the numeric sequence value from an AP-#### SKU, or null if it
 * follows a different format.
 */
export function parseSkuNumber(sku: string): number | null {
  const match = SKU_PATTERN.exec(sku.trim());
  if (!match) return null;
  const num = Number.parseInt(match[1]!, 10);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

/**
 * Formats a positive numeric SKU sequence into the canonical AP-#### string.
 */
export function formatSku(sequenceNumber: number): string {
  return `${SKU_PREFIX}${sequenceNumber}`;
}

/**
 * Checks whether a candidate SKU already exists (case-insensitive) among any
 * known records — including archived products — or reserved references.
 */
export function isSkuInUse(
  candidateSku: string,
  existingRecords: readonly SkuRecordLike[],
  reservedSkus: readonly string[] = [],
): boolean {
  const target = candidateSku.trim().toLowerCase();
  if (!target) return false;

  for (let i = 0; i < existingRecords.length; i++) {
    if (existingRecords[i]!.sku.trim().toLowerCase() === target) {
      return true;
    }
  }
  for (let i = 0; i < reservedSkus.length; i++) {
    if (reservedSkus[i]!.trim().toLowerCase() === target) {
      return true;
    }
  }
  return false;
}

/**
 * Computes the next collision-safe sequential SKU strictly above the highest
 * existing numeric SKU across ALL products (active AND archived) and any
 * reserved SKUs. Never uses array length alone.
 *
 * This is a pure function: calling it never reserves or permanently consumes
 * a SKU.
 */
export function computeNextAvailableSku(
  existingRecords: readonly SkuRecordLike[],
  reservedSkus: readonly string[] = [],
): string {
  let maxNumber = SKU_START_NUMBER - 1;
  const usedKeys = new Set<string>();

  for (let i = 0; i < existingRecords.length; i++) {
    const sku = existingRecords[i]!.sku.trim();
    usedKeys.add(sku.toLowerCase());
    const parsed = parseSkuNumber(sku);
    if (parsed !== null && parsed > maxNumber) {
      maxNumber = parsed;
    }
  }

  for (let i = 0; i < reservedSkus.length; i++) {
    const sku = reservedSkus[i]!.trim();
    usedKeys.add(sku.toLowerCase());
    const parsed = parseSkuNumber(sku);
    if (parsed !== null && parsed > maxNumber) {
      maxNumber = parsed;
    }
  }

  let next = maxNumber + 1;
  while (usedKeys.has(formatSku(next).toLowerCase())) {
    next += 1;
  }
  return formatSku(next);
}

/**
 * Allocates a collision-safe SKU for local prototype save commits.
 * For future cloud sync, the server will remain authoritative and replace
 * temporary offline references upon acknowledgment.
 */
export function allocateNextSku(
  existingRecords: readonly SkuRecordLike[],
  reservedSkus: readonly string[] = [],
): string {
  return computeNextAvailableSku(existingRecords, reservedSkus);
}

/**
 * Placeholder label shown in create mode when a final SKU cannot yet be
 * permanently reserved (preventing unreliable or wasted SKUs on cancel).
 */
export const SKU_ASSIGNED_ON_SAVE_LABEL = "Assigned on save";
