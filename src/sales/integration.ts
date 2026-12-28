import type {
  CancelInvoiceInput,
  InvoicePaymentEntry,
  PostedInvoiceRecord,
  SalesSummaryMetrics,
} from "./types.ts";

/**
 * Contract for Phase 12 Billing module (`src/billing/`) when integrated.
 * Required export: posted immutable invoice array matching `PostedInvoiceRecord[]`
 * (or adapter mapping Phase 12 snapshot fields without purchase cost/profit).
 */
export interface Phase12BillingBridge {
  loadPostedInvoices: () => Promise<PostedInvoiceRecord[]> | PostedInvoiceRecord[];
  renderInvoicePrintView?: (invoice: PostedInvoiceRecord) => void;
}

/**
 * Contract for Phase 14 Customer Ledger (`src/customers/`) payment collection sync.
 * Must be idempotent by `operationId` to prevent duplicate ledger entries.
 */
export interface Phase14CustomerLedgerBridge {
  recordInvoiceCollection: (params: {
    operationId: string;
    customerId: string | null;
    invoiceId: string;
    invoiceNumber: string;
    payment: InvoicePaymentEntry;
  }) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
  openCustomerProfile: (customerId: string | null, customerName: string) => void;
}

/** Contract for Phase 15 Sales Returns handoff (no return business logic inside Phase 13). */
export interface Phase15SalesReturnBridge {
  startReturnForInvoice: (invoice: PostedInvoiceRecord) => void;
}

/** Contract for Phase 16 Reports consuming exact integer-paise sales metrics. */
export interface Phase16ReportsBridge {
  getPeriodMetrics: (fromDateKeyIST: string, toDateKeyIST: string) => SalesSummaryMetrics;
}

/** Atomic cancellation contract across Inventory + Customer Ledger + Payments. */
export interface AtomicInvoiceCancellationBridge {
  executeCancellation: (
    invoice: PostedInvoiceRecord,
    input: CancelInvoiceInput,
  ) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
}
