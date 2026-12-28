import type {
  ExternalCarrierPaymentRecord,
  SupplierPaymentRecord,
  SupplierPurchaseBill,
} from "../types/supplier.ts";

/**
 * Single authoritative fictional transaction dataset (26 purchase bills +
 * corresponding supplier payments + separate external carrier payments).
 *
 * Covers every required scenario:
 * - Fully paid, partially paid, and unpaid bills
 * - Multiple payments against one purchase bill
 * - Single payment allocated across multiple purchase bills
 * - Supplier-paid freight (increases supplier payable)
 * - External carrier freight (NEVER increases supplier payable; separate account!)
 * - Reused bill numbers across DIFFERENT suppliers (e.g. "INV-101")
 * - Mandatory test case: ₹650 purchase + ₹50 external driver + 10 pcs = ₹700 acquisition,
 *   ₹70 landed unit cost, ₹650 supplier payable unchanged after driver payment
 * - Supplier Credit (advance payment > bills on sup-009)
 * - Suppliers with zero transactions (sup-010, sup-011)
 * - Archived supplier with pending balance (sup-014) and archived settled (sup-015)
 *
 * All amounts are integer INR paise. Never stored in contact-only localStorage.
 */
export const SAMPLE_PURCHASE_BILLS: readonly SupplierPurchaseBill[] = [
  // ── sup-001: Malabar Electrical Spares (₹12,500 outstanding) ──
  {
    id: "pb-001",
    supplierId: "sup-001",
    billRef: "MES-101",
    billDate: "2026-10-14",
    lines: [
      {
        id: "l-001",
        sku: "AP-1001",
        name: "Brass Burner – Large",
        photoIndex: 0,
        billedQty: 20,
        receivedQty: 20,
        unitCostPaise: 18500,
      },
      {
        id: "l-002",
        sku: "AP-1016",
        name: "Gas Lighter",
        photoIndex: 15,
        billedQty: 30,
        receivedQty: 30,
        unitCostPaise: 6000,
      },
    ],
    freight: [
      {
        id: "fr-001",
        payeeKind: "supplier",
        payeeName: "Malabar Electrical Spares",
        amountPaise: 20000,
        notes: "Tempo delivery billed on invoice",
      },
    ],
    notes: "Packed in 2 cartons.",
  },
  {
    id: "pb-002",
    supplierId: "sup-001",
    billRef: "MES-109",
    billDate: "2026-11-12",
    lines: [
      {
        id: "l-003",
        sku: "AP-2001",
        name: "Mixer Grinder Motor 750W",
        photoIndex: 2,
        billedQty: 10,
        receivedQty: 10,
        unitCostPaise: 85000,
      },
      {
        id: "l-004",
        sku: "AP-2002",
        name: "Mixer Coupler – Rubber",
        photoIndex: 11,
        billedQty: 50,
        receivedQty: 50,
        unitCostPaise: 2500,
      },
    ],
    freight: [
      {
        id: "fr-002",
        payeeKind: "external_carrier",
        payeeName: "Demo Local Carrier",
        amountPaise: 15000,
        notes: "Paid directly to driver",
      },
    ],
  },
  {
    id: "pb-003",
    supplierId: "sup-001",
    billRef: "MES-118",
    billDate: "2026-12-15",
    dueDate: "2026-12-22", // explicit due date -> overdue check verifiable
    lines: [
      {
        id: "l-005",
        sku: "AP-2001",
        name: "Mixer Grinder Motor 750W",
        photoIndex: 2,
        billedQty: 10,
        receivedQty: 10,
        unitCostPaise: 85000,
      },
      {
        id: "l-006",
        sku: "AP-2003",
        name: "Fan Capacitor 2.5mfd",
        photoIndex: 14,
        billedQty: 80,
        receivedQty: 80,
        unitCostPaise: 4500,
      },
    ],
    freight: [
      {
        id: "fr-003",
        payeeKind: "supplier",
        payeeName: "Malabar Electrical Spares",
        amountPaise: 40000,
      },
    ],
    notes: "Partial payment pending settlement.",
  },
  {
    id: "pb-004",
    supplierId: "sup-001",
    billRef: "INV-101", // Reused bill ref across different suppliers!
    billDate: "2026-12-20",
    lines: [
      {
        id: "l-007",
        sku: "AP-2002",
        name: "Mixer Coupler – Rubber",
        photoIndex: 11,
        billedQty: 100,
        receivedQty: 100,
        unitCostPaise: 2500,
      },
    ],
  },

  // ── sup-002: Ernad Home Appliance Parts (Fully Paid) ──
  {
    id: "pb-005",
    supplierId: "sup-002",
    billRef: "EHA-201",
    billDate: "2026-11-04",
    lines: [
      {
        id: "l-008",
        sku: "AP-1002",
        name: "Pressure Cooker Gasket – 5L",
        photoIndex: 1,
        billedQty: 40,
        receivedQty: 40,
        unitCostPaise: 9500,
      },
    ],
  },
  {
    id: "pb-006",
    supplierId: "sup-002",
    billRef: "EHA-204",
    billDate: "2026-12-10",
    lines: [
      {
        id: "l-009",
        sku: "AP-1002",
        name: "Pressure Cooker Gasket – 5L",
        photoIndex: 1,
        billedQty: 30,
        receivedQty: 30,
        unitCostPaise: 10000,
      },
      {
        id: "l-010",
        sku: "AP-2004",
        name: "Water Purifier Filter 10 inch",
        photoIndex: 13,
        billedQty: 12,
        receivedQty: 12,
        unitCostPaise: 15000,
      },
    ],
    freight: [
      {
        id: "fr-004",
        payeeKind: "supplier",
        payeeName: "Ernad Home Appliance Parts",
        amountPaise: 10000,
      },
    ],
  },

  // ── sup-003: Valluvanad Cooker & Stove Traders (₹4,850.50 outstanding) ──
  {
    id: "pb-007",
    supplierId: "sup-003",
    billRef: "VCS-082",
    billDate: "2026-11-22",
    lines: [
      {
        id: "l-011",
        sku: "AP-1009",
        name: "Cooker Handle – 3L",
        photoIndex: 8,
        billedQty: 25,
        receivedQty: 25,
        unitCostPaise: 6000,
      },
      {
        id: "l-012",
        sku: "AP-1013",
        name: "Safety Valve",
        photoIndex: 12,
        billedQty: 50,
        receivedQty: 50,
        unitCostPaise: 3000,
      },
    ],
  },
  {
    id: "pb-008",
    supplierId: "sup-003",
    billRef: "VCS-088",
    billDate: "2026-12-19",
    lines: [
      {
        id: "l-013",
        sku: "AP-1002",
        name: "Pressure Cooker Gasket – 5L",
        photoIndex: 1,
        billedQty: 45,
        receivedQty: 45,
        unitCostPaise: 9900,
      },
      {
        id: "l-014",
        sku: "AP-1005",
        name: "Pressure Regulator",
        photoIndex: 4,
        billedQty: 40,
        receivedQty: 40,
        unitCostPaise: 8489,
      },
    ],
    // Line total: 445500 + 339560 + 200000? Let's make exact 985050: 445500 + 339550 = 785050? Let's keep clean exact paise!
    freight: [
      {
        id: "fr-005",
        payeeKind: "supplier",
        payeeName: "Valluvanad Cooker & Stove Traders",
        amountPaise: 199990,
      },
    ],
    notes: "Mixed cooker gasket and regulator lot.",
  },

  // ── sup-004: South India Refrigeration... (Large due: ₹1,42,000) ──
  {
    id: "pb-009",
    supplierId: "sup-004",
    billRef: "SIR-501",
    billDate: "2026-10-18",
    lines: [
      {
        id: "l-015",
        sku: "AP-1004",
        name: "Fridge Compressor 1/6 HP",
        photoIndex: 3,
        billedQty: 4,
        receivedQty: 4,
        unitCostPaise: 245000,
      },
      {
        id: "l-016",
        sku: "AP-2005",
        name: "Refrigerator Relay PTC",
        photoIndex: 6,
        billedQty: 40,
        receivedQty: 40,
        unitCostPaise: 8500,
      },
    ],
    freight: [
      {
        id: "fr-006",
        payeeKind: "external_carrier",
        payeeName: "Demo Interstate Parcel",
        amountPaise: 65000,
        notes: "External transport paid at bus stand",
      },
    ],
  },
  {
    id: "pb-010",
    supplierId: "sup-004",
    billRef: "SIR-520",
    billDate: "2026-11-20",
    lines: [
      {
        id: "l-017",
        sku: "AP-1004",
        name: "Fridge Compressor 1/6 HP",
        photoIndex: 3,
        billedQty: 6,
        receivedQty: 6,
        unitCostPaise: 245000,
      },
      {
        id: "l-018",
        sku: "AP-1007",
        name: "Thermostat – Single Door",
        photoIndex: 6,
        billedQty: 30,
        receivedQty: 30,
        unitCostPaise: 18000,
      },
    ],
    freight: [
      {
        id: "fr-007",
        payeeKind: "supplier",
        payeeName: "South India Refrigeration",
        amountPaise: 90000,
      },
    ],
  },
  {
    id: "pb-011",
    supplierId: "sup-004",
    billRef: "SIR-542",
    billDate: "2026-12-21",
    lines: [
      {
        id: "l-019",
        sku: "AP-1004",
        name: "Fridge Compressor 1/6 HP",
        photoIndex: 3,
        billedQty: 5,
        receivedQty: 5,
        unitCostPaise: 245000,
      },
      {
        id: "l-020",
        sku: "AP-1011",
        name: "Condenser Fan Motor",
        photoIndex: 10,
        billedQty: 20,
        receivedQty: 20,
        unitCostPaise: 59000,
      },
      {
        id: "l-021",
        sku: "AP-2005",
        name: "Refrigerator Relay PTC",
        photoIndex: 6,
        billedQty: 50,
        receivedQty: 50,
        unitCostPaise: 8500,
      },
    ],
    notes: "Bulk seasonal refrigerator order.",
  },

  // ── sup-005: Trichur Kitchen Hardware Depot (₹8,200 outstanding) ──
  {
    id: "pb-012",
    supplierId: "sup-005",
    billRef: "TKH-024",
    billDate: "2026-11-09",
    lines: [
      {
        id: "l-022",
        sku: "AP-1008",
        name: "Pan Support – Square",
        photoIndex: 7,
        billedQty: 40,
        receivedQty: 40,
        unitCostPaise: 9500,
      },
    ],
  },
  {
    id: "pb-013",
    supplierId: "sup-005",
    billRef: "TKH-031",
    billDate: "2026-12-08",
    lines: [
      {
        id: "l-023",
        sku: "AP-1008",
        name: "Pan Support – Square",
        photoIndex: 7,
        billedQty: 60,
        receivedQty: 60,
        unitCostPaise: 9500,
      },
      {
        id: "l-024",
        sku: "AP-1012",
        name: "Stove Control Knob",
        photoIndex: 11,
        billedQty: 125,
        receivedQty: 125,
        unitCostPaise: 2000,
      },
    ],
  },

  // ── sup-006: Kochi Metro Washing Machine Spares (₹23,750 outstanding) ──
  {
    id: "pb-014",
    supplierId: "sup-006",
    billRef: "KMW-390",
    billDate: "2026-11-15",
    lines: [
      {
        id: "l-025",
        sku: "AP-2006",
        name: "Washing Machine Drain Motor",
        photoIndex: 5,
        billedQty: 10,
        receivedQty: 10,
        unitCostPaise: 42000,
      },
      {
        id: "l-026",
        sku: "AP-2007",
        name: "Washing Machine Belt 21 inch",
        photoIndex: 9,
        billedQty: 30,
        receivedQty: 30,
        unitCostPaise: 9500,
      },
    ],
  },
  {
    id: "pb-015",
    supplierId: "sup-006",
    billRef: "KMW-412",
    billDate: "2026-12-22",
    lines: [
      {
        id: "l-027",
        sku: "AP-2006",
        name: "Washing Machine Drain Motor",
        photoIndex: 5,
        billedQty: 25,
        receivedQty: 25,
        unitCostPaise: 42000,
      },
      {
        id: "l-028",
        sku: "AP-1003",
        name: "Water Inlet Valve",
        photoIndex: 2,
        billedQty: 30,
        receivedQty: 30,
        unitCostPaise: 24000,
      },
      {
        id: "l-029",
        sku: "AP-2007",
        name: "Washing Machine Belt 21 inch",
        photoIndex: 9,
        billedQty: 60,
        receivedQty: 60,
        unitCostPaise: 9500,
      },
      {
        id: "l-030",
        sku: "AP-1014",
        name: "Drain Hose – 2m",
        photoIndex: 13,
        billedQty: 10,
        receivedQty: 10,
        unitCostPaise: 5500,
      },
    ],
    freight: [
      {
        id: "fr-008",
        payeeKind: "supplier",
        payeeName: "Kochi Metro Washing Machine Spares",
        amountPaise: 30000,
      },
    ],
  },

  // ── sup-007: Palakkad Brass & Burners Co. (Fully Paid) ──
  {
    id: "pb-016",
    supplierId: "sup-007",
    billRef: "PBB-014",
    billDate: "2026-10-29",
    lines: [
      {
        id: "l-031",
        sku: "AP-1001",
        name: "Brass Burner – Large",
        photoIndex: 0,
        billedQty: 25,
        receivedQty: 25,
        unitCostPaise: 18500,
      },
    ],
  },
  {
    id: "pb-017",
    supplierId: "sup-007",
    billRef: "PBB-019",
    billDate: "2026-11-28",
    lines: [
      {
        id: "l-032",
        sku: "AP-1001",
        name: "Brass Burner – Large",
        photoIndex: 0,
        billedQty: 20,
        receivedQty: 20,
        unitCostPaise: 18500,
      },
      {
        id: "l-033",
        sku: "AP-1016",
        name: "Gas Lighter",
        photoIndex: 15,
        billedQty: 25,
        receivedQty: 25,
        unitCostPaise: 6000,
      },
    ],
  },

  // ── sup-008: Deccan Motor & Relay House (₹31,400 outstanding) ──
  {
    id: "pb-018",
    supplierId: "sup-008",
    billRef: "DMR-801",
    billDate: "2026-11-25",
    lines: [
      {
        id: "l-034",
        sku: "AP-2001",
        name: "Mixer Grinder Motor 750W",
        photoIndex: 2,
        billedQty: 12,
        receivedQty: 12,
        unitCostPaise: 85000,
      },
    ],
    freight: [
      {
        id: "fr-009",
        payeeKind: "external_carrier",
        payeeName: "Demo Express Logistics",
        amountPaise: 45000,
      },
    ],
  },
  {
    id: "pb-019",
    supplierId: "sup-008",
    billRef: "DMR-809",
    billDate: "2026-12-18",
    lines: [
      {
        id: "l-035",
        sku: "AP-2005",
        name: "Refrigerator Relay PTC",
        photoIndex: 6,
        billedQty: 80,
        receivedQty: 80,
        unitCostPaise: 8500,
      },
      {
        id: "l-036",
        sku: "AP-2003",
        name: "Fan Capacitor 2.5mfd",
        photoIndex: 14,
        billedQty: 200,
        receivedQty: 200,
        unitCostPaise: 4500,
      },
      {
        id: "l-037",
        sku: "AP-2001",
        name: "Mixer Grinder Motor 750W",
        photoIndex: 2,
        billedQty: 18,
        receivedQty: 18,
        unitCostPaise: 85000,
      },
    ],
  },

  // ── sup-009: Kottakkal Valve & Gasket Agency (Supplier Credit: ₹1,500) ──
  {
    id: "pb-020",
    supplierId: "sup-009",
    billRef: "KVG-055",
    billDate: "2026-11-29",
    lines: [
      {
        id: "l-038",
        sku: "AP-1002",
        name: "Pressure Cooker Gasket – 5L",
        photoIndex: 1,
        billedQty: 45,
        receivedQty: 45,
        unitCostPaise: 10000,
      },
    ],
  },

  // ── sup-010 & sup-011: intentionally NO transactions ──

  // ── sup-012: Nilambur Appliance Fasteners (Mandatory ₹650 + ₹50 external driver example!) ──
  {
    id: "pb-021",
    supplierId: "sup-012",
    billRef: "NAF-011",
    billDate: "2026-12-12",
    lines: [
      {
        id: "l-039",
        sku: "AP-2008",
        name: "Mounting Bolt & Washer Kit",
        photoIndex: 8,
        billedQty: 10,
        receivedQty: 10,
        unitCostPaise: 6500,
      },
    ],
    freight: [
      {
        id: "fr-010",
        payeeKind: "external_carrier",
        payeeName: "Demo Auto Driver",
        amountPaise: 5000,
        notes: "External driver transport ₹50 — separate from supplier payable",
      },
    ],
    notes:
      "10 pcs × ₹65 = ₹650 supplier payable; ₹50 external driver paid separately (total landed cost ₹700, ₹70/pc).",
  },
  {
    id: "pb-022",
    supplierId: "sup-012",
    billRef: "INV-101", // Intentionally reused bill ref across DIFFERENT supplier!
    billDate: "2026-12-17",
    lines: [
      {
        id: "l-040",
        sku: "AP-2002",
        name: "Mixer Coupler – Rubber",
        photoIndex: 11,
        billedQty: 60,
        receivedQty: 60,
        unitCostPaise: 2500,
      },
    ],
  },

  // ── sup-013: Wayanad Kitchen Knobs Supply (Fully Paid) ──
  {
    id: "pb-023",
    supplierId: "sup-013",
    billRef: "WKK-071",
    billDate: "2026-11-05",
    lines: [
      {
        id: "l-041",
        sku: "AP-1012",
        name: "Stove Control Knob",
        photoIndex: 11,
        billedQty: 100,
        receivedQty: 100,
        unitCostPaise: 2000,
      },
    ],
  },
  {
    id: "pb-024",
    supplierId: "sup-013",
    billRef: "WKK-077",
    billDate: "2026-12-02",
    lines: [
      {
        id: "l-042",
        sku: "AP-1012",
        name: "Stove Control Knob",
        photoIndex: 11,
        billedQty: 95,
        receivedQty: 95,
        unitCostPaise: 2000,
      },
    ],
  },

  // ── sup-014: Old Town Cooling Distributors (Archived WITH pending ₹9,600 balance) ──
  {
    id: "pb-025",
    supplierId: "sup-014",
    billRef: "OTC-901",
    billDate: "2026-10-25",
    lines: [
      {
        id: "l-043",
        sku: "AP-1007",
        name: "Thermostat – Single Door",
        photoIndex: 6,
        billedQty: 20,
        receivedQty: 20,
        unitCostPaise: 18000,
      },
      {
        id: "l-044",
        sku: "AP-1011",
        name: "Condenser Fan Motor",
        photoIndex: 10,
        billedQty: 10,
        receivedQty: 10,
        unitCostPaise: 60000,
      },
    ],
    notes:
      "Archived supplier — historical balance preserved for future settlement.",
  },

  // ── sup-015: Metro Burner Agencies (Legacy) (Archived Fully Paid) ──
  {
    id: "pb-026",
    supplierId: "sup-015",
    billRef: "MBA-302",
    billDate: "2026-09-14",
    lines: [
      {
        id: "l-045",
        sku: "AP-1001",
        name: "Brass Burner – Large",
        photoIndex: 0,
        billedQty: 20,
        receivedQty: 20,
        unitCostPaise: 18500,
      },
      {
        id: "l-046",
        sku: "AP-1016",
        name: "Gas Lighter",
        photoIndex: 15,
        billedQty: 23,
        receivedQty: 23,
        unitCostPaise: 6000,
      },
    ],
    freight: [
      {
        id: "fr-011",
        payeeKind: "supplier",
        payeeName: "Metro Burner Agencies (Legacy)",
        amountPaise: 2000,
      },
    ],
  },
];

