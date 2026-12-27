import { useCallback, useEffect, useState } from "react";
import {
  getInventoryViewModeStorageKey,
  isInventoryViewMode,
  readInventoryViewMode,
  writeInventoryViewMode,
  type InventoryViewMode,
} from "./InventoryPreferences";

/**
 * Persistent Inventory view mode hook (Phase 05.8).
 *
 * - Reads synchronously on initial mount so the wrong view never flashes.
 * - Validates stored values and falls back safely to List View.
 * - Does not push browser history entries when switching views.
 * - Independent from Inventory price visibility mode and Home privacy toggle.
 * - Prepares for future user-specific preferences via optional userId.
 */
export function useInventoryViewMode(userId?: string) {
  const storageKey = getInventoryViewModeStorageKey(userId);

  const [viewMode, setViewModeState] = useState<InventoryViewMode>(() =>
    readInventoryViewMode(userId),
  );

  // Sync if storage changes in another tab or if userId changes.
  useEffect(() => {
    setViewModeState(readInventoryViewMode(userId));

    const handleStorage = (e: StorageEvent) => {
      if (e.key === storageKey) {
        setViewModeState(
          isInventoryViewMode(e.newValue)
            ? e.newValue
            : readInventoryViewMode(userId),
        );
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [storageKey, userId]);

  const setViewMode = useCallback(
    (next: InventoryViewMode) => {
      if (!isInventoryViewMode(next)) return;
      setViewModeState((prev) => (prev === next ? prev : next));
      writeInventoryViewMode(next, userId);
    },
    [userId],
  );

  return {
    viewMode,
    setViewMode,
  };
}
