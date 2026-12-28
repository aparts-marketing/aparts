# Phase 13 Integration Guide

Contract for integrating `src/sales/` into the main APARTS Marketing application.

## Missing Dependency Notice (Phase 12 Billing)

Neither local `main` (`cd5e2cd`) nor `origin/main` (`1b9e628`) currently includes `src/billing/` (Phase 12). Until Phase 12 is merged, `src/sales/salesRepositoryAdapter.ts` uses an isolated sample fallback (`src/sales/sampleSalesData.ts`) and **never** mixes sample data with real posted bills.

Required Phase 12 exports / adapter data:
- Posted immutable invoices matching `PostedInvoiceRecord[]` (or mapper from Phase 12 snapshot fields) — strictly excluding purchase `cost`, `below`, and profit margins.
- Storage key auto-detected when present: `aparts.billing.postedSales.v1`.
- Optional `InvoicePrintView` reuse if Phase 12 exports a shared invoice template.

## Module Bridge Contracts (`src/sales/integration.ts`)

- **Phase 12 Billing (`Phase12BillingBridge`):** Supplies real posted invoices via `adapter` prop on `<SalesApp />`.
- **Phase 14 Customer Ledger (`Phase14CustomerLedgerBridge`):** Receives `onPaymentReceived` (`operationId`, `customerId`, `invoiceId`, `invoiceNumber`, `payment`) idempotently to avoid duplicate ledger entries; handles `onViewCustomer`.
- **Phase 15 Sales Returns (`Phase15SalesReturnBridge`):** Receives `onSalesReturn(invoice)` handoff (no return business logic lives inside `src/sales/`).
- **Phase 16 Reports (`Phase16ReportsBridge`):** Reuses `computeSalesSummary()` integer-paise metrics.
- **Atomic Cancellation (`AtomicInvoiceCancellationBridge`):** Pass `callbacks.onExecuteAtomicCancel(invoice, input)` only when wrapped in a true atomic DB transaction across Inventory, Customer Ledger, and Payments. While omitted, `CancelInvoiceModal` stays read-only with a disabled final button.

## Host Setup Notes

- Add `sales-preview.html` to `vite.config.ts` `build.rollupOptions.input` if retaining the standalone preview in production builds.
- Mount `<SalesApp />` on `/sales` route with live `role` and `actorName` from auth state.
- Replace `loadSalesOverlay()` / `saveSalesOverlay()` (`aparts.sales.previewOverlay.v1`) with Dexie transactions during Codex integration.
