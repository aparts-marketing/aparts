/**
 * Curated Lucide icon options for appliance spare-parts categories.
 * Pure metadata module (safe to import from Node unit tests).
 */

export const CATEGORY_ICON_OPTIONS = [
  { key: "tag", label: "General Tag" },
  { key: "cooking-pot", label: "Pressure Cooker" },
  { key: "flame", label: "Gas Stove" },
  { key: "washing-machine", label: "Washing Machine" },
  { key: "refrigerator", label: "Refrigerator" },
  { key: "cog", label: "Mixer / Motor" },
  { key: "zap", label: "Electric / Iron" },
  { key: "droplets", label: "Water Purifier" },
  { key: "fan", label: "Fan" },
  { key: "wrench", label: "Tools & Parts" },
  { key: "plug", label: "Electrical" },
  { key: "thermometer", label: "Heating / Cooling" },
  { key: "gauge", label: "Regulator / Valve" },
  { key: "shield-check", label: "Safety Parts" },
  { key: "boxes", label: "Others" },
  { key: "package", label: "Accessories" },
  { key: "layers", label: "Components" },
  { key: "settings", label: "Mechanical" },
] as const;

export type CategoryIconKey = (typeof CATEGORY_ICON_OPTIONS)[number]["key"];

export const DEFAULT_CATEGORY_ICON_KEY: CategoryIconKey = "tag";

const VALID_ICON_KEYS = new Set<string>(
  CATEGORY_ICON_OPTIONS.map((item) => item.key),
);

export function resolveCategoryIconKey(key?: string | null): CategoryIconKey {
  if (key && VALID_ICON_KEYS.has(key)) {
    return key as CategoryIconKey;
  }
  return DEFAULT_CATEGORY_ICON_KEY;
}
