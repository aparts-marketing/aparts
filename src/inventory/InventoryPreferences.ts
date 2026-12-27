import { PRICE_VISIBILITY_STORAGE_KEY } from "./priceVisibility.ts";

export const INVENTORY_VIEW_MODES = ["list", "grid"] as const;

export type InventoryViewMode = (typeof INVENTORY_VIEW_MODES)[number];

/**
 * Dedicated localStorage key for Inventory List/Grid view preference.
 * Intentionally kept separate from priceDisplayMode and Home financial privacy.
 */
export const INVENTORY_VIEW_MODE_STORAGE_KEY = "aparts.inventory.viewMode";

export const DEFAULT_INVENTORY_VIEW_MODE: InventoryViewMode = "list";

/**
 * Centralized preference key references for the Inventory module.
 * Prepares for future user-scoped preference storage without duplicating logic.
 */
export const INVENTORY_PREFERENCE_KEYS = {
  viewMode: INVENTORY_VIEW_MODE_STORAGE_KEY,
  priceDisplayMode: PRICE_VISIBILITY_STORAGE_KEY,
} as const;

export function getInventoryViewModeStorageKey(userId?: string): string {
  const trimmed = userId?.trim();
  return trimmed
    ? `${INVENTORY_VIEW_MODE_STORAGE_KEY}.${trimmed}`
    : INVENTORY_VIEW_MODE_STORAGE_KEY;
}

export function isInventoryViewMode(
  value: unknown,
): value is InventoryViewMode {
  return (
    typeof value === "string" &&
    (INVENTORY_VIEW_MODES as readonly string[]).includes(value)
  );
}

/**
 * Safely reads the stored Inventory view mode from localStorage.
 * Validates the value and falls back to "list" if missing, invalid, or
 * browser storage is unavailable.
 */
export function readInventoryViewMode(userId?: string): InventoryViewMode {
  try {
    const raw = window.localStorage.getItem(
      getInventoryViewModeStorageKey(userId),
    );
    return isInventoryViewMode(raw) ? raw : DEFAULT_INVENTORY_VIEW_MODE;
  } catch {
    return DEFAULT_INVENTORY_VIEW_MODE;
  }
}

/**
 * Safely persists the selected Inventory view mode to localStorage.
 */
export function writeInventoryViewMode(
  mode: InventoryViewMode,
  userId?: string,
): void {
  if (!isInventoryViewMode(mode)) return;
  try {
    window.localStorage.setItem(getInventoryViewModeStorageKey(userId), mode);
  } catch {
    // Ignore storage write errors in restricted browser contexts.
  }
}

/**
 * Finds the best fallback product index when restoring scroll context for an
 * anchor SKU that may no longer exist in the current filtered list.
 */
export function resolveScrollAnchorSku(
  availableSkus: readonly string[],
  preferredSku: string | null,
  fallbackNearbySkus: readonly string[] = [],
): string | null {
  if (availableSkus.length === 0) return null;
  if (preferredSku && availableSkus.includes(preferredSku)) {
    return preferredSku;
  }
  for (const candidate of fallbackNearbySkus) {
    if (availableSkus.includes(candidate)) {
      return candidate;
    }
  }
  return availableSkus[0] ?? null;
}

export const InventoryPreferences = {
  keys: INVENTORY_PREFERENCE_KEYS,
  defaultViewMode: DEFAULT_INVENTORY_VIEW_MODE,
  getViewModeStorageKey: getInventoryViewModeStorageKey,
  isViewMode: isInventoryViewMode,
  readViewMode: readInventoryViewMode,
  writeViewMode: writeInventoryViewMode,
} as const;
