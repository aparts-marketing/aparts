import { loadPostingStore } from "../billing/postingService";
import type { TransactionRecord } from "./recentTransactions";
import { createSampleRecentTransactions } from "./recentTransactionsSampleData";

export function readTransactions(referenceDate: Date): TransactionRecord[] {
  const posted = loadPostingStore().invoices.map((i): TransactionRecord => ({
    id: "invoice-" + i.id,
    type: "sale",
    status: "completed",
    saleMode: i.priceMode,
    reference: i.invoiceNumber,
    partyName: i.customer.name,
    occurredAt: i.createdAt,
    totalPaise: i.grandTotalPaise,
    paidPaise: i.payment.appliedToBillPaise,
    paymentMethod: i.payment.method.toUpperCase(),
  }));
  return [...posted, ...createSampleRecentTransactions(referenceDate)];
}
