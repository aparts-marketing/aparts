import { useCallback, useEffect, useState } from "react";
import {
  addRecentSearchEntry,
  clearStoredRecentSearches,
  readRecentSearches,
  removeRecentSearchEntry,
  writeRecentSearches,
} from "./recentSearches";

export interface UseRecentSearchesResult {
  searches: readonly string[];
  saveSearch: (query: string) => void;
  removeSearch: (query: string) => void;
  clearAll: () => void;
}

/**
 * Reusable hook managing persisted Inventory Recent Searches (Phase 06.2).
 * Prepares for user-scoped history via optional `userId`.
 */
export function useRecentSearches(userId?: string): UseRecentSearchesResult {
  const [searches, setSearches] = useState<string[]>(() =>
    readRecentSearches(userId),
  );

  // Sync if userId changes in future auth-enabled sessions.
  useEffect(() => {
    setSearches(readRecentSearches(userId));
  }, [userId]);

  const saveSearch = useCallback(
    (query: string) => {
      setSearches((prev) => {
        const next = addRecentSearchEntry(prev, query);
        writeRecentSearches(next, userId);
        return next;
      });
    },
    [userId],
  );

  const removeSearch = useCallback(
    (query: string) => {
      setSearches((prev) => {
        const next = removeRecentSearchEntry(prev, query);
        writeRecentSearches(next, userId);
        return next;
      });
    },
    [userId],
  );

  const clearAll = useCallback(() => {
    setSearches([]);
    clearStoredRecentSearches(userId);
  }, [userId]);

  return { searches, saveSearch, removeSearch, clearAll };
}
