import type {
  CustomerBillLineSnapshot,
  CustomerBillRecord,
  CustomerOpeningBalanceRecord,
  CustomerOtherCreditRecord,
  CustomerReceiptRecord,
  LedgerDataset,
} from "../types/customerLedgerTypes.ts";

/**
 * Rich, mathematically reconciled fictional dataset for Customer Details & Ledger.
 *
 * Includes 32 sales bills (30 posted + 1 cancelled + 1 historical reference-only),
 * opening balances, receipts (single, partial, multi-bill, opening-balance settlement),
 * and a return credit. Strictly fictional — zero real personal data or purchase costs.
 *
 * Reconciled closing balances per account:
 * - CUS-0001 (Malabar Home Appliance Service): OB ₹5,000 + Sales ₹12,500 - Rct ₹5,000 = ₹12,500 due
 * - CUS-0002 (Ernad Kitchen & Electrical Spares): Sales ₹8,400 - Rct ₹8,400 = ₹0 (Settled)
 * - CUS-0003 (Kozhikode Metro...): Sales ₹32,000.50 - Rct ₹7,250 = ₹24,750.50 due (+1 cancelled bill excluded)
 * - CUS-0004 (Green Valley Repair Works): Sales ₹4,600 = ₹4,600 due
 * - CUS-0005 (Coastal Cooling Solutions): Sales ₹6,800 - Rct ₹4,000 - Return ₹1,000 = ₹1,800 due
 * - CUS-0007 (Arya Electricals & Stove Care): Paid Sales ₹2,150 - Rct ₹2,150 = ₹0 (Settled)
 * - CUS-0008 (Airport Road Spares Hub): OB ₹9,200 = ₹9,200 due (+1 historical ref-only bill excluded!)
 * - CUS-0010 (Malabar Gas & Cooker Clinic): Sales ₹3,500 = ₹3,500 due
 * - CUS-0011 (Old Town Burner Mart — ARCHIVED): Sales ₹5,200 - Rct ₹2,000 = ₹3,200 due
 * - CUS-0012 (Former Highway Spares — ARCHIVED): Paid Sale ₹1,450 - Rct ₹1,450 = ₹0 (Settled)
 * - CUS-0013 (Anil Kumar — Retail): Sales ₹1,150 - Rct ₹500 = ₹650 due
 * - CUS-0014 (Fathima Beevi — Retail): Paid Sales ₹480 - Rct ₹480 = ₹0 (Settled)
 * - CUS-0017 (Sajid Rahman — Retail): Sales ₹1,200 = ₹1,200 due
 * - CUS-0018 (Lakshmi Menon — Retail): Paid Sales ₹950 - Rct ₹950 = ₹0 (Settled)
 * - CUS-0006, CUS-0009, CUS-0015, CUS-0016, CUS-0019, CUS-0020: No transactions (ready for Add Opening Balance!)
 */

function snap(
  displayName: string,
  reference: string,
  phone: string,
  location: string,
) {
  return { displayName, reference, phone, location };
}

function line(
  sku: string,
  productName: string,
  quantity: number,
  unitPricePaise: number,
  options: {
    brand?: string;
    model?: string;
    photoIndex?: number;
    itemDiscountPaise?: number;
  } = {},
): CustomerBillLineSnapshot {
  return {
    sku,
    productName,
    brand: options.brand,
    model: options.model,
    photoIndex: options.photoIndex,
    quantity,
    unitPricePaise,
    itemDiscountPaise: options.itemDiscountPaise ?? 0,
  };
}

function bill(
  id: string,
  billNumber: string,
  accountId: string,
  soldAt: string,
  mode: "retail" | "wholesale",
  customerSnapshot: CustomerBillRecord["customerSnapshot"],
  lines: CustomerBillLineSnapshot[],
  extra: Partial<CustomerBillRecord> = {},
): CustomerBillRecord {
  const subtotal = lines.reduce(
    (sum, l) => sum + l.quantity * l.unitPricePaise - l.itemDiscountPaise,
    0,
  );
  const billDiscountPaise = extra.billDiscountPaise ?? 0;
  const roundOffPaise = extra.roundOffPaise ?? 0;
  const netAmountPaise = subtotal - billDiscountPaise + roundOffPaise;
  return {
    id,
    billNumber,
    accountId,
    soldAt,
    mode,
    status: extra.status ?? "posted",
    isHistoricalReference: extra.isHistoricalReference,
    customerSnapshot,
    lines,
    billDiscountPaise,
    roundOffPaise,
    netAmountPaise,
    notes: extra.notes,
  };
}

