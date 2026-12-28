# Billing & POS Module (Phase 12.1 – 12.3)

`src/billing/` എന്നത് APARTS Marketing-ന്റെ Billing & POS മൊഡ്യൂളിന്റെ സ്വതന്ത്ര (isolated) frontend implementation ആണ്.

## Preview URL
- Vite preview: `/billing-preview.html`
- Role toggle: `Owner` / `Staff` (`"owner" | "admin"`)

## പൂർത്തിയായ സവിശേഷതകൾ

### Phase 12.1 — Product Selection & Cart
- Retail / Wholesale price mode switch (നോൺ-എംപ്റ്റി കാർട്ടിൽ confirmation)
- നിലവിലുള്ള APARTS fuzzy search reuse (`productSearch.ts`)
- Archived products ഒഴിവാക്കുന്നു; purchase cost / profit പ്രദർശിപ്പിക്കുന്നില്ല
- Single-tap Quick Add, qty +/-, direct numeric edit, remove, Clear Bill confirmation
- Owner-only price override; `null` price ഒരിക്കലും `0` ആകുന്നില്ല
- Isolated draft persistence (`aparts.billing.draft.v1`)

### Phase 12.2 — Customer, Discounts & Payments
- Walk-in Customer default, search, Quick Add Customer (`aparts.billing.customers.v1`)
- Item & Bill discounts (fixed ₹ / %) — integer paise + `BigInt` proportional rounding (`src/model.ts` രീതിയിൽ)
- Staff (`admin`) ഡിസ്കൗണ്ടുകളും ക്രെഡിറ്റ് സെയിലും തടയുന്നു
- Payment methods: Cash, UPI (manual confirmation), Credit, Partial, Mixed (Cash + UPI)
- Change to Return, Balance Due (Credit)-ൽ നിന്ന് കർശനമായി വേർതിരിച്ചിരിക്കുന്നു
- Editable `ReviewBillView`

### Phase 12.3 — Confirmation, Invoice, Print & Share
- Atomic & idempotent posting (`postingService.ts`) — `operationId` + `draftId` duplicate protection
- Isolated DEMO store (`aparts.billing.postingStore.v1`): sequential `INV-DEMO-0001` invoices, stock overrides, `BillingStockMovement`, `CustomerCreditLedgerEntry`
- `BillSuccessView` — View / Print / Download (Save as PDF) / Share / New Bill
- `InvoicePreviewView` — `ApartsLogo`, `DEMO` badge, **A4 / 80mm / 58mm** print layouts (`invoicePrint.css`), long name wrapping, multi-page safe rows
- Share options: Web Share API, WhatsApp link (user-initiated only), Copy Summary fallback
- Recent Demo Sales modal (reprint without duplicate sale)

## Privacy & Demo Limitations
- Main Dexie/IndexedDB database ഒരിക്കലും മാറ്റുന്നില്ല.
- Purchase costs, profits, private notes, internal stock counts, previous total outstanding എന്നിവ invoice/share text-ൽ കാണിക്കുന്നില്ല.
- GSTIN, tax rates, real business address, legal claims എന്നിവ ചേർത്തിട്ടില്ല.
- Sample data മാത്രം; real bank/UPI auto-verification ഇല്ല.
