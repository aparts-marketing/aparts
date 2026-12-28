# Phase 15 Integration Guide

`src/sales-returns/` മറ്റ് മൊഡ്യൂളുകളെ മാറ്റാതെ read-only adapters ഉപയോഗിക്കുന്നു.

## Entry Point
- Component: `SalesReturnsPage` (`src/sales-returns/index.ts`)
- Print CSS: `src/sales-returns/returnReceiptPrint.css`
- Props: `role`, `invoices?: ReturnableInvoice[]`, `existingReturns?: SalesReturnRecord[]`, `preselectedInvoiceId?`, `onBack`

## Adapter Mapping
1. **Phase 10 — Stock Management:** `ReturnStockMovement` (`good_restock`, `damaged_quarantine`, `defective_inspection`, `pending_inspection_hold`, `exchange_sale_out`) Dexie stock transaction-ലേക്ക് map ചെയ്യുക. Manual items-ന് `sellableQtyDelta: null`.
2. **Phase 12 / 13 — Billing & Sales:** `ReturnableInvoice` / `ReturnableInvoiceLine` read-only ആയി നൽകുക (`originalNetPaise` + `previouslyReturnedNetPaise`). Sales Details screen-ൽ നിന്ന് `preselectedInvoiceId` pass ചെയ്യുക.
3. **Phase 14 — Customer Ledger:** `ReturnCustomerLedgerEntry` (`kind: "return_credit_adjustment"`) customer ledger-ലേക്ക് atomic ആയി ചേർക്കുക.
4. **Phase 16 — Reports:** `CompletedSalesReturn` records `ReportSalesReturn` ആക്കി map ചെയ്യുക (returns net sales ഒരിക്കൽ മാത്രം കുറയ്ക്കുന്നു). `ReturnDamagedRecord` damaged stock report-ൽ കാണിക്കുക.

## Storage Keys to Replace
- `aparts.salesReturns.draft.v1`
- `aparts.salesReturns.postingStore.v1`

Shared files (`src/app/`, `src/data/`, `src/inventory/`, `src/billing/`, `src/reports/`, `package.json`, `AGENTS.md`) ഒന്നും മാറ്റിയിട്ടില്ല.