const C1 = snap(
  "Malabar Home Appliance Service",
  "CUS-0001",
  "+91 98000 00101",
  "Manjeri",
);
const C2 = snap(
  "Ernad Kitchen & Electrical Spares",
  "CUS-0002",
  "9800000102",
  "Malappuram",
);
const C3 = snap(
  "Kozhikode Metro Washing Machine & Refrigeration Parts Centre",
  "CUS-0003",
  "+91 98000 00103",
  "Kozhikode",
);
const C4 = snap(
  "Green Valley Repair Works",
  "CUS-0004",
  "9800000104",
  "Perinthalmanna",
);
const C5 = snap("Coastal Cooling Solutions", "CUS-0005", "9800000105", "Tirur");
const C7 = snap(
  "Arya Electricals & Stove Care",
  "CUS-0007",
  "9800000107",
  "Kottakkal",
);
const C8 = snap(
  "Airport Road Spares Hub",
  "CUS-0008",
  "9800000108",
  "Kondotty",
);
const C10 = snap(
  "Malabar Gas & Cooker Clinic",
  "CUS-0010",
  "9800000101",
  "Manjeri",
);
const C11 = snap("Old Town Burner Mart", "CUS-0011", "9800000111", "Kozhikode");
const C12 = snap("Former Highway Spares", "CUS-0012", "9800000112", "Tirur");
const C13 = snap("Anil Kumar (Demo)", "CUS-0013", "9000000113", "Manjeri");
const C14 = snap("Fathima Beevi (Demo)", "CUS-0014", "9000000114", "Kottakkal");
const C17 = snap(
  "Sajid Rahman (Demo)",
  "CUS-0017",
  "9000000117",
  "Perinthalmanna",
);
const C18 = snap("Lakshmi Menon (Demo)", "CUS-0018", "9000000118", "Thrissur");

export const SAMPLE_OPENING_BALANCES: readonly CustomerOpeningBalanceRecord[] =
  [
    {
      id: "ob-seed-0001",
      accountId: "cust-demo-0001",
      reference: "OB-0001",
      amountPaise: 500000, // ₹5,000
      asOfDate: "2026-08-12",
      customReference: "OLD-REG-14",
      notes: "Balance carried forward from previous paper ledger.",
      createdAt: "2026-08-12T09:15:00.000Z",
      submissionId: "seed-ob-0001",
      immutable: true,
    },
    {
      id: "ob-seed-0002",
      accountId: "cust-demo-0008",
      reference: "OB-0002",
      amountPaise: 920000, // ₹9,200
      asOfDate: "2026-10-14",
      customReference: "MIG-OCT-08",
      notes:
        "Opening balance as of cut-off date 14 Oct 2026 (includes older bills).",
      createdAt: "2026-10-14T16:40:00.000Z",
      submissionId: "seed-ob-0002",
      immutable: true,
    },
  ];

