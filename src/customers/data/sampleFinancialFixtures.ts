import type { CustomerTransactionFixture } from "../types/customerTypes.ts";

/**
 * Fictional owner-only transaction fixtures stored strictly SEPARATELY from
 * customer contact records and NEVER exposed to employee views or storage.
 *
 * Balances are ALWAYS derived dynamically from these integer-paise entries
 * (never hardcoded separately).
 *
 * Covers:
 * - Outstanding dues (including partial payments & historical opening dues)
 * - Fully settled customers
 * - Customers without any transactions (e.g. CUS-0006, CUS-0009, CUS-0015, CUS-0016, CUS-0019)
 * - Archived customer retaining outstanding balance (CUS-0011: ₹3,200)
 */
export const SAMPLE_CUSTOMER_TRANSACTIONS: readonly CustomerTransactionFixture[] =
  [
    // CUS-0001 Malabar Home Appliance Service -> Opening ₹5,000 + Credit ₹12,500 - Receipt ₹5,000 = ₹12,500 due
    {
      id: "tx-c1-1",
      accountId: "cust-demo-0001",
      kind: "opening_due",
      amountPaise: 500000,
      occurredAt: "2026-08-12T09:15:00.000Z",
      reference: "OPN-001",
    },
    {
      id: "tx-c1-2",
      accountId: "cust-demo-0001",
      kind: "sale_credit",
      amountPaise: 1250000,
      occurredAt: "2026-12-15T11:20:00.000Z",
      reference: "INV-1042",
    },
    {
      id: "tx-c1-3",
      accountId: "cust-demo-0001",
      kind: "receipt",
      amountPaise: 500000,
      occurredAt: "2026-12-18T16:10:00.000Z",
      reference: "RCT-088",
    },

    // CUS-0002 Ernad Kitchen & Electrical Spares -> Fully settled (₹8,400 billed, ₹8,400 received)
    {
      id: "tx-c2-1",
      accountId: "cust-demo-0002",
      kind: "sale_credit",
      amountPaise: 840000,
      occurredAt: "2026-12-10T10:00:00.000Z",
      reference: "INV-1031",
    },
    {
      id: "tx-c2-2",
      accountId: "cust-demo-0002",
      kind: "receipt",
      amountPaise: 840000,
      occurredAt: "2026-12-14T14:30:00.000Z",
      reference: "RCT-084",
    },

    // CUS-0003 Kozhikode Metro... -> ₹24,750.50 outstanding
    {
      id: "tx-c3-1",
      accountId: "cust-demo-0003",
      kind: "sale_credit",
      amountPaise: 3200050,
      occurredAt: "2026-12-20T15:15:00.000Z",
      reference: "INV-1055",
    },
    {
      id: "tx-c3-2",
      accountId: "cust-demo-0003",
      kind: "receipt",
      amountPaise: 725000,
      occurredAt: "2026-12-22T12:00:00.000Z",
      reference: "RCT-093",
    },

    // CUS-0004 Green Valley Repair Works -> ₹4,600 due
    {
      id: "tx-c4-1",
      accountId: "cust-demo-0004",
      kind: "sale_credit",
      amountPaise: 460000,
      occurredAt: "2026-12-08T09:40:00.000Z",
      reference: "INV-1024",
    },

    // CUS-0005 Coastal Cooling Solutions -> Return credit applied -> ₹1,800 due
    {
      id: "tx-c5-1",
      accountId: "cust-demo-0005",
      kind: "sale_credit",
      amountPaise: 680000,
      occurredAt: "2026-12-05T13:10:00.000Z",
      reference: "INV-1019",
    },
    {
      id: "tx-c5-2",
      accountId: "cust-demo-0005",
      kind: "receipt",
      amountPaise: 400000,
      occurredAt: "2026-12-09T11:00:00.000Z",
      reference: "RCT-079",
    },
    {
      id: "tx-c5-3",
      accountId: "cust-demo-0005",
      kind: "return_credit",
      amountPaise: 100000,
      occurredAt: "2026-12-11T16:45:00.000Z",
      reference: "RET-014",
    },

    // CUS-0007 Arya Electricals & Stove Care -> Paid sale (₹0 due)
    {
      id: "tx-c7-1",
      accountId: "cust-demo-0007",
      kind: "sale_paid",
      amountPaise: 215000,
      occurredAt: "2026-12-19T12:25:00.000Z",
      reference: "INV-1051",
    },

    // CUS-0008 Airport Road Spares Hub -> Opening due ₹9,200 remaining
    {
      id: "tx-c8-1",
      accountId: "cust-demo-0008",
      kind: "opening_due",
      amountPaise: 920000,
      occurredAt: "2026-10-14T16:40:00.000Z",
      reference: "OPN-004",
    },

    // CUS-0010 Malabar Gas & Cooker Clinic -> ₹3,500 due
    {
      id: "tx-c10-1",
      accountId: "cust-demo-0010",
      kind: "sale_credit",
      amountPaise: 350000,
      occurredAt: "2026-12-16T10:50:00.000Z",
      reference: "INV-1046",
    },

    // CUS-0011 Old Town Burner Mart (ARCHIVED) -> MUST RETAIN ₹3,200 due!
    {
      id: "tx-c11-1",
      accountId: "cust-demo-0011",
      kind: "sale_credit",
      amountPaise: 520000,
      occurredAt: "2026-09-28T13:00:00.000Z",
      reference: "INV-0912",
    },
    {
      id: "tx-c11-2",
      accountId: "cust-demo-0011",
      kind: "receipt",
      amountPaise: 200000,
      occurredAt: "2026-10-10T15:30:00.000Z",
      reference: "RCT-041",
    },

    // CUS-0012 Former Highway Spares (ARCHIVED) -> Settled
    {
      id: "tx-c12-1",
      accountId: "cust-demo-0012",
      kind: "sale_paid",
      amountPaise: 145000,
      occurredAt: "2026-09-14T10:00:00.000Z",
      reference: "INV-0881",
    },

    // CUS-0013 Anil Kumar (Demo) (Retail) -> Partial payment, ₹650 due
    {
      id: "tx-c13-1",
      accountId: "cust-demo-0013",
      kind: "sale_credit",
      amountPaise: 115000,
      occurredAt: "2026-12-11T18:05:00.000Z",
      reference: "INV-1035",
    },
    {
      id: "tx-c13-2",
      accountId: "cust-demo-0013",
      kind: "receipt",
      amountPaise: 50000,
      occurredAt: "2026-12-12T10:15:00.000Z",
      reference: "RCT-081",
    },

    // CUS-0014 Fathima Beevi (Demo) (Retail) -> Settled
    {
      id: "tx-c14-1",
      accountId: "cust-demo-0014",
      kind: "sale_paid",
      amountPaise: 48000,
      occurredAt: "2026-12-21T16:40:00.000Z",
      reference: "INV-1059",
    },

    // CUS-0017 Sajid Rahman (Demo) (Retail) -> ₹1,200 due
    {
      id: "tx-c17-1",
      accountId: "cust-demo-0017",
      kind: "sale_credit",
      amountPaise: 120000,
      occurredAt: "2026-12-17T14:00:00.000Z",
      reference: "INV-1048",
    },

    // CUS-0018 Lakshmi Menon (Demo) (Retail) -> Settled
    {
      id: "tx-c18-1",
      accountId: "cust-demo-0018",
      kind: "sale_paid",
      amountPaise: 95000,
      occurredAt: "2026-12-06T12:15:00.000Z",
      reference: "INV-1021",
    },
  ];
