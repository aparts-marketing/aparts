import {
  DuplicateProductDetector,
  normalizeProductNameKey,
  type ExactDuplicateMatch,
  type ProductDuplicateCandidate,
} from "./DuplicateProductDetector.ts";

export interface AuthoritativeNameValidationResult<
  T extends ProductDuplicateCandidate = ProductDuplicateCandidate,
> {
  valid: boolean;
  normalizedKey: string;
  error?: string;
  exactDuplicate: ExactDuplicateMatch<T> | null;
}

/**
 * Authoritative product name validation interface prepared for Phase 07.5
 * transaction-safe saving.
 *
 * Always rechecks against the latest catalog data (including archived and
 * locally created unsynced records) instead of trusting a disabled Save button
 * or stale debounced similarity suggestions.
 */
export function validateProductNameAuthoritative<
  T extends ProductDuplicateCandidate = ProductDuplicateCandidate,
>(
  rawName: string,
  latestCatalog: readonly T[],
  options: { excludeSku?: string | null; excludeId?: string | null } = {},
): AuthoritativeNameValidationResult<T> {
  if (rawName.trim().length === 0) {
    return {
      valid: false,
      normalizedKey: "",
      error: "Product name is required.",
      exactDuplicate: null,
    };
  }

  const normalizedKey = normalizeProductNameKey(rawName);
  const detector = new DuplicateProductDetector(latestCatalog);
  const exactDuplicate = detector.findExactDuplicate(rawName, options);

  if (exactDuplicate) {
    return {
      valid: false,
      normalizedKey,
      error: exactDuplicate.message,
      exactDuplicate,
    };
  }

  return {
    valid: true,
    normalizedKey,
    exactDuplicate: null,
  };
}

export const ProductNameValidator = {
  normalizeKey: normalizeProductNameKey,
  validateAuthoritative: validateProductNameAuthoritative,
};