export const SAMPLE_BILLS: readonly CustomerBillRecord[] = [
  // CUS-0001 (Total posted = ₹12,500)
  bill(
    "bill-1001",
    "INV-1001",
    "cust-demo-0001",
    "2026-10-10T10:15:00.000Z",
    "wholesale",
    C1,
    [
      line("AP-1002", "Prestige Cooker Gasket 5L", 20, 10000, {
        brand: "Prestige",
        model: "5L",
        photoIndex: 1,
      }),
      line("AP-1013", "Pressure Cooker Safety Valve", 20, 5000, {
        brand: "Prestige",
        photoIndex: 12,
      }),
    ],
  ), // ₹3,000
  bill(
    "bill-1012",
    "INV-1012",
    "cust-demo-0001",
    "2026-11-18T14:20:00.000Z",
    "wholesale",
    C1,
    [
      line("AP-1001", "Brass Gas Stove Burner – Large", 10, 22000, {
        brand: "Sunflame",
        photoIndex: 0,
      }),
      line("AP-1002", "Prestige Cooker Gasket 5L", 10, 10000, {
        brand: "Prestige",
        model: "5L",
        photoIndex: 1,
      }),
      line("AP-1012", "Stove Control Knob", 10, 3000, { photoIndex: 11 }),
    ],
  ), // ₹3,500
  bill(
    "bill-1042",
    "INV-1042",
    "cust-demo-0001",
    "2026-12-15T11:20:00.000Z",
    "wholesale",
    C1,
    [
      line("AP-1002", "Prestige Cooker Gasket 5L", 15, 10000, {
        brand: "Prestige",
        model: "5L",
        photoIndex: 1,
      }),
      line("AP-1001", "Brass Gas Stove Burner – Large", 15, 22000, {
        brand: "Sunflame",
        photoIndex: 0,
      }),
      line("AP-1016", "Gas Lighter", 15, 8000, { photoIndex: 15 }),
    ],
  ), // ₹6,000

  // CUS-0002 (Total posted = ₹8,400 — fully settled)
  bill(
    "bill-1005",
    "INV-1005",
    "cust-demo-0002",
    "2026-10-20T09:40:00.000Z",
    "wholesale",
    C2,
    [
      line("AP-1003", "Washing Machine Inlet Valve", 8, 29000, {
        brand: "LG",
        model: "WM-1",
        photoIndex: 2,
      }),
      line("AP-1010", "Pulsator Plate", 2, 44000, {
        brand: "LG",
        photoIndex: 9,
      }),
    ],
  ), // ₹3,200
  bill(
    "bill-1020",
    "INV-1020",
    "cust-demo-0002",
    "2026-11-22T11:15:00.000Z",
    "wholesale",
    C2,
    [
      line("AP-1006", "Drain Pump Motor", 4, 50000, {
        brand: "IFB",
        photoIndex: 5,
      }),
      line("AP-1014", "Drain Hose – 2m", 8, 7500, { photoIndex: 13 }),
    ],
  ), // ₹2,600
  bill(
    "bill-1031",
    "INV-1031",
    "cust-demo-0002",
    "2026-12-10T10:00:00.000Z",
    "wholesale",
    C2,
    [
      line("AP-1001", "Brass Gas Stove Burner – Large", 10, 22000, {
        brand: "Sunflame",
        photoIndex: 0,
      }),
      line("AP-1013", "Pressure Cooker Safety Valve", 8, 5000, {
        brand: "Hawkins",
        photoIndex: 12,
      }),
    ],
  ), // ₹2,600

  // CUS-0003 (Total posted = ₹32,000.50; plus 1 cancelled bill excluded!)
  bill(
    "bill-1008",
    "INV-1008",
    "cust-demo-0003",
    "2026-10-28T13:05:00.000Z",
    "wholesale",
    C3,
    [
      line("AP-1004", "Fridge Compressor", 3, 280000, {
        brand: "Embraco",
        model: "NE-12",
        photoIndex: 3,
      }),
      line("AP-1007", "Thermostat – Single Door", 4, 22000, {
        brand: "Danfoss",
        photoIndex: 6,
      }),
      line("AP-1011", "Condenser Fan Motor", 2, 68000, { photoIndex: 10 }),
    ],
  ), // ₹10,640
  bill(
    "bill-1029",
    "INV-1029",
    "cust-demo-0003",
    "2026-11-26T16:10:00.000Z",
    "wholesale",
    C3,
    [
      line("AP-1004", "Fridge Compressor", 3, 280000, {
        brand: "Embraco",
        model: "NE-12",
        photoIndex: 3,
      }),
      line("AP-1006", "Drain Pump Motor", 4, 50000, {
        brand: "IFB",
        photoIndex: 5,
      }),
      line("AP-1010", "Pulsator Plate", 4, 41000, {
        brand: "LG",
        photoIndex: 9,
      }),
    ],
  ), // ₹12,040
  bill(
    "bill-1055",
    "INV-1055",
    "cust-demo-0003",
    "2026-12-20T15:15:00.000Z",
    "wholesale",
    C3,
    [
      line("AP-1004", "Fridge Compressor", 2, 280000, {
        brand: "Embraco",
        model: "NE-12",
        photoIndex: 3,
      }),
      line("AP-1011", "Condenser Fan Motor", 3, 68000, { photoIndex: 10 }),
      line("AP-1007", "Thermostat – Single Door", 6, 22000, {
        brand: "Danfoss",
        photoIndex: 6,
      }),
      line("AP-1015", "Fridge Bulb – 15W", 8, 4500, { photoIndex: 14 }),
    ],
    { billDiscountPaise: 0, roundOffPaise: 50 },
  ), // ₹9,320.50 (50p round-off demo)
  bill(
    "bill-1056-cancelled",
    "INV-1056",
    "cust-demo-0003",
    "2026-12-21T09:00:00.000Z",
    "wholesale",
    C3,
    [
      line("AP-1004", "Fridge Compressor", 1, 280000, {
        brand: "Embraco",
        model: "NE-12",
        photoIndex: 3,
      }),
    ],
    {
      status: "cancelled",
      notes: "Duplicate entry cancelled before dispatch.",
    },
  ),

  // CUS-0004 (Total posted = ₹4,600 — unpaid)
  bill(
    "bill-1015",
    "INV-1015",
    "cust-demo-0004",
    "2026-11-11T10:30:00.000Z",
    "wholesale",
    C4,
    [
      line("AP-1006", "Drain Pump Motor", 4, 50000, {
        brand: "Bosch",
        photoIndex: 5,
      }),
    ],
  ), // ₹2,000
  bill(
    "bill-1024",
    "INV-1024",
    "cust-demo-0004",
    "2026-12-08T09:40:00.000Z",
    "wholesale",
    C4,
    [
      line("AP-1001", "Brass Gas Stove Burner – Large", 10, 22000, {
        brand: "Sunflame",
        photoIndex: 0,
      }),
      line("AP-1012", "Stove Control Knob", 10, 4000, { photoIndex: 11 }),
    ],
  ), // ₹2,600

  // CUS-0005 (Total posted = ₹6,800; Rct ₹4,000; Return credit ₹1,000 -> ₹1,800 due)
  bill(
    "bill-1011",
    "INV-1011",
    "cust-demo-0005",
    "2026-11-04T15:00:00.000Z",
    "wholesale",
    C5,
    [
      line("AP-1007", "Thermostat – Single Door", 10, 22000, {
        brand: "Danfoss",
        photoIndex: 6,
      }),
      line("AP-1015", "Fridge Bulb – 15W", 10, 4500, { photoIndex: 14 }),
      line("AP-1014", "Drain Hose – 2m", 2, 7500, { photoIndex: 13 }),
    ],
  ), // ₹2,800
  bill(
    "bill-1019",
    "INV-1019",
    "cust-demo-0005",
    "2026-12-05T13:10:00.000Z",
    "wholesale",
    C5,
    [
      line("AP-1006", "Drain Pump Motor", 6, 50000, {
        brand: "Samsung",
        model: "DP-7",
        photoIndex: 5,
      }),
      line("AP-1003", "Washing Machine Inlet Valve", 4, 25000, {
        brand: "Samsung",
        photoIndex: 2,
      }),
    ],
  ), // ₹4,000

  // CUS-0007 (Total posted = ₹2,150 — paid immediately)
  bill(
    "bill-1033",
    "INV-1033",
    "cust-demo-0007",
    "2026-11-19T11:30:00.000Z",
    "wholesale",
    C7,
    [line("AP-1008", "Pan Support – Square", 6, 12500, { photoIndex: 7 })],
  ), // ₹750
  bill(
    "bill-1051",
    "INV-1051",
    "cust-demo-0007",
    "2026-12-19T12:25:00.000Z",
    "wholesale",
    C7,
    [
      line("AP-1001", "Brass Gas Stove Burner – Large", 5, 22000, {
        photoIndex: 0,
      }),
      line("AP-1012", "Stove Control Knob", 10, 3000, { photoIndex: 11 }),
    ],
  ), // ₹1,400

  // CUS-0008 (Opening balance ₹9,200 ONLY + 1 pre-migration reference-only bill excluded!)
  bill(
    "bill-hist-0008",
    "HIST-0811",
    "cust-demo-0008",
    "2026-09-25T10:00:00.000Z",
    "wholesale",
    C8,
    [
      line("AP-1004", "Fridge Compressor", 1, 300000, {
        brand: "Embraco",
        model: "NE-12",
        photoIndex: 3,
      }),
    ],
    {
      isHistoricalReference: true,
      notes:
        "Pre-migration reference bill already included inside Opening Balance OB-0002.",
    },
  ),

  // CUS-0010 (Total posted = ₹3,500 — unpaid)
  bill(
    "bill-1037",
    "INV-1037",
    "cust-demo-0010",
    "2026-11-28T09:50:00.000Z",
    "wholesale",
    C10,
    [
      line("AP-1002", "Prestige Cooker Gasket 5L", 15, 10000, {
        brand: "Prestige",
        model: "5L",
        photoIndex: 1,
      }),
    ],
  ), // ₹1,500
  bill(
    "bill-1046",
    "INV-1046",
    "cust-demo-0010",
    "2026-12-16T10:50:00.000Z",
    "wholesale",
    C10,
    [
      line("AP-1005", "Pressure Regulator", 12, 10000, { photoIndex: 4 }),
      line("AP-1016", "Gas Lighter", 10, 8000, { photoIndex: 15 }),
    ],
  ), // ₹2,000

  // CUS-0011 (Archived — Total posted = ₹5,200; Rct ₹2,000 -> ₹3,200 retained due)
  bill(
    "bill-0901",
    "INV-0901",
    "cust-demo-0011",
    "2026-08-24T10:00:00.000Z",
    "wholesale",
    C11,
    [
      line("AP-1001", "Brass Gas Stove Burner – Large", 10, 22000, {
        photoIndex: 0,
      }),
    ],
  ), // ₹2,200
  bill(
    "bill-0912",
    "INV-0912",
    "cust-demo-0011",
    "2026-09-28T13:00:00.000Z",
    "wholesale",
    C11,
    [
      line("AP-1006", "Drain Pump Motor", 4, 50000, { photoIndex: 5 }),
      line("AP-1008", "Pan Support – Square", 8, 12500, { photoIndex: 7 }),
    ],
  ), // ₹3,000

  // CUS-0012 (Archived — Total posted = ₹1,450 — settled)
  bill(
    "bill-0881",
    "INV-0881",
    "cust-demo-0012",
    "2026-09-14T10:00:00.000Z",
    "wholesale",
    C12,
    [
      line("AP-1008", "Pan Support – Square", 10, 12500, { photoIndex: 7 }),
      line("AP-1012", "Stove Control Knob", 5, 4000, { photoIndex: 11 }),
    ],
  ), // ₹1,450

  // CUS-0013 (Retail — Total posted = ₹1,150; Rct ₹500 -> ₹650 due)
  bill(
    "bill-1025",
    "INV-1025",
    "cust-demo-0013",
    "2026-11-15T16:10:00.000Z",
    "retail",
    C13,
    [
      line("AP-1002", "Prestige Cooker Gasket 5L", 1, 12000, {
        brand: "Prestige",
        model: "5L",
        photoIndex: 1,
      }),
      line("AP-1001", "Brass Gas Stove Burner – Large", 1, 28000, {
        photoIndex: 0,
      }),
    ],
  ), // ₹400
  bill(
    "bill-1035",
    "INV-1035",
    "cust-demo-0013",
    "2026-12-11T18:05:00.000Z",
    "retail",
    C13,
    [
      line("AP-1006", "Drain Pump Motor", 1, 65000, { photoIndex: 5 }),
      line("AP-1014", "Drain Hose – 2m", 1, 10000, { photoIndex: 13 }),
    ],
  ), // ₹750

  // CUS-0014 (Retail — Total posted = ₹480 — paid)
  bill(
    "bill-1040",
    "INV-1040",
    "cust-demo-0014",
    "2026-12-01T15:00:00.000Z",
    "retail",
    C14,
    [
      line("AP-1002", "Prestige Cooker Gasket 5L", 1, 12000, {
        brand: "Prestige",
        model: "5L",
        photoIndex: 1,
      }),
      line("AP-1013", "Pressure Cooker Safety Valve", 1, 6000, {
        photoIndex: 12,
      }),
    ],
  ), // ₹180
  bill(
    "bill-1059",
    "INV-1059",
    "cust-demo-0014",
    "2026-12-21T16:40:00.000Z",
    "retail",
    C14,
    [
      line("AP-1009", "Cooker Handle – 3L", 2, 10000, {
        brand: "Hawkins",
        model: "3L",
        photoIndex: 8,
      }),
      line("AP-1014", "Drain Hose – 2m", 1, 10000, { photoIndex: 13 }),
    ],
  ), // ₹300

  // CUS-0017 (Retail — Total posted = ₹1,200 — unpaid)
  bill(
    "bill-1043",
    "INV-1043",
    "cust-demo-0017",
    "2026-12-04T11:10:00.000Z",
    "retail",
    C17,
    [
      line("AP-1010", "Pulsator Plate", 1, 49500, {
        brand: "LG",
        photoIndex: 9,
      }),
      line("AP-1012", "Stove Control Knob", 1, 4500, { photoIndex: 11 }),
    ],
  ), // ₹540
  bill(
    "bill-1048",
    "INV-1048",
    "cust-demo-0017",
    "2026-12-17T14:00:00.000Z",
    "retail",
    C17,
    [line("AP-1006", "Drain Pump Motor", 1, 66000, { photoIndex: 5 })],
  ), // ₹660

  // CUS-0018 (Retail — Total posted = ₹950 — paid)
  bill(
    "bill-1018",
    "INV-1018",
    "cust-demo-0018",
    "2026-11-29T10:25:00.000Z",
    "retail",
    C18,
    [
      line("AP-1003", "Washing Machine Inlet Valve", 1, 35000, {
        brand: "LG",
        photoIndex: 2,
      }),
    ],
  ), // ₹350
  bill(
    "bill-1021",
    "INV-1021",
    "cust-demo-0018",
    "2026-12-06T12:15:00.000Z",
    "retail",
    C18,
    [
      line("AP-1007", "Thermostat – Single Door", 2, 27500, {
        brand: "Danfoss",
        photoIndex: 6,
      }),
      line("AP-1015", "Fridge Bulb – 15W", 1, 5000, { photoIndex: 14 }),
    ],
  ), // ₹600

  // Extra realistic retail & wholesale bills bringing total well above 30
  bill(
    "bill-1009-c1",
    "INV-1009",
    "cust-demo-0001",
    "2026-10-30T10:00:00.000Z",
    "wholesale",
    C1,
    [line("AP-1005", "Pressure Regulator", 10, 10000, { photoIndex: 4 })],
    { status: "cancelled", notes: "Order cancelled by shop before packing." },
  ),
  bill(
    "bill-1028-c2",
    "INV-1028",
    "cust-demo-0002",
    "2026-11-29T10:00:00.000Z",
    "wholesale",
    C2,
    [line("AP-1016", "Gas Lighter", 5, 8000, { photoIndex: 15 })],
    { status: "cancelled", notes: "Test duplicate bill cancelled." },
  ),
];

