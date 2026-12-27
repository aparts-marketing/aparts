import type { StockAlertProduct } from "./stockAlerts.ts";

/**
 * Isolated sample inventory dataset reusing the bundled studio appliance
 * spare-part sprite sheet (/parts.png) from the project.
 *
 * - Kept completely separate from saved prototype records (never modifies Dexie).
 * - Contains no purchase prices or supplier costs.
 * - Includes 8 alert items across all 3 priority tiers plus healthy,
 *   unconfigured, and archived items to exercise filtering end to end.
 */
export const sampleStockProducts: readonly StockAlertProduct[] = [
  // Priority 1 — Out of Stock (2)
  {
    sku: "AP-1004",
    name: "Refrigerator Compressor",
    photo: 3,
    stock: { mode: "counted", qty: 0, lowStockThreshold: 2 },
  },
  {
    sku: "AP-1011",
    name: "Condenser Fan Motor",
    photo: 10,
    stock: { mode: "counted", qty: 0, lowStockThreshold: 3 },
  },

  // Priority 2 — Very Low (1)
  {
    sku: "AP-1012",
    name: "Gas Stove Control Knob",
    photo: 11,
    stock: { mode: "manual", level: "Very Low" },
  },

  // Priority 3 — Low Stock / at or below per-product threshold (5)
  {
    sku: "AP-1016",
    name: "Gas Lighter",
    photo: 15,
    stock: { mode: "counted", qty: 1, lowStockThreshold: 3 },
  },
  {
    sku: "AP-1002",
    name: "Pressure Cooker Gasket 5L",
    photo: 1,
    stock: { mode: "counted", qty: 2, lowStockThreshold: 5 },
  },
  {
    sku: "AP-1007",
    name: "Refrigerator Thermostat",
    photo: 6,
    stock: { mode: "counted", qty: 3, lowStockThreshold: 5 },
  },
  {
    sku: "AP-1013",
    name: "Cooker Safety Valve",
    photo: 12,
    stock: { mode: "counted", qty: 4, lowStockThreshold: 5 },
  },
  {
    sku: "AP-1014",
    name: "Washing Machine Drain Hose",
    photo: 13,
    stock: { mode: "manual", level: "Low" },
  },

  // Non-alert healthy items (excluded from alerts)
  {
    sku: "AP-1001",
    name: "Brass Burner – Large",
    photo: 0,
    stock: { mode: "counted", qty: 24, lowStockThreshold: 5 },
  },
  {
    sku: "AP-1003",
    name: "Water Inlet Valve",
    photo: 2,
    stock: { mode: "counted", qty: 6, lowStockThreshold: 5 },
  },
  {
    sku: "AP-1005",
    name: "Pressure Regulator",
    photo: 4,
    stock: { mode: "manual", level: "High" },
  },
  {
    sku: "AP-1008",
    name: "Pan Support – Square",
    photo: 7,
    stock: { mode: "manual", level: "Medium" },
  },

  // Excluded unconfigured opening stock & archived product
  {
    sku: "AP-1015",
    name: "Fridge Bulb – 15W",
    photo: 14,
    stock: { mode: "counted", qty: null, lowStockThreshold: 4 },
  },
  {
    sku: "AP-1010",
    name: "Pulsator Plate",
    photo: 9,
    stock: { mode: "counted", qty: 0, lowStockThreshold: 2 },
    archived: true,
  },
] as const;

export function findSampleProductBySku(
  sku: string,
): StockAlertProduct | undefined {
  return sampleStockProducts.find(
    (p) => p.sku.toLowerCase() === sku.toLowerCase(),
  );
}
