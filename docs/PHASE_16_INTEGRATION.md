# Phase 16 Integration Guide

`src/reports/` മറ്റു മൊഡ്യൂളുകളെ മാറ്റാതെ read-only adapter contract ഉപയോഗിച്ചാണ് നിർമ്മിച്ചിരിക്കുന്നത്.

## Entry Point
- Component: `ReportsPage` (`src/reports/index.ts`)
- Print CSS: `src/reports/reportsPrint.css`
- Props: `role` (`"owner" | "admin"`), `initialHideAmounts`, `dataset?: ReportsDataset`, `onBack`

## Adapter Mapping (Phases 10–15)
1. **Phase 10 — Stock Management:** `inventorySnapshot` (`ReportInventorySnapshotItem[]`) & `stockAdjustments` (`ReportStockAdjustment[]`). Manual stock products-ന് `qty: null` സൂക്ഷിക്കുക.
2. **Phase 11 — Purchases:** `purchases`, `purchaseReturns`, `supplierPayments`, `carrierPayments`, `supplierOpeningDues`. `supplierFreightPaise` vs `externalCarrierFreightPaise` വേർതിരിച്ചു തന്നെ നൽകുക.
3. **Phase 12 & 13 — Billing / Sales:** `sales` (`ReportSaleInvoice[]`) — `historicalUnitCostPaise` snapshot ഉൽപ്പന്നത്തിന്റെ വിൽപ്പന സമയത്തെ moving weighted average cost ആയിരിക്കണം (unknown ആണെങ്കിൽ `null`). `changeReturnedPaise` വേർതിരിച്ചു നൽകുക.
4. **Phase 14 — Customers & Credit:** `customerCollections` & `customerOpeningDues` (FIFO aging കൃത്യതയ്ക്കായി കടം ഉണ്ടായ യഥാർഥ തീയതി `date` നൽകുക; unknown ആണെങ്കിൽ `null`).
5. **Phase 15 — Returns & Damages:** `salesReturns` (original cost snapshot സഹിതം) & `damagedStock` (mutually exclusive `resolution`).

## Financial Reconciliation Rules
- `openingBalances.receivablesPaise === sum(customerOpeningDues.amountPaise)`
- `openingBalances.supplierPayablesPaise === sum(supplierOpeningDues.amountPaise)`
- All monetary values in integer INR paise; timezone `Asia/Kolkata`.
- Shared files (`src/app/`, `src/data/`, `src/inventory/`, `src/products/`, `package.json`, `AGENTS.md`) ഒന്നും മാറ്റിയിട്ടില്ല.
