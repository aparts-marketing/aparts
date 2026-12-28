import { addDays } from "./dateUtils.ts";
import type {
  ReportDailyOpeningCash,
  ReportDamagedStockRecord,
  ReportInventorySnapshotItem,
  ReportOpeningDueItem,
  ReportStockAdjustment,
} from "./types.ts";

const DEMO_REFERENCE_TODAY = "2026-12-28";

/**
 * Phase 16.2 deterministic demo extensions strictly aligned with DEMO_REPORTS_DATASET:
 * - customerOpeningDues sums EXACTLY to openingBalances.receivablesPaise (850000 = ₹8,500)
 * - supplierOpeningDues sums EXACTLY to openingBalances.supplierPayablesPaise (1200000 = ₹12,000)
 * - Includes negative stock, unset stock, manual status-only stock, unknown costs,
 *   unknown aging date, supplier credit, mutually exclusive damaged stock resolutions,
 *   and a day with missing opening cash.
 */
export const DEMO_INVENTORY_SNAPSHOT: readonly ReportInventorySnapshotItem[] = [
  {
    sku: "AP-1001",
    name: "Brass Gas Stove Burner – Large",
    category: "Gas Stove",
    unit: "pc",
    trackingMode: "counted",
    qty: 18,
    lowStockThreshold: 5,
    manualLevel: null,
    avgCostPaise: 17000,
    retailPricePaise: 28000,
    wholesalePricePaise: 22000,
  },
  {
    sku: "AP-1002",
    name: "Pressure Cooker Gasket 5L",
    category: "Pressure Cooker",
    unit: "pc",
    trackingMode: "counted",
    qty: 4, // Low stock (<= 10)
    lowStockThreshold: 10,
    manualLevel: null,
    avgCostPaise: 6800,
    retailPricePaise: 12000,
    wholesalePricePaise: 9500,
  },
  {
    sku: "AP-1003",
    name: "WM Inlet Valve – Single Port",
    category: "Washing Machine",
    unit: "pc",
    trackingMode: "counted",
    qty: 0, // Out of stock
    lowStockThreshold: 4,
    manualLevel: null,
    avgCostPaise: 22500,
    retailPricePaise: 35000,
    wholesalePricePaise: 29000,
  },
  {
    sku: "AP-1004",
    name: "Refrigerator Compressor",
    category: "Refrigerator",
    unit: "pc",
    trackingMode: "counted",
    qty: 2,
    lowStockThreshold: 1,
    manualLevel: null,
    avgCostPaise: 235000,
    retailPricePaise: 320000,
    wholesalePricePaise: 280000,
  },
  {
    sku: "AP-1005",
    name: "Pressure Cooker Handle Set",
    category: "Pressure Cooker",
    unit: "pc",
    trackingMode: "counted",
    qty: -2, // Negative stock requiring review!
    lowStockThreshold: 5,
    manualLevel: null,
    avgCostPaise: 8200,
    retailPricePaise: 14000,
    wholesalePricePaise: 11200,
  },
  {
    sku: "AP-1006",
    name: "WM Drain Pump Motor",
    category: "Washing Machine",
    unit: "pc",
    trackingMode: "counted",
    qty: 7,
    lowStockThreshold: 3,
    manualLevel: null,
    avgCostPaise: 41000,
    retailPricePaise: 65000,
    wholesalePricePaise: 52000,
  },
  {
    sku: "AP-1007",
    name: "Refrigerator Thermostat Capillary",
    category: "Refrigerator",
    unit: "pc",
    trackingMode: "manual", // Manual status-only — NEVER invent numeric qty!
    qty: null,
    lowStockThreshold: null,
    manualLevel: "Low",
    avgCostPaise: 16500,
    retailPricePaise: 27500,
    wholesalePricePaise: 22000,
  },
  {
    sku: "AP-1008",
    name: "Gas Stove Control Knob Set",
    category: "Gas Stove",
    unit: "pc",
    trackingMode: "counted",
    qty: 12,
    lowStockThreshold: 5,
    manualLevel: null,
    avgCostPaise: null, // Unknown cost — excluded from purchase-cost valuation!
    retailPricePaise: 16000,
    wholesalePricePaise: 12500,
  },
  {
    sku: "AP-1010",
    name: "WM Drive Belt 1200mm",
    category: "Washing Machine",
    unit: "pc",
    trackingMode: "counted",
    qty: null, // Stock not configured yet!
    lowStockThreshold: 5,
    manualLevel: null,
    avgCostPaise: 11800,
    retailPricePaise: 21000,
    wholesalePricePaise: 16500,
  },
  {
    sku: "AP-1011",
    name: "Refrigerator Relay PTC",
    category: "Refrigerator",
    unit: "pc",
    trackingMode: "manual",
    qty: null,
    lowStockThreshold: null,
    manualLevel: "High",
    avgCostPaise: null, // Unknown cost
    retailPricePaise: 18500,
    wholesalePricePaise: null, // Missing wholesale price
  },
  {
    sku: "AP-1013",
    name: "Pressure Cooker Safety Valve",
    category: "Pressure Cooker",
    unit: "pc",
    trackingMode: "manual",
    qty: null,
    lowStockThreshold: null,
    manualLevel: "Out of Stock",
    avgCostPaise: 4200,
    retailPricePaise: 8500,
    wholesalePricePaise: 6500,
  },
  {
    sku: "AP-1016",
    name: "Gas Pipe Connector 1/2 inch",
    category: "Others",
    unit: "pc",
    trackingMode: "counted",
    qty: 24, // Slow/non-moving with known value
    lowStockThreshold: 5,
    manualLevel: null,
    avgCostPaise: 5100,
    retailPricePaise: 9500,
    wholesalePricePaise: 7500,
  },
];

