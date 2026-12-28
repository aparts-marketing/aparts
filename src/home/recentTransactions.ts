export type RecentTransactionType =
  "sale" | "purchase" | "payment_received" | "payment_made" | "sales_return";

export type TransactionRecordStatus = "completed" | "draft" | "cancelled";

export type PaymentStatus = "paid" | "partial" | "unpaid";

export interface TransactionRecord {
  id: string;
  type: RecentTransactionType;
  status: TransactionRecordStatus;
  /** True for anonymous retail sales/returns (no customer record attached). */
  saleMode?: "retail" | "wholesale";
  /** Optional customer or supplier name. */
  partyName?: string;
  /** Optional bill / voucher reference (e.g. "B-1024", "PUR-308"). */
  reference?: string;
  /** ISO 8601 timestamp when the transaction occurred. */
  occurredAt: string;
  /** Final transaction amount in integer paise. */
  totalPaise: number;
  /** Amount paid/received at checkout (relevant for sale & purchase). */
  paidPaise?: number;
  /** Credit applied by a return, separate from money received. */
  returnCreditPaise?: number;
  /** Payment method text when known (e.g. "Cash", "UPI", "Bank Transfer", "Credit"). */
  paymentMethod?: string;
  /** Marks checkout-time payments so they are never duplicated as separate rows. */
  isCheckoutPayment?: boolean;
}

export const TRANSACTION_TYPE_LABELS: Record<RecentTransactionType, string> = {
  sale: "Sale",
  purchase: "Purchase",
  payment_received: "Payment Received",
  payment_made: "Payment Made",
  sales_return: "Sales Return",
};

/**
 * Derives payment status strictly for sales and purchases.
 * Returns null for standalone payments and sales returns.
 */
export function getTransactionPaymentStatus(
  tx: TransactionRecord,
): PaymentStatus | null {
  if (tx.type !== "sale" && tx.type !== "purchase") {
    return null;
  }
  const outstanding = getTransactionOutstandingPaise(tx)!;
  if (!outstanding) return "paid";
  if (outstanding < tx.totalPaise) return "partial";
  return "unpaid";
}

/**
 * Computes unpaid balance in integer paise for sales and purchases.
 */
export function getTransactionOutstandingPaise(
  tx: TransactionRecord,
): number | null {
  if (tx.type !== "sale" && tx.type !== "purchase") return null;
  const total = Math.max(0, Math.round(tx.totalPaise));
  const paid = Math.max(0, Math.round(tx.paidPaise ?? 0));
  const credit =
    tx.type === "sale" ? Math.max(0, Math.round(tx.returnCreditPaise ?? 0)) : 0;
  return Math.max(0, total - paid - credit);
}

/**
 * Resolves the concise primary display title for a transaction row.
 */
export function getTransactionPrimaryLabel(tx: TransactionRecord): string {
  if (tx.partyName && tx.partyName.trim().length > 0) {
    return tx.partyName.trim();
  }
  if (tx.type === "sale") {
    return tx.saleMode === "wholesale" ? "Wholesale Sale" : "Retail Sale";
  }
  if (tx.type === "sales_return") {
    return tx.saleMode === "wholesale"
      ? "Wholesale Sales Return"
      : "Retail Sales Return";
  }
  return TRANSACTION_TYPE_LABELS[tx.type];
}

/**
 * Returns the concise type label shown in secondary text.
 */
export function getTransactionTypeLabel(tx: TransactionRecord): string {
  if (tx.type === "sale" && tx.saleMode === "wholesale") {
    return "Wholesale Sale";
  }
  if (tx.type === "sale" && tx.saleMode === "retail") {
    return "Retail Sale";
  }
  return TRANSACTION_TYPE_LABELS[tx.type];
}

export interface RecentTransactionsResult {
  totalCount: number;
  items: TransactionRecord[];
}

/**
 * Filters, deduplicates, and reverse-chronologically sorts completed
 * transaction records for Home Screen preview and /transactions history.
 *
 * - Excludes drafts, cancellations, and checkout payment duplicates.
 * - Deduplicates by transaction id.
 * - Sorts by actual timestamp descending across dates.
 */
export function getRecentTransactions(
  records: readonly TransactionRecord[],
  limit?: number,
): RecentTransactionsResult {
  const seenIds = new Set<string>();
  const valid: TransactionRecord[] = [];

  for (const record of records) {
    if (seenIds.has(record.id)) continue;
    seenIds.add(record.id);

    if (record.status !== "completed") continue;
    if (record.isCheckoutPayment) continue;

    const ts = new Date(record.occurredAt).getTime();
    if (Number.isNaN(ts)) continue;

    valid.push(record);
  }

  valid.sort((a, b) => {
    const diff =
      new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime();
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id, "en");
  });

  return {
    totalCount: valid.length,
    items: typeof limit === "number" ? valid.slice(0, limit) : valid,
  };
}
