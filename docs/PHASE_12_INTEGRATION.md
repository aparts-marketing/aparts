# Phase 12 Integration Guide

`src/billing/` മറ്റ് മൊഡ്യൂളുകളിൽ മാറ്റം വരുത്താതെയാണ് നിർമ്മിച്ചിരിക്കുന്നത്. പിന്നീട് Codex/main app integration ചെയ്യുമ്പോൾ താഴെയുള്ള interfaces ഉപയോഗിക്കുക.

## Main App Entry
- Component: `BillingPage` (`src/billing/index.ts`)
- Print CSS: `src/billing/invoicePrint.css` (global അല്ലെങ്കിൽ billing route-ൽ import ചെയ്യുക)
- Props:
  - `role`: `"owner" | "admin"`
  - `products`: active `InventoryProduct[]` source (read-only)
  - `stockBySku`: `ReadonlyMap<string, TrackedStock>`
  - `onBack`: navigation handler
  - `onContinueToCheckout`: optional post-confirm callback

## Module Integration Contracts
1. **Phase 09 — Product Details**
   - `BillingIntegrationAdapters.onOpenProductDetails(sku)` connect ചെയ്യുക.
2. **Phase 10 — Stock Management**
   - `stockBySku` വഴി live counted/manual stock നൽകുക.
   - `confirmBillAtomically` ഉണ്ടാക്കുന്ന `BillingStockMovement` (`kind: "sale_out"`, `quantityDelta`, `previousStock`, `nextStock`) Dexie stock transaction-ലേക്ക് map ചെയ്യുക.
   - `qty: null` / manual status products-ന് numeric qty invent ചെയ്യരുത്.
3. **Phase 13 — Sales History**
   - `PostedSaleInvoice` snapshot store/DB-ലേക്ക് persist ചെയ്യുക (`invoiceNumber` server/DB sequence ഉപയോഗിച്ച് `INV-DEMO-*` മാറ്റുക).
   - `InvoicePreviewView` reuse ചെയ്ത് reprint നൽകുക.
4. **Phase 14 — Customers & Credit**
   - `BillingCustomerRecord` adapter വഴി live customers നൽകുക.
   - `CustomerCreditLedgerEntry` (`kind: "sale_credit"`, `amountPaise`, `previousBalancePaise`, `nextBalancePaise`) customer ledger-ൽ atomic ആയി എഴുതുക.

## Storage Keys to Replace in Production
- `aparts.billing.draft.v1`
- `aparts.billing.checkout.v1`
- `aparts.billing.customers.v1`
- `aparts.billing.postingStore.v1`
- `DEFAULT_INVOICE_SHOP_PROFILE` (`src/billing/invoiceUtils.ts`) → real configured shop profile-ലേക്ക് മാറ്റുക.

## Shared Files Untouched
- `src/app/`, `src/data/`, `src/inventory/`, `src/products/`, `src/model.ts`, `package.json`, `AGENTS.md` എന്നിവയൊന്നും മാറ്റിയിട്ടില്ല.
