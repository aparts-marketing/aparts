import type {
  CustomerFinancialSummary,
  CustomerRecord,
  CustomerSummaryMetrics,
  CustomerTransactionFixture,
  CustomerUserRole,
  CustomerViewItem,
} from "../types/customerTypes.ts";
import { getCustomerDisplayName } from "../utils/customerFormatters.ts";

/**
 * Pure integer-paise financial summary calculator.
 *
 * - Derives balances strictly from transaction entries (never hardcoded totals).
 * - Never offsets customer receivables against supplier payables.
 * - Enforces owner-only visibility: when role !== "owner", returns null for
 *   ALL financial fields so restricted data never leaks into UI, search, sort,
 *   filters, tooltips, or accessible labels.
 */

export function computeCustomerFinancialSummaries(
  transactions: readonly CustomerTransactionFixture[],
): Map<string, CustomerFinancialSummary> {
  const byAccount = new Map<
    string,
    {
      debits: number;
      credits: number;
      totalBilled: number;
      totalReceived: number;
      count: number;
      lastPurchaseAt: string | null;
      lastPurchaseTime: number;
    }
  >();

  for (let i = 0; i < transactions.length; i++) {
    const tx = transactions[i]!;
    let agg = byAccount.get(tx.accountId);
    if (!agg) {
      agg = {
        debits: 0,
        credits: 0,
        totalBilled: 0,
        totalReceived: 0,
        count: 0,
        lastPurchaseAt: null,
        lastPurchaseTime: -Infinity,
      };
      byAccount.set(tx.accountId, agg);
    }

    const amount = Math.max(0, Math.round(tx.amountPaise));
    agg.count += 1;

    switch (tx.kind) {
      case "opening_due":
        agg.debits += amount;
        break;
      case "sale_credit":
        agg.debits += amount;
        agg.totalBilled += amount;
        break;
      case "sale_paid":
        agg.debits += amount;
        agg.credits += amount;
        agg.totalBilled += amount;
        agg.totalReceived += amount;
        break;
      case "return_credit":
        agg.credits += amount;
        break;
      case "receipt":
        agg.credits += amount;
        agg.totalReceived += amount;
        break;
    }

    if (tx.kind === "sale_credit" || tx.kind === "sale_paid") {
      const ts = Date.parse(tx.occurredAt);
      if (!Number.isNaN(ts) && ts > agg.lastPurchaseTime) {
        agg.lastPurchaseTime = ts;
        agg.lastPurchaseAt = tx.occurredAt;
      }
    }
  }

  const summaries = new Map<string, CustomerFinancialSummary>();
  for (const [accountId, agg] of byAccount.entries()) {
    const outstandingPaise = agg.debits - agg.credits;
    const balanceStatus =
      agg.count === 0
        ? "no_transactions"
        : outstandingPaise > 0
          ? "outstanding"
          : outstandingPaise < 0
            ? "credit_review"
            : "settled";

    summaries.set(accountId, {
      accountId,
      outstandingPaise,
      totalBilledPaise: agg.totalBilled,
      totalReceivedPaise: agg.totalReceived,
      transactionCount: agg.count,
      hasTransactions: agg.count > 0,
      lastPurchaseAt: agg.lastPurchaseAt,
      balanceStatus,
    });
  }

  return summaries;
}

export function createEmptyFinancialSummary(
  accountId: string,
): CustomerFinancialSummary {
  return {
    accountId,
    outstandingPaise: 0,
    totalBilledPaise: 0,
    totalReceivedPaise: 0,
    transactionCount: 0,
    hasTransactions: false,
    lastPurchaseAt: null,
    balanceStatus: "no_transactions",
  };
}

/**
 * Projects raw CustomerRecords into role-aware CustomerViewItems.
 * Employee ("admin") projections ALWAYS carry financial: null.
 */
export function buildCustomerViewItems(
  customers: readonly CustomerRecord[],
  transactions: readonly CustomerTransactionFixture[],
  role: CustomerUserRole,
): CustomerViewItem[] {
  const isOwner = role === "owner";
  const summaries = isOwner
    ? computeCustomerFinancialSummaries(transactions)
    : null;

  return customers.map((customer) => ({
    customer,
    displayName: getCustomerDisplayName(customer),
    financial: isOwner
      ? (summaries!.get(customer.accountId) ??
        createEmptyFinancialSummary(customer.accountId))
      : null,
  }));
}

/**
 * Computes compact summary strip metrics respecting role permissions.
 * Counts active customers by default.
 */
export function computeCustomerSummaryMetrics(
  items: readonly CustomerViewItem[],
  role: CustomerUserRole,
): CustomerSummaryMetrics {
  const active = items.filter((item) => item.customer.status === "active");
  let wholesaleCustomers = 0;
  let retailCustomers = 0;
  let outstandingCount = 0;
  let totalOutstandingPaise = 0;

  for (let i = 0; i < active.length; i++) {
    const item = active[i]!;
    if (item.customer.customerType === "wholesale") {
      wholesaleCustomers += 1;
    } else {
      retailCustomers += 1;
    }
    if (
      role === "owner" &&
      item.financial &&
      item.financial.outstandingPaise > 0
    ) {
      outstandingCount += 1;
      totalOutstandingPaise += item.financial.outstandingPaise;
    }
  }

  return {
    totalCustomers: active.length,
    wholesaleCustomers,
    retailCustomers,
    customersWithOutstanding: role === "owner" ? outstandingCount : null,
    totalOutstandingPaise: role === "owner" ? totalOutstandingPaise : null,
  };
}
