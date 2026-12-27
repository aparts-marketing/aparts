import type { TransactionRecord } from "./recentTransactions.ts";
import { getKolkataDateKey } from "./salesSummary.ts";

function shiftISTDateKey(referenceDate: Date, daysOffset: number): string {
  const shifted = new Date(
    referenceDate.getTime() + daysOffset * 24 * 60 * 60 * 1000,
  );
  return getKolkataDateKey(shifted);
}

/**
 * Isolated fictional preview transactions for Recent Transactions.
 *
 * - Completely separate from saved prototype records (never modifies Dexie).
 * - Dynamically stamped relative to referenceDate (today / yesterday / older)
 *   in Asia/Kolkata timezone so time labels always read naturally.
 * - Includes 6 valid completed records covering all 5 transaction types and
 *   all 3 payment statuses (Home displays latest 5; /transactions shows all 6),
 *   plus excluded draft, cancelled, duplicate, and checkout-payment records.
 */
export function createSampleRecentTransactions(
  referenceDate: Date = new Date(),
): TransactionRecord[] {
  const todayKey = shiftISTDateKey(referenceDate, 0);
  const yesterdayKey = shiftISTDateKey(referenceDate, -1);
  const threeDaysAgoKey = shiftISTDateKey(referenceDate, -3);
  const fourDaysAgoKey = shiftISTDateKey(referenceDate, -4);

  const ist = (dateKey: string, hhmm: string) => `${dateKey}T${hhmm}:00+05:30`;

  return [
    // 1. Today — Retail Sale (Paid)
    {
      id: "TX-1024",
      type: "sale",
      status: "completed",
      saleMode: "retail",
      reference: "B-1024",
      occurredAt: ist(todayKey, "10:45"),
      totalPaise: 125_000, // ₹1,250
      paidPaise: 125_000,
      paymentMethod: "Cash",
    },
    // 2. Today — Purchase (Partial)
    {
      id: "TX-PUR-308",
      type: "purchase",
      status: "completed",
      partyName: "ABC Distributors",
      reference: "PUR-308",
      occurredAt: ist(todayKey, "09:30"),
      totalPaise: 850_000, // ₹8,500
      paidPaise: 500_000, // ₹5,000 paid, ₹3,500 outstanding
      paymentMethod: "Bank Transfer",
    },
    // 3. Yesterday — Payment Received (standalone later payment against older credit)
    {
      id: "TX-REC-204",
      type: "payment_received",
      status: "completed",
      partyName: "Royal Appliances",
      reference: "REC-204",
      occurredAt: ist(yesterdayKey, "16:30"),
      totalPaise: 200_000, // ₹2,000
      paymentMethod: "UPI",
    },
    // 4. Yesterday — Wholesale Sale (Unpaid)
    {
      id: "TX-1023",
      type: "sale",
      status: "completed",
      saleMode: "wholesale",
      partyName: "Metro Home Appliances",
      reference: "B-1023",
      occurredAt: ist(yesterdayKey, "11:20"),
      totalPaise: 350_000, // ₹3,500
      paidPaise: 0,
      paymentMethod: "Credit",
    },
    // 5. Older — Payment Made (standalone supplier payment)
    {
      id: "TX-PAY-118",
      type: "payment_made",
      status: "completed",
      partyName: "Star Agencies",
      reference: "PAY-118",
      occurredAt: ist(threeDaysAgoKey, "14:15"),
      totalPaise: 500_000, // ₹5,000
      paymentMethod: "UPI",
    },
    // 6. Older — Retail Sales Return (shown on /transactions, outside top-5 Home preview)
    {
      id: "TX-RET-041",
      type: "sales_return",
      status: "completed",
      saleMode: "retail",
      reference: "RET-041",
      occurredAt: ist(fourDaysAgoKey, "17:10"),
      totalPaise: 35_000, // ₹350
      paymentMethod: "Cash",
    },

    // Excluded records (verified filtered out by getRecentTransactions):
    {
      id: "TX-1025-DRAFT",
      type: "sale",
      status: "draft",
      saleMode: "retail",
      reference: "B-1025",
      occurredAt: ist(todayKey, "11:15"),
      totalPaise: 95_000,
      paidPaise: 0,
    },
    {
      id: "TX-1022-CANCEL",
      type: "sale",
      status: "cancelled",
      saleMode: "wholesale",
      partyName: "Cancelled Buyer",
      reference: "B-1022",
      occurredAt: ist(todayKey, "11:05"),
      totalPaise: 410_000,
      paidPaise: 410_000,
    },
    {
      id: "TX-1024-CHK-PAY",
      type: "payment_received",
      status: "completed",
      reference: "B-1024",
      occurredAt: ist(todayKey, "10:45"),
      totalPaise: 125_000,
      paymentMethod: "Cash",
      isCheckoutPayment: true,
    },
    // Duplicate id ignored:
    {
      id: "TX-1024",
      type: "sale",
      status: "completed",
      saleMode: "retail",
      reference: "B-1024",
      occurredAt: ist(todayKey, "10:45"),
      totalPaise: 125_000,
      paidPaise: 125_000,
    },
  ];
}
