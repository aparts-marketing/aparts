import { useCallback, useEffect, useMemo, useState } from "react";
import {
  DuplicateProductDetector,
  normalizeProductNameKey,
  type ExactDuplicateMatch,
  type ProductDuplicateCandidate,
} from "./DuplicateProductDetector";
import {
  SimilarProductEngine,
  type SimilarProductMatch,
} from "./SimilarProductEngine";

export interface UseProductNameValidationOptions<
  T extends ProductDuplicateCandidate = ProductDuplicateCandidate,
> {
  productName: string;
  catalog: readonly T[];
  /** Exclude self when reusing form for future Edit Product workflows. */
  excludeSku?: string | null;
  excludeId?: string | null;
  /** Short debounce solely for similarity search (exact duplicate check stays instant). */
  similarityDebounceMs?: number;
}

export interface UseProductNameValidationResult<
  T extends ProductDuplicateCandidate = ProductDuplicateCandidate,
> {
  normalizedKey: string;
  exactDuplicate: ExactDuplicateMatch<T> | null;
  similarMatches: SimilarProductMatch<T>[];
  isCheckingSimilar: boolean;
  /** True only when user clicked "Continue as New Product" for this exact name key. */
  isSimilarDismissed: boolean;
  showSimilarPanel: boolean;
  dismissSimilarPanel: () => void;
}

/**
 * Live product name duplicate & similarity validation hook (Phase 07.3).
 *
 * - Builds DuplicateProductDetector & SimilarProductEngine ONCE per catalog change.
 * - Exact duplicate check is synchronous O(1) (never debounced, never stale).
 * - Similarity suggestions use a short 120ms debounce so mobile typing stays smooth.
 * - Dismissing suggestions ("Continue as New Product") applies strictly to the
 *   current normalized name key and NEVER bypasses an exact duplicate error.
 */
export function useProductNameValidation<
  T extends ProductDuplicateCandidate = ProductDuplicateCandidate,
>({
  productName,
  catalog,
  excludeSku = null,
  excludeId = null,
  similarityDebounceMs = 120,
}: UseProductNameValidationOptions<T>): UseProductNameValidationResult<T> {
  const duplicateDetector = useMemo(
    () => new DuplicateProductDetector(catalog),
    [catalog],
  );
  const similarEngine = useMemo(
    () => new SimilarProductEngine(catalog),
    [catalog],
  );

  const normalizedKey = useMemo(
    () => normalizeProductNameKey(productName),
    [productName],
  );

  // Instant, authoritative exact duplicate check (never delayed by debounce).
  const exactDuplicate = useMemo(
    () =>
      duplicateDetector.findExactDuplicate(productName, {
        excludeSku,
        excludeId,
      }),
    [duplicateDetector, excludeId, excludeSku, productName],
  );

  // Debounced similarity query to keep low-end Android typing smooth on large catalogs.
  const [debouncedName, setDebouncedName] = useState(productName);
  const isCheckingSimilar =
    normalizedKey.length >= 3 &&
    debouncedName !== productName &&
    exactDuplicate === null;

  useEffect(() => {
    if (similarityDebounceMs <= 0) {
      setDebouncedName(productName);
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedName(productName);
    }, similarityDebounceMs);
    return () => window.clearTimeout(timer);
  }, [productName, similarityDebounceMs]);

  const [dismissedKey, setDismissedKey] = useState<string | null>(null);

  const similarMatches = useMemo(() => {
    // Only compute similar matches for the latest active input after debounce.
    const effectiveQuery = debouncedName;
    if (normalizeProductNameKey(effectiveQuery) !== normalizedKey) {
      return [];
    }
    if (!normalizedKey || normalizedKey.length < 3) return [];
    return similarEngine.findSimilar(effectiveQuery, {
      excludeSku,
      excludeId,
      exactDuplicateSku: exactDuplicate?.product.sku ?? null,
    });
  }, [
    debouncedName,
    exactDuplicate?.product.sku,
    excludeId,
    excludeSku,
    normalizedKey,
    similarEngine,
  ]);

  const isSimilarDismissed =
    Boolean(normalizedKey) && dismissedKey === normalizedKey;

  const showSimilarPanel =
    exactDuplicate === null && similarMatches.length > 0 && !isSimilarDismissed;

  const dismissSimilarPanel = useCallback(() => {
    if (normalizedKey) {
      setDismissedKey(normalizedKey);
    }
  }, [normalizedKey]);

  return {
    normalizedKey,
    exactDuplicate,
    similarMatches,
    isCheckingSimilar,
    isSimilarDismissed,
    showSimilarPanel,
    dismissSimilarPanel,
  };
}
