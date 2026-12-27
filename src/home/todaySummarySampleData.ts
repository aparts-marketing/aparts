import {
  getKolkataDateKey,
  type SummaryTransactionRecord,
} from "./salesSummary.ts";

/**
 * Isolated fictional preview dataset for the Home Screen Today's Summary.
 *
 * - Kept completely separate from saved prototype records (never touches Dexie).
 * - Dynamically stamped to the current Asia/Kolkata date.
 * - Mixes retail and wholesale completed bills plus excluded records (draft,
 *   cancelled, purchase, older due collection, and yesterday's sale) so
 *   calculateTodaySalesSummary filters them live.
 *
 * Reconciled completed total for today (12 bills):
 *   Total Sales: ₹18,750 | Cash: ₹8,500 | UPI: ₹7,250 | Credit: ₹3,000
 */
export function createSampleTodayTransactions(
  referenceDate: Date = new Date(),
): SummaryTransactionRecord[] {
  const todayKey = getKolkataDateKey(referenceDate);
  const atIST = (hhmm: string) => `${todayKey}T${hhmm}:00+05:30`;

  const yesterdayDate = new Date(referenceDate.getTime() - 24 * 60 * 60 * 1000);
  const yesterdayKey = getKolkataDateKey(yesterdayDate);
  const yesterdayAtIST = (hhmm: string) => `${yesterdayKey}T${hhmm}:00+05:30`;

  return [
    // 4 cash bills (retail & wholesale) = ₹6,250 (625,000 paise)
    {
      id: "B-01",
      kind: "sale",
      status: "completed",
      saleType: "retail",
      occurredAt: atIST("09:10"),
      totalPaise: 85_000,
      cashReceivedPaise: 85_000,
    },
    {
      id: "B-02",
      kind: "sale",
      status: "completed",
      saleType: "retail",
      occurredAt: atIST("09:35"),
      totalPaise: 125_000,
      cashReceivedPaise: 125_000,
    },
    {
      id: "B-03",
      kind: "sale",
      status: "completed",
      saleType: "wholesale",
      occurredAt: atIST("10:05"),
      totalPaise: 245_000,
      cashReceivedPaise: 245_000,
    },
    {
      id: "B-04",
      kind: "sale",
      status: "completed",
      saleType: "retail",
      occurredAt: atIST("10:22"),
      totalPaise: 170_000,
      cashReceivedPaise: 170_000,
    },

    // 4 UPI bills (retail & wholesale) = ₹6,000 (600,000 paise)
    {
      id: "B-05",
      kind: "sale",
      status: "completed",
      saleType: "retail",
      occurredAt: atIST("10:48"),
      totalPaise: 95_000,
      upiReceivedPaise: 95_000,
    },
    {
      id: "B-06",
      kind: "sale",
      status: "completed",
      saleType: "wholesale",
      occurredAt: atIST("11:15"),
      totalPaise: 225_000,
      upiReceivedPaise: 225_000,
    },
    {
      id: "B-07",
      kind: "sale",
      status: "completed",
      saleType: "retail",
      occurredAt: atIST("11:32"),
      totalPaise: 140_000,
      upiReceivedPaise: 140_000,
    },
    {
      id: "B-08",
      kind: "sale",
      status: "completed",
      saleType: "retail",
      occurredAt: atIST("11:50"),
      totalPaise: 140_000,
      upiReceivedPaise: 140_000,
    },

    // 2 partially paid wholesale bills:
    //   B-09: ₹2,250 total (₹1,250 cash + ₹1,000 credit)
    //   B-10: ₹2,250 total (₹1,000 cash + ₹1,250 UPI) -> wait: keep Cash=8500, UPI=7250, Credit=3000!
    // Check: Cash so far = 6,250 + 1,250 + 1,000 = 8,500 ✓
    //        UPI so far  = 6,000 + 1,250 = 7,250 ✓
    //        Credit so far = 1,000
    {
      id: "B-09",
      kind: "sale",
      status: "completed",
      saleType: "wholesale",
      occurredAt: atIST("12:12"),
      totalPaise: 225_000,
      cashReceivedPaise: 125_000,
    },
    {
      id: "B-10",
      kind: "sale",
      status: "completed",
      saleType: "wholesale",
      occurredAt: atIST("12:38"),
      totalPaise: 225_000,
      cashReceivedPaise: 100_000,
      upiReceivedPaise: 125_000,
    },

    // 2 full credit wholesale/retail bills = ₹2,000 (total credit = ₹3,000) ✓
    {
      id: "B-11",
      kind: "sale",
      status: "completed",
      saleType: "wholesale",
      occurredAt: atIST("13:05"),
      totalPaise: 120_000,
    },
    {
      id: "B-12",
      kind: "sale",
      status: "completed",
      saleType: "retail",
      occurredAt: atIST("13:20"),
      totalPaise: 80_000,
    },

    // Excluded records (filtered out by calculateTodaySalesSummary):
    {
      id: "D-01",
      kind: "sale",
      status: "draft",
      saleType: "retail",
      occurredAt: atIST("13:30"),
      totalPaise: 150_000,
      cashReceivedPaise: 150_000,
    },
    {
      id: "C-01",
      kind: "sale",
      status: "cancelled",
      saleType: "wholesale",
      occurredAt: atIST("11:40"),
      totalPaise: 280_000,
      upiReceivedPaise: 280_000,
    },
    {
      id: "P-01",
      kind: "purchase",
      status: "completed",
      occurredAt: atIST("09:45"),
      totalPaise: 650_000,
      cashReceivedPaise: 650_000,
    },
    {
      id: "DC-01",
      kind: "debt_collection",
      status: "completed",
      occurredAt: atIST("10:30"),
      totalPaise: 120_000,
      cashReceivedPaise: 120_000,
    },
    {
      id: "Y-01",
      kind: "sale",
      status: "completed",
      saleType: "retail",
      occurredAt: yesterdayAtIST("19:10"),
      totalPaise: 310_000,
      cashReceivedPaise: 310_000,
    },
  ];
}
