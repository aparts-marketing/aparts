# Sales Returns Module (Phase 15.1 – 15.2)

`src/sales-returns/` എന്നത് APARTS Marketing-ന്റെ സ്വതന്ത്ര (isolated) Sales Returns, Inspection, Refunds & Exchange module ആണ്.

## Preview URL
- Vite preview: `/sales-returns-preview.html`
- Role toggle: `Owner` / `Staff` (`"owner" | "admin"`)

## പൂർത്തിയായ സവിശേഷതകൾ
- **Returns Dashboard:** Summary (`Total Returns`, `Return Value`, `Refunds`, `Pending`), search/filter bottom sheet, desktop table, saved draft resume banner.
- **Invoice Selection:** Cancelled & fully returned invoices ഒഴിവാക്കുന്നു; invoice no., customer, phone, product, SKU, date range search.
- **Historical Return Math (Integer Paise):** Original unit price + proportionally allocated discount മാത്രം (ഉദാ: `5` units, `₹900` net → returning `2` = `₹360`). Cumulative rounding drift തടയുന്നു.
- **Inspection & Condition Split:** `Good Condition`, `Damaged`, `Defective`, `Pending Inspection`; reason + `Other` notes; optional compressed photo (`processProductPhotoFile`).
- **Refunds & Credit Adjustment:** Cash Refund, UPI Refund (manual confirmation mandatory), Credit Balance Adjustment (outstanding-first rule — Examples A/B/C).
- **Product Exchange:** Replacement picker reusing `searchBillingProducts`, exact delta math (`+₹200` / `-₹150` / `₹0`), replacement stock check.
- **Atomic Posting & Stock Routing:** `operationId` + `draftId` idempotency (`aparts.salesReturns.postingStore.v1`). Good → restock; Damaged/Defective/Pending → separate hold; Exchange → stock deduction. Manual stock-ന് numeric qty invent ചെയ്യുന്നില്ല.
- **Return Receipt:** `DEMO` labeled **A4 / 80mm / 58mm** print/PDF + share/copy summary (`returnReceiptPrint.css`).

## പരിമിതികൾ
- Isolated `localStorage` DEMO data മാത്രം; real Dexie DB, auto-UPI verification, GitHub push എന്നിവയില്ല.