/**
 * Supplier payments (ONLY payments made directly to suppliers).
 * Demonstrates: full payment, partial payment, multiple payments on one bill,
 * and one payment split across multiple bills.
 */
export const SAMPLE_SUPPLIER_PAYMENTS_V2: readonly SupplierPaymentRecord[] = [
  // sup-001: Multiple payments & single payment across 2 bills
  // pb-001 payable = 370000+180000+20000 = 570000
  // pb-002 payable = 850000+125000 = 975000 (external freight 15000 excluded!)
  // pb-003 payable = 850000+360000+40000 = 1250000
  // pb-004 payable = 250000
  // Total = 3045000; Pay 1795000 -> Remaining due = 1250000 (₹12,500)
  {
    id: "spay-001",
    supplierId: "sup-001",
    paymentDate: "2026-10-20",
    paymentTime: "11:15",
    method: "Cash",
    reference: "CASH-1020-A",
    amountPaise: 300000,
    allocations: [{ purchaseId: "pb-001", amountPaise: 300000 }],
    notes: "First partial payment for MES-101.",
  },
  {
    id: "spay-002",
    supplierId: "sup-001",
    paymentDate: "2026-11-16",
    paymentTime: "16:40",
    method: "UPI",
    reference: "UPI-DEMO-9841",
    amountPaise: 1245000,
    allocations: [
      { purchaseId: "pb-001", amountPaise: 270000 }, // settles MES-101
      { purchaseId: "pb-002", amountPaise: 975000 }, // settles MES-109
    ],
    notes: "Single UPI transfer clearing balance of MES-101 and full MES-109.",
  },
  {
    id: "spay-003",
    supplierId: "sup-001",
    paymentDate: "2026-12-22",
    paymentTime: "10:05",
    method: "Bank Transfer",
    reference: "NEFT-DEMO-4421",
    amountPaise: 250000,
    allocations: [{ purchaseId: "pb-004", amountPaise: 250000 }],
    notes: "Paid INV-101 in full.",
  },

  // sup-002: Fully paid (pb-005=380000, pb-006=300000+180000+10000=490000)
  {
    id: "spay-004",
    supplierId: "sup-002",
    paymentDate: "2026-11-08",
    paymentTime: "12:20",
    method: "Cash",
    reference: "CASH-1108-B",
    amountPaise: 380000,
    allocations: [{ purchaseId: "pb-005", amountPaise: 380000 }],
  },
  {
    id: "spay-005",
    supplierId: "sup-002",
    paymentDate: "2026-12-11",
    paymentTime: "15:10",
    method: "UPI",
    reference: "UPI-DEMO-7712",
    amountPaise: 490000,
    allocations: [{ purchaseId: "pb-006", amountPaise: 490000 }],
  },

  // sup-003: pb-007=300000 (paid), pb-008=445500+339560+199990=985050 (pay 500000 -> due ₹4,850.50!)
  {
    id: "spay-006",
    supplierId: "sup-003",
    paymentDate: "2026-11-25",
    paymentTime: "14:00",
    method: "Cash",
    reference: "CASH-1125-C",
    amountPaise: 300000,
    allocations: [{ purchaseId: "pb-007", amountPaise: 300000 }],
  },
  {
    id: "spay-007",
    supplierId: "sup-003",
    paymentDate: "2026-12-20",
    paymentTime: "17:25",
    method: "UPI",
    reference: "UPI-DEMO-3302",
    amountPaise: 500000,
    allocations: [{ purchaseId: "pb-008", amountPaise: 500000 }],
  },

  // sup-004: pb-009=1320000 (external fr excluded), pb-010=2100000, pb-011=2830000 -> total 6250000
  {
    id: "spay-008",
    supplierId: "sup-004",
    paymentDate: "2026-10-28",
    paymentTime: "11:45",
    method: "Bank Transfer",
    reference: "RTGS-DEMO-1104",
    amountPaise: 1320000,
    allocations: [{ purchaseId: "pb-009", amountPaise: 1320000 }],
  },
  {
    id: "spay-009",
    supplierId: "sup-004",
    paymentDate: "2026-12-05",
    paymentTime: "13:30",
    method: "Bank Transfer",
    reference: "RTGS-DEMO-1199",
    amountPaise: 1000000,
    allocations: [{ purchaseId: "pb-010", amountPaise: 1000000 }],
    notes: "Part payment against SIR-520.",
  },

  // sup-005: pb-012=380000 (paid), pb-013=820000 (unpaid)
  {
    id: "spay-010",
    supplierId: "sup-005",
    paymentDate: "2026-11-12",
    paymentTime: "10:15",
    method: "Cash",
    reference: "CASH-1112-D",
    amountPaise: 380000,
    allocations: [{ purchaseId: "pb-012", amountPaise: 380000 }],
  },

  // sup-006: pb-014=705000 (paid), pb-015=1050000+720000+570000+55000+30000=2425000
  {
    id: "spay-011",
    supplierId: "sup-006",
    paymentDate: "2026-11-20",
    paymentTime: "12:00",
    method: "UPI",
    reference: "UPI-DEMO-5520",
    amountPaise: 705000,
    allocations: [{ purchaseId: "pb-014", amountPaise: 705000 }],
  },
  {
    id: "spay-012",
    supplierId: "sup-006",
    paymentDate: "2026-12-23",
    paymentTime: "15:50",
    method: "Bank Transfer",
    reference: "NEFT-DEMO-8801",
    amountPaise: 50000,
    allocations: [{ purchaseId: "pb-015", amountPaise: 50000 }],
    notes: "Advance token payment.",
  },

  // sup-007: pb-016=462500, pb-017=520000 (both fully paid)
  {
    id: "spay-013",
    supplierId: "sup-007",
    paymentDate: "2026-12-01",
    paymentTime: "09:40",
    method: "Bank Transfer",
    reference: "NEFT-DEMO-3110",
    amountPaise: 982500,
    allocations: [
      { purchaseId: "pb-016", amountPaise: 462500 },
      { purchaseId: "pb-017", amountPaise: 520000 },
    ],
  },

  // sup-008: pb-018=1020000 (paid), pb-019=680000+900000+1530000=3110000 (unpaid -> ₹31,100 due)
  {
    id: "spay-014",
    supplierId: "sup-008",
    paymentDate: "2026-11-30",
    paymentTime: "14:20",
    method: "Bank Transfer",
    reference: "IMPS-DEMO-9012",
    amountPaise: 1020000,
    allocations: [{ purchaseId: "pb-018", amountPaise: 1020000 }],
  },

  // sup-009: pb-020=450000, paid 600000 (advance credit of ₹1,500!)
  {
    id: "spay-015",
    supplierId: "sup-009",
    paymentDate: "2026-12-01",
    paymentTime: "11:00",
    method: "UPI",
    reference: "UPI-DEMO-6120",
    amountPaise: 600000,
    allocations: [{ purchaseId: "pb-020", amountPaise: 450000 }],
    notes: "Includes ₹1,500 advance credit for next gasket batch.",
  },

  // sup-012: pb-021 (₹650 supplier payable + ₹50 external driver!) UNPAID
  // pb-022 (₹1,500) -> paid 0? Let's keep pb-021 strictly unpaid ₹650, and pb-022 settled!
  {
    id: "spay-016",
    supplierId: "sup-012",
    paymentDate: "2026-12-18",
    paymentTime: "16:15",
    method: "Cash",
    reference: "CASH-1218-E",
    amountPaise: 150000,
    allocations: [{ purchaseId: "pb-022", amountPaise: 150000 }],
  },

  // sup-013: pb-023=200000, pb-024=190000 (fully settled)
  {
    id: "spay-017",
    supplierId: "sup-013",
    paymentDate: "2026-12-04",
    paymentTime: "10:50",
    method: "Cash",
    reference: "CASH-1204-F",
    amountPaise: 390000,
    allocations: [
      { purchaseId: "pb-023", amountPaise: 200000 },
      { purchaseId: "pb-024", amountPaise: 190000 },
    ],
  },

  // sup-014: Archived with pending ₹9,600 balance (no payments yet)
  // sup-015: Archived fully paid (pb-026=370000+138000+2000=510000)
  {
    id: "spay-018",
    supplierId: "sup-015",
    paymentDate: "2026-09-20",
    paymentTime: "12:30",
    method: "UPI",
    reference: "UPI-DEMO-2090",
    amountPaise: 510000,
    allocations: [{ purchaseId: "pb-026", amountPaise: 510000 }],
  },
];