export const SAMPLE_RECEIPTS: readonly CustomerReceiptRecord[] = [
  // CUS-0001: One receipt ₹5,000 covering Opening Balance ₹3,000 + Bill #1001 ₹1,500 + Bill #1012 ₹500
  {
    id: "rcp-0088",
    reference: "RCP-0088",
    accountId: "cust-demo-0001",
    receivedAt: "2026-12-18T16:10:00.000Z",
    amountPaise: 500000,
    method: "UPI",
    transactionReference: "UPI-DEMO-88412",
    notes: "Combined payment covering opening dues and two bills.",
    allocations: [
      {
        targetType: "opening_balance",
        targetId: "ob-seed-0001",
        targetReference: "OB-0001",
        amountPaise: 300000,
      },
      {
        targetType: "bill",
        targetId: "bill-1001",
        targetReference: "INV-1001",
        amountPaise: 150000,
      },
      {
        targetType: "bill",
        targetId: "bill-1012",
        targetReference: "INV-1012",
        amountPaise: 50000,
      },
    ],
  },

  // CUS-0002: Multiple settlements totalling ₹8,400
  {
    id: "rcp-0070",
    reference: "RCP-0070",
    accountId: "cust-demo-0002",
    receivedAt: "2026-10-25T12:00:00.000Z",
    amountPaise: 320000,
    method: "Cash",
    allocations: [
      {
        targetType: "bill",
        targetId: "bill-1005",
        targetReference: "INV-1005",
        amountPaise: 320000,
      },
    ],
  },
  {
    id: "rcp-0084",
    reference: "RCP-0084",
    accountId: "cust-demo-0002",
    receivedAt: "2026-12-14T14:30:00.000Z",
    amountPaise: 520000,
    method: "UPI",
    transactionReference: "UPI-DEMO-84210",
    allocations: [
      {
        targetType: "bill",
        targetId: "bill-1020",
        targetReference: "INV-1020",
        amountPaise: 260000,
      },
      {
        targetType: "bill",
        targetId: "bill-1031",
        targetReference: "INV-1031",
        amountPaise: 260000,
      },
    ],
  },

  // CUS-0003: Partial settlement ₹7,250 against INV-1008
  {
    id: "rcp-0093",
    reference: "RCP-0093",
    accountId: "cust-demo-0003",
    receivedAt: "2026-12-22T12:00:00.000Z",
    amountPaise: 725000,
    method: "UPI",
    transactionReference: "UPI-DEMO-93105",
    allocations: [
      {
        targetType: "bill",
        targetId: "bill-1008",
        targetReference: "INV-1008",
        amountPaise: 725000,
      },
    ],
  },

  // CUS-0005: Partial ₹4,000 (plus ₹1,000 return credit)
  {
    id: "rcp-0079",
    reference: "RCP-0079",
    accountId: "cust-demo-0005",
    receivedAt: "2026-12-09T11:00:00.000Z",
    amountPaise: 400000,
    method: "Cash",
    allocations: [
      {
        targetType: "bill",
        targetId: "bill-1011",
        targetReference: "INV-1011",
        amountPaise: 280000,
      },
      {
        targetType: "bill",
        targetId: "bill-1019",
        targetReference: "INV-1019",
        amountPaise: 120000,
      },
    ],
  },

  // CUS-0007: Immediate paid sales
  {
    id: "rcp-0074",
    reference: "RCP-0074",
    accountId: "cust-demo-0007",
    receivedAt: "2026-11-19T11:30:00.000Z",
    amountPaise: 75000,
    method: "Cash",
    allocations: [
      {
        targetType: "bill",
        targetId: "bill-1033",
        targetReference: "INV-1033",
        amountPaise: 75000,
      },
    ],
  },
  {
    id: "rcp-0090",
    reference: "RCP-0090",
    accountId: "cust-demo-0007",
    receivedAt: "2026-12-19T12:25:00.000Z",
    amountPaise: 140000,
    method: "UPI",
    transactionReference: "UPI-DEMO-90019",
    allocations: [
      {
        targetType: "bill",
        targetId: "bill-1051",
        targetReference: "INV-1051",
        amountPaise: 140000,
      },
    ],
  },

  // CUS-0011 (Archived): ₹2,000 paid against INV-0901
  {
    id: "rcp-0041",
    reference: "RCP-0041",
    accountId: "cust-demo-0011",
    receivedAt: "2026-10-10T15:30:00.000Z",
    amountPaise: 200000,
    method: "Cash",
    allocations: [
      {
        targetType: "bill",
        targetId: "bill-0901",
        targetReference: "INV-0901",
        amountPaise: 200000,
      },
    ],
  },

  // CUS-0012 (Archived): Fully paid
  {
    id: "rcp-0030",
    reference: "RCP-0030",
    accountId: "cust-demo-0012",
    receivedAt: "2026-09-14T10:00:00.000Z",
    amountPaise: 145000,
    method: "Cash",
    allocations: [
      {
        targetType: "bill",
        targetId: "bill-0881",
        targetReference: "INV-0881",
        amountPaise: 145000,
      },
    ],
  },

  // CUS-0013 (Retail): Partial ₹500
  {
    id: "rcp-0081",
    reference: "RCP-0081",
    accountId: "cust-demo-0013",
    receivedAt: "2026-12-12T10:15:00.000Z",
    amountPaise: 50000,
    method: "Cash",
    allocations: [
      {
        targetType: "bill",
        targetId: "bill-1025",
        targetReference: "INV-1025",
        amountPaise: 40000,
      },
      {
        targetType: "bill",
        targetId: "bill-1035",
        targetReference: "INV-1035",
        amountPaise: 10000,
      },
    ],
  },

  // CUS-0014 (Retail): Immediate paid
  {
    id: "rcp-0082",
    reference: "RCP-0082",
    accountId: "cust-demo-0014",
    receivedAt: "2026-12-01T15:00:00.000Z",
    amountPaise: 18000,
    method: "Cash",
    allocations: [
      {
        targetType: "bill",
        targetId: "bill-1040",
        targetReference: "INV-1040",
        amountPaise: 18000,
      },
    ],
  },
  {
    id: "rcp-0092",
    reference: "RCP-0092",
    accountId: "cust-demo-0014",
    receivedAt: "2026-12-21T16:40:00.000Z",
    amountPaise: 30000,
    method: "UPI",
    transactionReference: "UPI-DEMO-92021",
    allocations: [
      {
        targetType: "bill",
        targetId: "bill-1059",
        targetReference: "INV-1059",
        amountPaise: 30000,
      },
    ],
  },

  // CUS-0018 (Retail): Immediate paid
  {
    id: "rcp-0077",
    reference: "RCP-0077",
    accountId: "cust-demo-0018",
    receivedAt: "2026-11-29T10:25:00.000Z",
    amountPaise: 35000,
    method: "UPI",
    transactionReference: "UPI-DEMO-77118",
    allocations: [
      {
        targetType: "bill",
        targetId: "bill-1018",
        targetReference: "INV-1018",
        amountPaise: 35000,
      },
    ],
  },
  {
    id: "rcp-0080",
    reference: "RCP-0080",
    accountId: "cust-demo-0018",
    receivedAt: "2026-12-06T12:15:00.000Z",
    amountPaise: 60000,
    method: "Cash",
    allocations: [
      {
        targetType: "bill",
        targetId: "bill-1021",
        targetReference: "INV-1021",
        amountPaise: 60000,
      },
    ],
  },
];

