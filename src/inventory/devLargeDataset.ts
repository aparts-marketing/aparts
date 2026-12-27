import type { ManualStockLevel } from "../home/stockAlerts.ts";
import type { InventoryCategory, InventoryProduct } from "./inventoryData.ts";

const CATEGORIES: readonly Exclude<InventoryCategory, "All">[] = [
  "Pressure Cooker",
  "Gas Stove",
  "Washing Machine",
  "Refrigerator",
  "Others",
];

const MANUAL_LEVELS: readonly (ManualStockLevel | null)[] = [
  "High",
  "Medium",
  "Low",
  "Very Low",
  "Out of Stock",
  null,
];

const NAME_TEMPLATES = [
  "Brass Gas Stove Burner – Large Heavy Duty Ring",
  "Pressure Cooker Silicone Gasket 5L Sealing Ring",
  "Washing Machine Dual Inlet Solenoid Valve – High Flow Assembly",
  "Refrigerator Capillary Thermostat – Single Door Frost Free Model",
  "Gas Stove Bakelite Control Knob – Matte Black",
  "Cooker Safety Plug Valve – Brass Replacement Unit",
  "Washing Machine Drain Pump Motor – Universal Fit",
  "Condenser Fan Motor – Sealed Bearing",
];

/**
 * Generates an isolated fictional product metadata dataset for development
 * performance benchmarking (100 / 500 / 1,000 / 5,000 products).
 *
 * - Never writes to IndexedDB or overwrites saved user inventory.
 * - Uses bundled /parts.png sprite indices and a few local /sample-photos/* URLs
 *   plus intentional missing/failed URLs (never downloads thousands of external images).
 * - Strictly excluded from production builds (imported only under import.meta.env.DEV).
 */
export function generateStressTestProducts(count: number): InventoryProduct[] {
  const safeCount = Math.max(0, Math.min(20000, Math.trunc(count)));
  const items: InventoryProduct[] = new Array(safeCount);

  for (let i = 0; i < safeCount; i++) {
    const sku = `PERF-${String(i + 1).padStart(5, "0")}`;
    const baseName = NAME_TEMPLATES[i % NAME_TEMPLATES.length]!;
    const name =
      i % 7 === 0
        ? `${baseName} Variant ${i + 1} Extended Spare Part Label`
        : `${baseName} #${i + 1}`;
    const category = CATEGORIES[i % CATEGORIES.length]!;

    // Mix sprite sheet photos, sample local URLs, null, and intentional missing URL
    let photo: number | string | null = i % 16;
    if (i % 41 === 0) {
      photo = "/sample-photos/missing-does-not-exist.jpg";
    } else if (i % 29 === 0) {
      photo = null;
    } else if (i % 19 === 0) {
      photo = "/sample-photos/AP-1001-1.jpg";
    }

    const retailPricePaise =
      i % 13 === 0 ? null : i % 37 === 0 ? 0 : 12000 + (i % 900) * 175;
    const wholesalePricePaise =
      i % 17 === 0 ? null : i % 43 === 0 ? 0 : 9500 + (i % 900) * 140;

    const stock =
      i % 3 === 0
        ? {
            mode: "manual" as const,
            level: MANUAL_LEVELS[i % MANUAL_LEVELS.length]!,
          }
        : {
            mode: "counted" as const,
            qty: i % 23 === 0 ? null : i % 11 === 0 ? 0 : i % 40,
            lowStockThreshold: (i % 6) + 2,
          };

    items[i] = {
      sku,
      name,
      photo,
      category,
      retailPricePaise,
      wholesalePricePaise,
      stock,
    };
  }

  return items;
}
