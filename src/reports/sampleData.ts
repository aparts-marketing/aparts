import { addDays } from "./dateUtils.ts";
import type {
  ReportCarrierPayment,
  ReportCustomerCollection,
  ReportOtherCashMovement,
  ReportProductCatalogItem,
  ReportPurchaseBill,
  ReportPurchaseReturn,
  ReportSaleInvoice,
  ReportSaleLine,
  ReportSalesReturn,
  ReportsDataset,
  ReportSupplierPayment,
} from "./types.ts";

/**
 * Deterministic 95-day fictional DEMO dataset in integer INR paise.
 * Covers:
 * - Retail & wholesale sales
 * - Cash, UPI, Credit, Partial, and Mixed payments (with change returned tracked separately)
 * - Item/bill discounts & sales returns (preserving historical unit costs)
 * - Customer credit collections (separate from new sales!)
 * - Purchases with supplier freight vs external carrier freight separated
 * - Purchase returns, supplier payments, carrier payments, other cash movements
 * - Products with KNOWN historical cost AND UNKNOWN (`null`) cost
 * - Slow-moving product (zero sales in recent window)
 * - Days with zero transactions
 */
export const DEMO_REFERENCE_TODAY = "2026-12-28";

interface SampleProductSeed extends ReportProductCatalogItem {
  retailPaise: number;
  wholesalePaise: number;
  /** Historical unit cost in paise; null intentionally models missing cost coverage. */
  historicalCostPaise: number | null;
}

const CATALOG: readonly SampleProductSeed[] = [
  {
    sku: "AP-1001",
    name: "Brass Gas Stove Burner – Large",
    category: "Gas Stove",
    unit: "pc",
    retailPaise: 28000,
    wholesalePaise: 22000,
    historicalCostPaise: 17000,
  },
  {
    sku: "AP-1002",
    name: "Pressure Cooker Gasket 5L",
    category: "Pressure Cooker",
    unit: "pc",
    retailPaise: 12000,
    wholesalePaise: 9500,
    historicalCostPaise: 6800,
  },
  {
    sku: "AP-1003",
    name: "WM Inlet Valve – Single Port",
    category: "Washing Machine",
    unit: "pc",
    retailPaise: 35000,
    wholesalePaise: 29000,
    historicalCostPaise: 22500,
  },
  {
    sku: "AP-1004",
    name: "Refrigerator Compressor",
    category: "Refrigerator",
    unit: "pc",
    retailPaise: 320000,
    wholesalePaise: 280000,
    historicalCostPaise: 235000,
  },
  {
    sku: "AP-1005",
    name: "Pressure Cooker Handle Set",
    category: "Pressure Cooker",
    unit: "pc",
    retailPaise: 14000,
    wholesalePaise: 11200,
    historicalCostPaise: 8200,
  },
  {
    sku: "AP-1006",
    name: "WM Drain Pump Motor",
    category: "Washing Machine",
    unit: "pc",
    retailPaise: 65000,
    wholesalePaise: 52000,
    historicalCostPaise: 41000,
  },
  {
    sku: "AP-1007",
    name: "Refrigerator Thermostat Capillary",
    category: "Refrigerator",
    unit: "pc",
    retailPaise: 27500,
    wholesalePaise: 22000,
    historicalCostPaise: 16500,
  },
  {
    sku: "AP-1008",
    name: "Gas Stove Control Knob Set",
    category: "Gas Stove",
    unit: "pc",
    retailPaise: 16000,
    wholesalePaise: 12500,
    historicalCostPaise: null, // Intentionally missing historical cost!
  },
  {
    sku: "AP-1010",
    name: "WM Drive Belt 1200mm",
    category: "Washing Machine",
    unit: "pc",
    retailPaise: 21000,
    wholesalePaise: 16500,
    historicalCostPaise: 11800,
  },
  {
    sku: "AP-1011",
    name: "Refrigerator Relay PTC",
    category: "Refrigerator",
    unit: "pc",
    retailPaise: 18500,
    wholesalePaise: 14500,
    historicalCostPaise: null, // Intentionally missing historical cost!
  },
  {
    sku: "AP-1013",
    name: "Pressure Cooker Safety Valve",
    category: "Pressure Cooker",
    unit: "pc",
    retailPaise: 8500,
    wholesalePaise: 6500,
    historicalCostPaise: 4200,
  },
  {
    sku: "AP-1016",
    name: "Gas Pipe Connector 1/2 inch",
    category: "Others",
    unit: "pc",
    retailPaise: 9500,
    wholesalePaise: 7500,
    historicalCostPaise: 5100,
  },
];