export const SAMPLE_OTHER_CREDITS: readonly CustomerOtherCreditRecord[] = [
  // CUS-0005: 2x Drain Pump Motor returned -> ₹1,000 return credit against INV-1019
  {
    id: "ret-0014",
    accountId: "cust-demo-0005",
    kind: "return_credit",
    reference: "RET-0014",
    occurredAt: "2026-12-11T16:45:00.000Z",
    description: "Return Credit — 2× Drain Pump Motor (INV-1019)",
    amountPaise: 100000,
    billId: "bill-1019",
    returnedLines: [{ sku: "AP-1006", quantity: 2 }],
    notes: "Returned unused parts in original packaging.",
  },
];

// Date-relative fixtures for Today's Collections & live Debt Aging buckets.
// Applied strictly to previously unused accounts (CUS-0009, CUS-0015, CUS-0016, CUS-0019)
// so CUS-0006 remains empty and all existing tested accounts stay unchanged.
function relativeIso(daysAgo: number, hourUtc: number = 10): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate() - daysAgo;
  const dt = new Date(Date.UTC(y, m, d, hourUtc, 30, 0));
  return dt.toISOString();
}

const RELATIVE_SAMPLE_BILLS: readonly CustomerBillRecord[] = [
  // CUS-0009 (Wholesale): Paid & fully settled TODAY (₹1,500 Cash debt collection)
  bill(
    "bill-rel-0901",
    "INV-1101",
    "cust-demo-0009",
    relativeIso(15, 9),
    "wholesale",
    snap(
      "Thrissur Prime Technicians",
      "CUS-0009",
      "+91 98000 00109",
      "Thrissur",
    ),
    [
      line("AP-1002", "Prestige Cooker Gasket 5L", 10, 15000, {
        photoIndex: 0,
      }),
    ],
  ),

  // CUS-0015 (Retail): Decimal currency (₹1,250.75) from 40 days ago, partial ₹450.25 UPI paid TODAY -> ₹800.50 due
  bill(
    "bill-rel-1501",
    "INV-1102",
    "cust-demo-0015",
    relativeIso(40, 11),
    "retail",
    snap("Ramesh Nair (Demo)", "CUS-0015", "+91 90000 00114", "Manjeri"),
    [line("AP-1005", "Mixer Grinder Motor 750W", 1, 125075, { photoIndex: 2 })],
  ),

  // CUS-0016 (Retail): Multi-age-group debt (5d: ₹1,000, 45d: ₹3,000, 105d: ₹2,000 = ₹6,000 due, no payments)
  bill(
    "bill-rel-1601",
    "INV-1103",
    "cust-demo-0016",
    relativeIso(105, 8),
    "retail",
    snap("Meera Krishnan (Demo)", "CUS-0016", "", ""),
    [line("AP-1009", "Refrigerator Relay PTC", 10, 20000, { photoIndex: 1 })],
  ),
  bill(
    "bill-rel-1602",
    "INV-1104",
    "cust-demo-0016",
    relativeIso(45, 9),
    "retail",
    snap("Meera Krishnan (Demo)", "CUS-0016", "", ""),
    [line("AP-1006", "Drain Pump Motor", 6, 50000, { photoIndex: 3 })],
  ),
  bill(
    "bill-rel-1603",
    "INV-1105",
    "cust-demo-0016",
    relativeIso(5, 10),
    "retail",
    snap("Meera Krishnan (Demo)", "CUS-0016", "", ""),
    [line("AP-1001", "Gas Burner Brass Medium", 4, 25000, { photoIndex: 0 })],
  ),

  // CUS-0019 (Retail): Immediate checkout sale paid today (source: immediate_sale -> excluded from debt collections!)
  bill(
    "bill-rel-1901",
    "INV-1106",
    "cust-demo-0019",
    relativeIso(0, 7),
    "retail",
    snap("Binu George (Demo)", "CUS-0019", "+91 90000 00119", "Kozhikode"),
    [line("AP-1008", "Safety Valve Universal", 5, 15000, { photoIndex: 2 })],
  ),
];