export const DEMO_STOCK_ADJUSTMENTS: readonly ReportStockAdjustment[] = [
  {
    id: "adj-1",
    date: addDays(DEMO_REFERENCE_TODAY, -2),
    sku: "AP-1002",
    productName: "Pressure Cooker Gasket 5L",
    kind: "reduce",
    deltaQty: -2,
    reason: "Physical count variance",
  },
  {
    id: "adj-2",
    date: addDays(DEMO_REFERENCE_TODAY, -5),
    sku: "AP-1001",
    productName: "Brass Gas Stove Burner – Large",
    kind: "add",
    deltaQty: 4,
    reason: "Found extra carton in back rack",
  },
  {
    id: "adj-3",
    date: addDays(DEMO_REFERENCE_TODAY, -12),
    sku: "AP-1016",
    productName: "Gas Pipe Connector 1/2 inch",
    kind: "opening",
    deltaQty: 24,
    reason: "Opening stock recorded",
  },
  {
    id: "adj-4",
    date: addDays(DEMO_REFERENCE_TODAY, -18),
    sku: "AP-1005",
    productName: "Pressure Cooker Handle Set",
    kind: "correction",
    deltaQty: -1,
    reason: "Audit mismatch under review",
  },
];

/** Sums EXACTLY to DEMO_REPORTS_DATASET.openingBalances.receivablesPaise (850000 = ₹8,500) */
export const DEMO_CUSTOMER_OPENING_DUES: readonly ReportOpeningDueItem[] = [
  {
    id: "cod-1",
    partyId: "cust-w1",
    partyName: "Malabar Home Care",
    date: addDays(DEMO_REFERENCE_TODAY, -110),
    label: "Opening Balance (OP-101)",
    amountPaise: 350000,
  },
  {
    id: "cod-2",
    partyId: "cust-w2",
    partyName: "Ernad Appliance Service",
    date: addDays(DEMO_REFERENCE_TODAY, -78),
    label: "Opening Balance (OP-102)",
    amountPaise: 250000,
  },
  {
    id: "cod-3",
    partyId: "cust-w3",
    partyName: "Calicut Spare Hub",
    date: null, // Unknown age demo!
    label: "Legacy Migrated Balance",
    amountPaise: 150000,
  },
  {
    id: "cod-4",
    partyId: "cust-r1",
    partyName: "Demo Retail Buyer A",
    date: addDays(DEMO_REFERENCE_TODAY, -40),
    label: "Opening Balance (OP-104)",
    amountPaise: 100000,
  },
];