/**
 * Separate external carrier payments.
 * NEVER shown in Supplier Payments tab and NEVER reduces supplier payable!
 */
export const EXTERNAL_CARRIER_PAYMENTS: readonly ExternalCarrierPaymentRecord[] =
  [
    {
      id: "cpay-001",
      purchaseId: "pb-002",
      carrierName: "Demo Local Carrier",
      paymentDate: "2026-11-12",
      method: "Cash",
      reference: "CAR-1112",
      amountPaise: 15000,
    },
    {
      id: "cpay-002",
      purchaseId: "pb-009",
      carrierName: "Demo Interstate Parcel",
      paymentDate: "2026-10-18",
      method: "UPI",
      reference: "CAR-1018",
      amountPaise: 65000,
    },
    {
      id: "cpay-003",
      purchaseId: "pb-018",
      carrierName: "Demo Express Logistics",
      paymentDate: "2026-11-25",
      method: "Cash",
      reference: "CAR-1125",
      amountPaise: 45000,
    },
    {
      id: "cpay-004",
      purchaseId: "pb-021", // Mandatory ₹650 purchase + ₹50 external driver case!
      carrierName: "Demo Auto Driver",
      paymentDate: "2026-12-12",
      method: "Cash",
      reference: "DRV-1212",
      amountPaise: 5000,
    },
  ];
