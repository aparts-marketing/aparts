/**
 * Local storage persistence for Inventory Recent Searches (Phase 06.2).
 *
 * - Dedicated key: `aparts.inventory.recentSearches`
 * - Prepared for future user-scoped storage (`aparts.inventory.recentSearches.<userId>`)
 * - Stores up to 10 unique recent search terms (most recent first)
 * - Deduplicates case- and whitespace-insensitively
 * - Handles unavailable or corrupted browser storage safely
 * - Never stores product records, financial data, or customer details
 */
export const RECENT_SEARCHES_STORAGE_KEY = "aparts.inventory.recentSearches";
export const MAX_RECENT_SEARCHES = 10;
export const INITIAL_RECENT_SEARCHES_VISIBLE = 5;
export const MAX_RECENT_SEARCH_LENGTH = 100;

export function getRecentSearchesStorageKey(userId?: string): string {
  const trimmed = userId?.trim();
  return trimmed
    ? `${RECENT_SEARCHES_STORAGE_KEY}.${trimmed}`
    : RECENT_SEARCHES_STORAGE_KEY;
}

export function normalizeRecentSearchDisplay(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function normalizeRecentSearchKey(raw: string): string {
  return normalizeRecentSearchDisplay(raw).normalize("NFKC").toLowerCase();
}

export function isValidRecentSearchTerm(raw: string): boolean {
  const cleaned = normalizeRecentSearchDisplay(raw);
  return cleaned.length > 0 && cleaned.length <= MAX_RECENT_SEARCH_LENGTH;
}

/**
 * Safely parses stored recent searches, deduplicating and capping to MAX_RECENT_SEARCHES.
 */
export function sanitizeRecentSearches(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (typeof item !== "string") continue;
    const cleaned = normalizeRecentSearchDisplay(item);
    if (!isValidRecentSearchTerm(cleaned)) continue;
    const key = normalizeRecentSearchKey(cleaned);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= MAX_RECENT_SEARCHES) break;
  }

  return out;
}

export function addRecentSearchEntry(
  existing: readonly string[],
  rawQuery: string,
): string[] {
  const cleaned = normalizeRecentSearchDisplay(rawQuery);
  if (!isValidRecentSearchTerm(cleaned)) return [...existing];

  const key = normalizeRecentSearchKey(cleaned);
  const next: string[] = [cleaned];
  for (let i = 0; i < existing.length; i++) {
    const item = existing[i]!;
    if (normalizeRecentSearchKey(item) === key) continue;
    next.push(item);
    if (next.length >= MAX_RECENT_SEARCHES) break;
  }
  return next;
}

export function removeRecentSearchEntry(
  existing: readonly string[],
  targetQuery: string,
): string[] {
  const key = normalizeRecentSearchKey(targetQuery);
  return existing.filter((item) => normalizeRecentSearchKey(item) !== key);
}

export function readRecentSearches(userId?: string): string[] {
  try {
    if (typeof window === "undefined" || !window.localStorage) return [];
    const raw = window.localStorage.getItem(
      getRecentSearchesStorageKey(userId),
    );
    if (!raw) return [];
    return sanitizeRecentSearches(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function writeRecentSearches(
  entries: readonly string[],
  userId?: string,
): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    const cleaned = sanitizeRecentSearches(entries);
    window.localStorage.setItem(
      getRecentSearchesStorageKey(userId),
      JSON.stringify(cleaned),
    );
  } catch {
    // Ignore storage write errors in restricted browser contexts.
  }
}

export function clearStoredRecentSearches(userId?: string): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.removeItem(getRecentSearchesStorageKey(userId));
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
}