/** Sums EXACTLY to DEMO_REPORTS_DATASET.openingBalances.supplierPayablesPaise (1200000 = ₹12,000) */
export const DEMO_SUPPLIER_OPENING_DUES: readonly ReportOpeningDueItem[] = [
  {
    id: "sod-1",
    partyId: "sup-1",
    partyName: "Malabar Electrical Spares",
    date: addDays(DEMO_REFERENCE_TODAY, -105),
    label: "Opening Bill (OP-S1)",
    amountPaise: 700000,
  },
  {
    id: "sod-2",
    partyId: "sup-2",
    partyName: "Kochi Appliance Distributors",
    date: addDays(DEMO_REFERENCE_TODAY, -62),
    label: "Opening Bill (OP-S2)",
    amountPaise: 450000,
  },
  {
    id: "sod-3",
    partyId: "sup-3",
    partyName: "Thrissur Metal Works",
    date: addDays(DEMO_REFERENCE_TODAY, -35),
    label: "Opening Bill (OP-S3)",
    amountPaise: 200000,
  },
  {
    id: "sod-4",
    partyId: "sup-4",
    partyName: "Kozhikode Cooling Parts",
    date: addDays(DEMO_REFERENCE_TODAY, -45),
    label: "Opening Supplier Credit",
    amountPaise: -150000, // Supplier credit (-₹1,500)!
  },
];

export const DEMO_DAMAGED_STOCK: readonly ReportDamagedStockRecord[] = [
  {
    id: "dmg-1",
    date: addDays(DEMO_REFERENCE_TODAY, -1),
    sku: "AP-1002",
    productName: "Pressure Cooker Gasket 5L",
    category: "Pressure Cooker",
    unit: "pc",
    quantity: 2,
    reason: "Cracked rubber ring on arrival",
    resolution: "pending",
    unitCostPaise: 6800,
  },
  {
    id: "dmg-2",
    date: addDays(DEMO_REFERENCE_TODAY, -3),
    sku: "AP-1006",
    productName: "WM Drain Pump Motor",
    category: "Washing Machine",
    unit: "pc",
    quantity: 1,
    reason: "Loose impeller housing",
    resolution: "repaired",
    unitCostPaise: 41000,
  },
  {
    id: "dmg-3",
    date: addDays(DEMO_REFERENCE_TODAY, -6),
    sku: "AP-1003",
    productName: "WM Inlet Valve – Single Port",
    category: "Washing Machine",
    unit: "pc",
    quantity: 2,
    reason: "Coil continuity fault",
    resolution: "returned_to_supplier",
    unitCostPaise: 22500,
  },
  {
    id: "dmg-4",
    date: addDays(DEMO_REFERENCE_TODAY, -11),
    sku: "AP-1008",
    productName: "Gas Stove Control Knob Set",
    category: "Gas Stove",
    unit: "pc",
    quantity: 3,
    reason: "Melted plastic knob",
    resolution: "disposed",
    unitCostPaise: null, // Unknown cost — excluded from loss estimate!
  },
  {
    id: "dmg-5",
    date: addDays(DEMO_REFERENCE_TODAY, -20),
    sku: "AP-1005",
    productName: "Pressure Cooker Handle Set",
    category: "Pressure Cooker",
    unit: "pc",
    quantity: 1,
    reason: "Broken bakelite lug",
    resolution: "disposed",
    unitCostPaise: 8200,
  },
];

export const DEMO_DAILY_OPENING_CASH: readonly ReportDailyOpeningCash[] = [
  { date: DEMO_REFERENCE_TODAY, openingCashPaise: 500000 }, // ₹5,000
  { date: addDays(DEMO_REFERENCE_TODAY, -1), openingCashPaise: 450000 }, // ₹4,500
  { date: addDays(DEMO_REFERENCE_TODAY, -2), openingCashPaise: null }, // Missing opening cash demo!
  { date: addDays(DEMO_REFERENCE_TODAY, -3), openingCashPaise: 400000 },
  { date: addDays(DEMO_REFERENCE_TODAY, -4), openingCashPaise: 420000 },
];