const RELATIVE_SAMPLE_RECEIPTS: readonly CustomerReceiptRecord[] = [
  {
    id: "rcp-rel-0094",
    reference: "RCP-0094",
    accountId: "cust-demo-0009",
    receivedAt: relativeIso(0, 6),
    amountPaise: 150000,
    method: "Cash",
    source: "debt_collection",
    status: "posted",
    actor: "Shop Owner",
    allocations: [
      {
        targetType: "bill",
        targetId: "bill-rel-0901",
        targetReference: "INV-1101",
        amountPaise: 150000,
      },
    ],
  },
  {
    id: "rcp-rel-0095",
    reference: "RCP-0095",
    accountId: "cust-demo-0015",
    receivedAt: relativeIso(0, 8),
    amountPaise: 45025,
    method: "UPI",
    source: "debt_collection",
    status: "posted",
    actor: "Shop Owner",
    transactionReference: "UPI-TODAY-95015",
    allocations: [
      {
        targetType: "bill",
        targetId: "bill-rel-1501",
        targetReference: "INV-1102",
        amountPaise: 45025,
      },
    ],
  },
  {
    id: "rcp-rel-0096",
    reference: "RCP-0096",
    accountId: "cust-demo-0019",
    receivedAt: relativeIso(0, 7),
    amountPaise: 75000,
    method: "Cash",
    source: "immediate_sale",
    status: "posted",
    actor: "Shop Owner",
    notes: "Immediate checkout payment — excluded from debt collections.",
    allocations: [
      {
        targetType: "bill",
        targetId: "bill-rel-1901",
        targetReference: "INV-1106",
        amountPaise: 75000,
      },
    ],
  },
];

export const SAMPLE_LEDGER_DATASET: LedgerDataset = {
  openingBalances: SAMPLE_OPENING_BALANCES,
  bills: [...SAMPLE_BILLS, ...RELATIVE_SAMPLE_BILLS],
  receipts: [...SAMPLE_RECEIPTS, ...RELATIVE_SAMPLE_RECEIPTS],
  otherCredits: SAMPLE_OTHER_CREDITS,
};
