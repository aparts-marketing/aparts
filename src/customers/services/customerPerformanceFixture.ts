import type {
  CustomerBillRecord,
  CustomerReceiptRecord,
  LedgerDataset,
} from "../types/customerLedgerTypes.ts";
import type { CustomerRecord } from "../types/customerTypes.ts";
import { normalizeIndianPhone } from "../utils/phoneValidation.ts";

/**
 * Development-only large dataset generator for performance benchmarking:
 * 1,000 customers, 5,000 sales bills, and 3,000 payment receipts.
 * NEVER imported or rendered in the default application view.
 */
export function generateLargeCustomerBenchmarkDataset(
  customerCount: number = 1000,
  billCount: number = 5000,
  receiptCount: number = 3000,
): { customers: CustomerRecord[]; dataset: LedgerDataset } {
  const towns = [
    "Manjeri",
    "Malappuram",
    "Kozhikode",
    "Perinthalmanna",
    "Tirur",
    "Nilambur",
    "Kottakkal",
    "Kondotty",
  ];
  const customers: CustomerRecord[] = [];
  for (let i = 1; i <= customerCount; i++) {
    const pad = String(i).padStart(4, "0");
    const isWholesale = i % 3 !== 0;
    const phone = `98${String(10000000 + i).slice(0, 8)}`;
    customers.push({
      partyId: `bench-party-${pad}`,
      accountId: `bench-acc-${pad}`,
      reference: `CUS-${pad}`,
      customerType: isWholesale ? "wholesale" : "retail",
      status: i % 25 === 0 ? "archived" : "active",
      shopName: isWholesale ? `Benchmark Spares ${i}` : "",
      customerName: isWholesale ? "" : `Benchmark Buyer ${i}`,
      contactPerson: isWholesale ? `Contact ${i}` : "",
      primaryPhone: phone,
      primaryPhoneNormalized: normalizeIndianPhone(phone),
      alternativePhone: "",
      alternativePhoneNormalized: "",
      location: towns[i % towns.length]!,
      address: "",
      district: "Malappuram",
      state: "Kerala",
      pinCode: "676121",
      email: "",
      notes: "",
      createdAt: "2026-01-10T09:00:00.000Z",
      updatedAt: "2026-01-10T09:00:00.000Z",
      archivedAt: i % 25 === 0 ? "2026-10-01T09:00:00.000Z" : null,
    });
  }

  const baseMs = Date.UTC(2026, 8, 1, 10, 0, 0);
  const bills: CustomerBillRecord[] = [];
  const receipts: CustomerReceiptRecord[] = [];

  for (let b = 1; b <= billCount; b++) {
    const cIdx = (b - 1) % customerCount;
    const cust = customers[cIdx]!;
    const soldAt = new Date(baseMs + (b % 115) * 86_400_000).toISOString();
    const amountPaise = 100000 + (b % 10) * 25000;
    bills.push({
      id: `bench-bill-${b}`,
      billNumber: `INV-${2000 + b}`,
      accountId: cust.accountId,
      soldAt,
      mode: cust.customerType,
      status: "posted",
      customerSnapshot: {
        displayName: cust.shopName || cust.customerName,
        reference: cust.reference,
        phone: cust.primaryPhone,
        location: cust.location,
      },
      lines: [
        {
          sku: "AP-1002",
          productName: "Prestige Cooker Gasket 5L",
          quantity: 1,
          unitPricePaise: amountPaise,
          itemDiscountPaise: 0,
        },
      ],
      billDiscountPaise: 0,
      roundOffPaise: 0,
      netAmountPaise: amountPaise,
    });
  }

  for (let r = 1; r <= receiptCount; r++) {
    const bill = bills[r - 1]!;
    const receivedAt = new Date(
      Date.parse(bill.soldAt) + 2 * 86_400_000,
    ).toISOString();
    const paid = Math.floor(bill.netAmountPaise / 2);
    receipts.push({
      id: `bench-rcp-${r}`,
      reference: `RCP-${5000 + r}`,
      accountId: bill.accountId,
      receivedAt,
      amountPaise: paid,
      method: r % 2 === 0 ? "UPI" : "Cash",
      source: "debt_collection",
      status: "posted",
      allocations: [
        {
          targetType: "bill",
          targetId: bill.id,
          targetReference: bill.billNumber,
          amountPaise: paid,
        },
      ],
    });
  }

  return {
    customers,
    dataset: {
      openingBalances: [],
      bills,
      receipts,
      otherCredits: [],
    },
  };
}