const CUSTOMERS = [
  { id: "cust-w1", name: "Malabar Home Care", mode: "wholesale" as const },
  {
    id: "cust-w2",
    name: "Ernad Appliance Service",
    mode: "wholesale" as const,
  },
  { id: "cust-w3", name: "Calicut Spare Hub", mode: "wholesale" as const },
  { id: "cust-r1", name: "Demo Retail Buyer A", mode: "retail" as const },
  { id: "cust-r2", name: "Demo Retail Buyer B", mode: "retail" as const },
  { id: "walk-in", name: "Walk-in Customer", mode: "retail" as const },
];

const STAFF = [
  { id: "owner-1", name: "Owner" },
  { id: "staff-1", name: "Staff A" },
  { id: "staff-2", name: "Staff B" },
];

const SUPPLIERS = [
  { id: "sup-1", name: "Malabar Electrical Spares" },
  { id: "sup-2", name: "Kochi Appliance Distributors" },
  { id: "sup-3", name: "Thrissur Metal Works" },
  { id: "sup-4", name: "Kozhikode Cooling Parts" },
];

/** Simple deterministic integer hash for reproducible sample data */
function hashInt(seed: number): number {
  let x = (seed ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

export function buildDemoReportsDataset(
  referenceToday: string = DEMO_REFERENCE_TODAY,
): ReportsDataset {
  const TOTAL_DAYS = 95;
  const startDate = addDays(referenceToday, -(TOTAL_DAYS - 1));

  const sales: ReportSaleInvoice[] = [];
  const salesReturns: ReportSalesReturn[] = [];
  const customerCollections: ReportCustomerCollection[] = [];
  const purchases: ReportPurchaseBill[] = [];
  const purchaseReturns: ReportPurchaseReturn[] = [];
  const supplierPayments: ReportSupplierPayment[] = [];
  const carrierPayments: ReportCarrierPayment[] = [];
  const otherCashMovements: ReportOtherCashMovement[] = [];

  let invSeq = 1;
  let retSeq = 1;
  let colSeq = 1;
  let purSeq = 1;
  let pRetSeq = 1;
  let paySeq = 1;
  let carSeq = 1;
  let othSeq = 1;

  for (let dayIdx = 0; dayIdx < TOTAL_DAYS; dayIdx += 1) {
    const date = addDays(startDate, dayIdx);
    const h = hashInt(dayIdx + 17);

    // Ensure realistic zero-transaction days (e.g., some Sundays) — never on today/yesterday
    const isZeroDay =
      dayIdx < TOTAL_DAYS - 2 && dayIdx % 11 === 4 && dayIdx !== 0;
    if (isZeroDay) continue;

    // 1. Sales invoices (2–4 per active day; 3 on today for rich daily snapshot)
    const billCount =
      dayIdx === TOTAL_DAYS - 1
        ? 3
        : dayIdx === TOTAL_DAYS - 2
          ? 2
          : 1 + (h % 3);

    for (let b = 0; b < billCount; b += 1) {
      const hb = hashInt(dayIdx * 31 + b * 13 + 7);
      const cust = CUSTOMERS[(hb + b) % CUSTOMERS.length]!;
      const staff = STAFF[(hb + b) % STAFF.length]!;
      const lineCount = 1 + (hb % 3);
      const lines: ReportSaleLine[] = [];
      let grossTotalPaise = 0;
      let discountTotalPaise = 0;

      for (let l = 0; l < lineCount; l += 1) {
        const hl = hashInt(dayIdx * 97 + b * 29 + l * 11);
        // Keep AP-1016 slow-moving (never sold in last 45 days)
        const pool = dayIdx > TOTAL_DAYS - 45 ? CATALOG.slice(0, 11) : CATALOG;
        const prod = pool[hl % pool.length]!;
        const qty = cust.mode === "wholesale" ? 2 + (hl % 5) : 1 + (hl % 2);
        const unitPrice =
          cust.mode === "wholesale" ? prod.wholesalePaise : prod.retailPaise;
        const gross = qty * unitPrice;
        // Occasional small discount (integer paise)
        const disc =
          hl % 4 === 0 ? Math.min(Math.round(gross * 0.05), 5000) : 0;
        const net = gross - disc;
        grossTotalPaise += gross;
        discountTotalPaise += disc;

        // Slight historical cost drift for older periods to verify snapshot usage
        const costShift =
          prod.historicalCostPaise === null
            ? null
            : dayIdx < 45
              ? Math.max(100, prod.historicalCostPaise - 400)
              : prod.historicalCostPaise;

        lines.push({
          lineId: `inv-${invSeq}-l${l + 1}`,
          sku: prod.sku,
          productName: prod.name,
          category: prod.category,
          quantity: qty,
          unitPricePaise: unitPrice,
          grossPaise: gross,
          discountPaise: disc,
          netPaise: net,
          historicalUnitCostPaise: costShift,
        });
      }

      const netTotalPaise = grossTotalPaise - discountTotalPaise;
      const modePick = hb % 10;
      let paymentMethod: ReportSaleInvoice["paymentMethod"] = "cash";
      let cashTenderedPaise = 0;
      let changeReturnedPaise = 0;
      let upiReceivedAtBillingPaise = 0;
      let creditIssuedPaise = 0;

      if (cust.id === "walk-in") {
        // Walk-in never gets credit
        if (modePick < 5) {
          paymentMethod = "cash";
          // Simulate cash tendered with change returned on some bills
          changeReturnedPaise = hb % 3 === 0 ? 5000 : 0;
          cashTenderedPaise = netTotalPaise + changeReturnedPaise;
        } else if (modePick < 8) {
          paymentMethod = "upi";
          upiReceivedAtBillingPaise = netTotalPaise;
        } else {
          paymentMethod = "mixed";
          const half = Math.floor(netTotalPaise / 2);
          cashTenderedPaise = half;
          upiReceivedAtBillingPaise = netTotalPaise - half;
        }
      } else {
        if (modePick < 3) {
          paymentMethod = "cash";
          changeReturnedPaise = hb % 2 === 0 ? 10000 : 0;
          cashTenderedPaise = netTotalPaise + changeReturnedPaise;
        } else if (modePick < 6) {
          paymentMethod = "upi";
          upiReceivedAtBillingPaise = netTotalPaise;
        } else if (modePick < 8) {
          paymentMethod = "partial";
          const paid = Math.floor(netTotalPaise * 0.6);
          cashTenderedPaise = paid;
          creditIssuedPaise = netTotalPaise - paid;
        } else if (modePick === 8) {
          paymentMethod = "credit";
          creditIssuedPaise = netTotalPaise;
        } else {
          paymentMethod = "mixed";
          const half = Math.floor(netTotalPaise / 2);
          cashTenderedPaise = half;
          upiReceivedAtBillingPaise = netTotalPaise - half;
        }
      }

      const invoiceId = `sale-${invSeq}`;
      const invoiceNumber = `INV-DEMO-${String(1000 + invSeq)}`;
      sales.push({
        id: invoiceId,
        invoiceNumber,
        date,
        timestampIso: `${date}T${String(9 + ((b * 2) % 9)).padStart(2, "0")}:${String((hb % 50) + 5).padStart(2, "0")}:00+05:30`,
        priceMode: cust.mode,
        customerId: cust.id,
        customerName: cust.name,
        staffId: staff.id,
        staffName: staff.name,
        paymentMethod,
        lines,
        grossTotalPaise,
        discountTotalPaise,
        netTotalPaise,
        cashTenderedPaise,
        changeReturnedPaise,
        cashReceivedAtBillingPaise: cashTenderedPaise - changeReturnedPaise,
        upiReceivedAtBillingPaise,
        creditIssuedPaise,
      });

      // Occasional sales return (~1 in 14 invoices) linked to original cost snapshot
      if (invSeq % 14 === 5 && lines[0]) {
        const retLine = lines[0];
        const retQty = 1;
        const unitNet = Math.round(retLine.netPaise / retLine.quantity);
        salesReturns.push({
          id: `sret-${retSeq}`,
          returnNumber: `SR-${String(100 + retSeq)}`,
          invoiceId,
          invoiceNumber,
          date: dayIdx < TOTAL_DAYS - 1 ? addDays(date, 1) : date,
          customerId: cust.id,
          customerName: cust.name,
          refundMethod:
            paymentMethod === "credit"
              ? "credit_adjustment"
              : paymentMethod === "upi"
                ? "upi"
                : "cash",
          amountPaise: unitNet,
          lines: [
            {
              sku: retLine.sku,
              productName: retLine.productName,
              category: retLine.category,
              quantity: retQty,
              amountPaise: unitNet,
              historicalUnitCostPaise: retLine.historicalUnitCostPaise,
            },
          ],
        });
        retSeq += 1;
      }

      invSeq += 1;
    }

    // 2. Previous customer credit collections (every ~4 days)
    if (dayIdx % 4 === 1 || dayIdx === TOTAL_DAYS - 1) {
      const cust = CUSTOMERS[dayIdx % 3]!;
      const method = dayIdx % 2 === 0 ? "upi" : "cash";
      customerCollections.push({
        id: `col-${colSeq}`,
        receiptNumber: `RC-${String(300 + colSeq)}`,
        date,
        customerId: cust.id,
        customerName: cust.name,
        method,
        amountPaise: 150000 + (h % 3) * 50000,
        reference: method === "upi" ? `UTR${4000 + colSeq}` : undefined,
      });
      colSeq += 1;
    }

    // 3. Supplier purchases (every ~6 days + today for visible dashboard comparison)
    if (dayIdx % 6 === 2 || dayIdx === TOTAL_DAYS - 1) {
      const sup = SUPPLIERS[purSeq % SUPPLIERS.length]!;
      const p1 = CATALOG[(h + 1) % 7]!;
      const p2 = CATALOG[(h + 4) % 10]!;
      const qty1 = 8 + (h % 6);
      const qty2 = 5 + (h % 4);
      const rec1 = dayIdx === TOTAL_DAYS - 1 ? qty1 - 2 : qty1; // Partial receipt demo
      const cost1 = p1.historicalCostPaise ?? 10000;
      const cost2 = p2.historicalCostPaise ?? 11000;
      const sub1 = qty1 * cost1;
      const sub2 = qty2 * cost2;
      const productSubtotalPaise = sub1 + sub2;
      // Alternate supplier-billed freight vs external carrier freight
      const isExternalCarrier = purSeq % 2 === 0;
      const supplierFreightPaise = isExternalCarrier ? 0 : 40000;
      const externalCarrierFreightPaise = isExternalCarrier ? 35000 : 0;
      const supplierPayablePaise = productSubtotalPaise + supplierFreightPaise;

      const purchaseId = `pur-${purSeq}`;
      purchases.push({
        id: purchaseId,
        billNumber: `SUP-${String(500 + purSeq)}`,
        date,
        supplierId: sup.id,
        supplierName: sup.name,
        items: [
          {
            sku: p1.sku,
            productName: p1.name,
            category: p1.category,
            billedQty: qty1,
            receivedQty: rec1,
            unitCostPaise: cost1,
            lineSubtotalPaise: sub1,
          },
          {
            sku: p2.sku,
            productName: p2.name,
            category: p2.category,
            billedQty: qty2,
            receivedQty: qty2,
            unitCostPaise: cost2,
            lineSubtotalPaise: sub2,
          },
        ],
        productSubtotalPaise,
        supplierFreightPaise,
        externalCarrierFreightPaise,
        externalCarrierName: isExternalCarrier
          ? "Kerala Parcel Line"
          : undefined,
        supplierPayablePaise,
      });

      // Occasional purchase return
      if (purSeq % 5 === 0) {
        purchaseReturns.push({
          id: `pret-${pRetSeq}`,
          returnNumber: `PR-${String(200 + pRetSeq)}`,
          purchaseId,
          date: dayIdx < TOTAL_DAYS - 1 ? addDays(date, 1) : date,
          supplierId: sup.id,
          supplierName: sup.name,
          amountPaise: cost2,
        });
        pRetSeq += 1;
      }

      // Partial/full supplier payment
      if (purSeq % 3 !== 0) {
        supplierPayments.push({
          id: `spay-${paySeq}`,
          reference: `SP-${String(600 + paySeq)}`,
          date,
          supplierId: sup.id,
          supplierName: sup.name,
          method: paySeq % 2 === 0 ? "bank_transfer" : "upi",
          amountPaise: Math.floor(supplierPayablePaise * 0.7),
        });
        paySeq += 1;
      }

      // External carrier payment kept strictly separate from supplier payment
      if (isExternalCarrier && purSeq % 4 === 0) {
        carrierPayments.push({
          id: `cpay-${carSeq}`,
          date,
          carrierName: "Kerala Parcel Line",
          method: "cash",
          amountPaise: externalCarrierFreightPaise,
        });
        carSeq += 1;
      }

      purSeq += 1;
    }

    // 4. Occasional petty cash movement
    if (dayIdx % 18 === 3) {
      otherCashMovements.push({
        id: `oth-${othSeq}`,
        date,
        direction: "out",
        method: "cash",
        label: "Shop Packing Bags & Tape",
        amountPaise: 25000,
      });
      othSeq += 1;
    }
  }

  return {
    referenceToday,
    timezone: "Asia/Kolkata",
    isDemoData: true,
    openingBalances: {
      receivablesPaise: 850000, // ₹8,500
      supplierPayablesPaise: 1200000, // ₹12,000
      carrierPayablesPaise: 45000, // ₹450
    },
    products: CATALOG.map(({ sku, name, category, unit }) => ({
      sku,
      name,
      category,
      unit,
    })),
    sales,
    salesReturns,
    customerCollections,
    purchases,
    purchaseReturns,
    supplierPayments,
    carrierPayments,
    otherCashMovements,
  };
}

import {
  DEMO_CUSTOMER_OPENING_DUES,
  DEMO_DAILY_OPENING_CASH,
  DEMO_DAMAGED_STOCK,
  DEMO_INVENTORY_SNAPSHOT,
  DEMO_STOCK_ADJUSTMENTS,
  DEMO_SUPPLIER_OPENING_DUES,
} from "./phase162Data.ts";

export const DEMO_REPORTS_DATASET: ReportsDataset = {
  ...buildDemoReportsDataset(),
  inventorySnapshot: DEMO_INVENTORY_SNAPSHOT,
  stockAdjustments: DEMO_STOCK_ADJUSTMENTS,
  customerOpeningDues: DEMO_CUSTOMER_OPENING_DUES,
  supplierOpeningDues: DEMO_SUPPLIER_OPENING_DUES,
  damagedStock: DEMO_DAMAGED_STOCK,
  dailyOpeningCash: DEMO_DAILY_OPENING_CASH,
};
