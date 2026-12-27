export const PRICE_DISPLAY_MODES = [
  "retail",
  "wholesale",
  "both",
  "hidden",
] as const;

export type PriceDisplayMode = (typeof PRICE_DISPLAY_MODES)[number];

/**
 * Dedicated localStorage key for Inventory price visibility.
 * Intentionally kept separate from the Home Screen financial privacy toggle.
 */
export const PRICE_VISIBILITY_STORAGE_KEY = "aparts.inventory.priceDisplayMode";

export const DEFAULT_PRICE_DISPLAY_MODE: PriceDisplayMode = "both";

export interface PriceDisplayOption {
  value: PriceDisplayMode;
  label: string;
  description: string;
}

export const PRICE_DISPLAY_OPTIONS: readonly PriceDisplayOption[] = [
  {
    value: "retail",
    label: "Retail Only",
    description: "Show retail prices only",
  },
  {
    value: "wholesale",
    label: "Wholesale Only",
    description: "Show wholesale prices only",
  },
  {
    value: "both",
    label: "Both Prices",
    description: "Show retail and wholesale prices",
  },
  {
    value: "hidden",
    label: "Hide Prices",
    description: "Hide all selling prices",
  },
];

export function getPriceVisibilityStorageKey(userId?: string): string {
  const trimmed = userId?.trim();
  return trimmed
    ? `${PRICE_VISIBILITY_STORAGE_KEY}.${trimmed}`
    : PRICE_VISIBILITY_STORAGE_KEY;
}

export function isPriceDisplayMode(value: unknown): value is PriceDisplayMode {
  return (
    typeof value === "string" &&
    (PRICE_DISPLAY_MODES as readonly string[]).includes(value)
  );
}

export function getPriceDisplayOption(
  mode: PriceDisplayMode,
): PriceDisplayOption {
  return (
    PRICE_DISPLAY_OPTIONS.find((opt) => opt.value === mode) ??
    PRICE_DISPLAY_OPTIONS.find(
      (opt) => opt.value === DEFAULT_PRICE_DISPLAY_MODE,
    )!
  );
}

export function shouldShowRetailPrice(mode: PriceDisplayMode): boolean {
  return mode === "both" || mode === "retail";
}

export function shouldShowWholesalePrice(mode: PriceDisplayMode): boolean {
  return mode === "both" || mode === "wholesale";
}

export function readPriceDisplayMode(userId?: string): PriceDisplayMode {
  try {
    const raw = window.localStorage.getItem(
      getPriceVisibilityStorageKey(userId),
    );
    return isPriceDisplayMode(raw) ? raw : DEFAULT_PRICE_DISPLAY_MODE;
  } catch {
    return DEFAULT_PRICE_DISPLAY_MODE;
  }
}

export function writePriceDisplayMode(
  mode: PriceDisplayMode,
  userId?: string,
): void {
  try {
    window.localStorage.setItem(getPriceVisibilityStorageKey(userId), mode);
  } catch {
    // Ignore storage write errors in restricted browser contexts.
  }
}
