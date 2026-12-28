import {
  loadBillingCustomers,
  SAMPLE_BILLING_CUSTOMERS,
  WALK_IN_CUSTOMER,
} from "../billing/checkoutLogic.ts";
import type { BillingCustomerRecord } from "../billing/checkoutTypes.ts";
import { loadPostingStore } from "../billing/postingService.ts";
import { loadSalesOverlay } from "../sales/salesRepositoryAdapter.ts";
import { loadSalesReturnsStore } from "../sales-returns/resolutionService.ts";
import type { CustomerRecord } from "../customers/types/customerTypes.ts";
import type { LedgerDataset } from "../customers/types/customerLedgerTypes.ts";
import { SAMPLE_LEDGER_DATASET } from "../customers/data/sampleLedgerData.ts";
import { computeCustomerDetailsFinancials } from "../customers/services/customerLedgerEngine.ts";
import { checkoutPayments } from "./records.ts";

const epoch = "2025-01-01T00:00:00.000Z";
export function mergeContacts(records: CustomerRecord[]) {
  const known = new Set(records.map((r) => r.accountId));
  const additions = loadBillingCustomers().filter(
    (c) =>
      !c.isWalkIn &&
      !known.has(c.id) &&
      (c.id.startsWith("cust-local-") ||
        SAMPLE_BILLING_CUSTOMERS.some((b) => b.id === c.id)),
  );
  return [
    ...records,
    ...additions.map((c): CustomerRecord => ({
      partyId: "billing-" + c.id,
      accountId: c.id,
      reference: "B-" + c.id,
      customerType: c.type,
      status: c.archived ? "archived" : "active",
      shopName: c.type === "wholesale" ? c.name : "",
      customerName: c.type === "retail" ? c.name : "",
      contactPerson: "",
      primaryPhone: c.phone,
      primaryPhoneNormalized: c.phone.replace(/\D/g, "").slice(-10),
      alternativePhone: "",
      alternativePhoneNormalized: "",
      location: c.location,
      address: "",
      district: "",
      state: "",
      pinCode: "",
      email: "",
      notes: "",
      createdAt: epoch,
      updatedAt: epoch,
      archivedAt: null,
    })),
  ];
}
export function accountSeed(): LedgerDataset {
  const seed = SAMPLE_LEDGER_DATASET;
  const bills = [...seed.bills],
    receipts = [...seed.receipts],
    otherCredits = [...seed.otherCredits],
    openingBalances = [...seed.openingBalances];
  const overlay = loadSalesOverlay(),
    returns = loadSalesReturnsStore();
  for (const c of SAMPLE_BILLING_CUSTOMERS)
    if (c.outstandingPaise > 0)
      openingBalances.push({
        id: "initial-" + c.id,
        reference: "BAL-" + c.id,
        accountId: c.id,
        amountPaise: c.outstandingPaise,
        asOfDate: epoch.slice(0, 10),
        createdAt: epoch,
        immutable: true,
        notes: "Sample opening due",
        submissionId: c.id,
        customReference: "",
      });
  for (const i of loadPostingStore().invoices) {
    if (i.customer.isWalkIn || overlay.cancellations[i.id]) continue;
    const accountId = i.customer.id;
    bills.push({
      id: i.id,
      billNumber: i.invoiceNumber,
      accountId,
      soldAt: i.createdAt,
      mode: i.priceMode,
      status: "posted",
      customerSnapshot: {
        displayName: i.customer.name,
        reference: accountId,
        phone: i.customer.phone,
        location: i.customer.location,
      },
      lines: i.lines.map((l) => ({
        sku: l.sku,
        productName: l.name,
        quantity: l.quantity,
        unitPricePaise: l.unitPricePaise,
        itemDiscountPaise: l.itemDiscountPaise,
      })),
      billDiscountPaise: i.billDiscountPaise,
      roundOffPaise: 0,
      netAmountPaise: i.grandTotalPaise,
    });
    for (const p of [
      ...checkoutPayments(i),
      ...(overlay.additionalPayments[i.id] ?? []),
    ])
      receipts.push({
        id: p.id,
        reference: p.receiptRef ?? i.invoiceNumber,
        accountId,
        receivedAt: p.timestamp,
        amountPaise: p.amountPaise,
        method: p.method === "cash" ? "Cash" : "UPI",
        source: p.isCheckout ? "immediate_sale" : "debt_collection",
        status: "posted",
        allocations: [
          {
            targetType: "bill",
            targetId: i.id,
            targetReference: i.invoiceNumber,
            amountPaise: p.amountPaise,
          },
        ],
      });
    for (const r of returns.completedReturns.filter(
      (r) => r.invoiceId === i.id,
    ))
      otherCredits.push({
        id: r.id,
        accountId,
        kind: "return_credit",
        reference: r.returnRef,
        occurredAt: r.createdAt,
        description: "Return adjustment",
        amountPaise: r.breakdown.creditAdjustmentPaise,
        billId: i.id,
        returnedLines: r.lines.map((l) => ({
          sku: l.sku,
          quantity: l.quantity,
        })),
      });
  }
  return { bills, receipts, otherCredits, openingBalances };
}
export function billingDirectory(
  records: CustomerRecord[],
  dataset: LedgerDataset,
): BillingCustomerRecord[] {
  const deltas = loadPostingStore().customerBalanceDeltas;
  return [
    WALK_IN_CUSTOMER,
    ...records.map((c) => ({
      id: c.accountId,
      name: c.shopName || c.customerName,
      phone: c.primaryPhone,
      location: c.location,
      type: c.customerType,
      archived: c.status === "archived",
      // The posting service adds the existing invoice delta to this base.
      outstandingPaise:
        computeCustomerDetailsFinancials(c.accountId, dataset)
          .outstandingPaise - (deltas[c.accountId] ?? 0),
    })),
  ];
}
