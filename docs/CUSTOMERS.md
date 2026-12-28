# Customer Management (`src/customers/`)

The [customer module](PHASE_14_INTEGRATION.md) is available through More → Customers. Home → Payment opens the same Collections screen. All customer activity uses fictional data stored in the current browser.

> **Scope note:** Implements customer directory, Wholesale/Retail registration, editing, duplicate detection, search, filtering, sorting, archiving/restoration, Customer Details, Opening Balance entry, digital Customer Ledger, Payment Collection (Cash/UPI, oldest-first and specific-bill allocations, immutable receipts), and reusable future-Billing selector components. Billing creation, Credit Limits, Payment Reminders, Advance Payments, Reversals, PDF/Printing, WhatsApp integration, and Backend Services remain intentionally deferred to subsequent phases.

---

## 1. Implemented Functionality

- **Responsive Customers Directory (`CustomersPage.tsx`):**
  - Header with `Customers` title and `Add Customer` primary action.
  - Compact summary strip: Total Active, Wholesale, Retail, and (Owner-only) Customers with Outstanding Dues + receivable total.
  - Fast search, Filter sheet, Sort sheet, quick `Active` / `Archived` and `All` / `Wholesale` / `Retail` chips, and `Clear` button.
  - Mobile/tablet compact cards (`< 1024px`) and responsive desktop table (`>= 1024px`) with right-aligned monetary values.
- **Add & Edit Customer (`CustomerForm.tsx`):**
  - Single mobile bottom sheet / desktop dialog with `[ Wholesale ] [ Retail ]` selector.
  - Collapsible `Additional Details` section (`Alternative Phone`, `Full Address`, `District`, `State`, `PIN Code`, `Email`, `Notes`).
  - `Save Customer` and `Save & Add Another` (create mode), duplicate-submission lock, and unsaved-changes discard confirmation.
  - Preserves immutable `partyId`, `accountId`, `reference`, and `createdAt` during edit; locks `customerType` when historical financial transactions exist.
- **Quick Actions & Quick View:**
  - Three-dot action sheet: `Quick View`, `Edit Customer`, `Copy Phone Number`, `Archive Customer` / `Restore Customer`.
  - No permanent deletion, no dead placeholders, and no external calls/messages on fictional records.
- **Archive & Restore:**
  - Archive confirmation shows customer name, owner-only outstanding dues, transaction warning, and restore guarantee.
  - Archived customers keep all transaction history and balances intact, remain searchable under `Archived`, and are excluded from `CustomerSelector` (normal new selection).
- **Reusable Future-Billing Components:**
  - `CustomerSelector`, `CustomerSearch`, `CustomerForm`, `CustomerQuickView`, `CustomerTypeBadge`.

---

## 2. Component Architecture

```text
customers-preview.html          # Isolated Vite dev preview entry (/customers-preview.html)
src/customers/
  types/customerTypes.ts        # Separate Party, Account, Contact, Tx, Balance & Filter types
  utils/
    customerFormatters.ts       # Display name, initials, Indian date & en-IN integer-paise currency
    phoneValidation.ts          # Indian mobile/landline/+91 normalization, masking, email & 6-digit PIN
  data/
    sampleCustomers.ts          # 20 fictional Kerala customers (Manjeri, Malappuram, Kozhikode, ...)
    sampleFinancialFixtures.ts  # Separate owner-only fictional transaction fixtures
  services/
    customerIdService.ts        # Opaque UUIDs + collision-safe CUS-0001 sequence (never array length)
    customerFinancialService.ts # Pure integer-paise balance calculation + role-aware projection
    customerValidationService.ts# Trimming & Wholesale/Retail validation
    customerDuplicateService.ts # Exact duplicate blocker + shared-phone / similar warnings
    customerSearchService.ts    # Multi-word, normalized phone/+91/last-4 search + safe highlight segments
    customerFilterSortService.ts# Filters & sorts enforcing owner-only financial controls
  repository/
    customerRepository.ts       # Contact-only localStorage adapter (aparts.preview.customers.v1)
  hooks/useCustomers.ts         # Unified state, role guard, CRUD, copy phone & toast feedback
  components/                   # Presentational & interactive UI components
  CustomersPage.tsx             # Full directory screen ready for /customers
  preview.tsx                   # Isolated preview wrapper with Owner/Employee & privacy toggles
  index.ts                      # Barrel exports
```

---

## 3. Data Structure & Customer Identity Strategy

Core concepts are kept strictly separate for alignment with the shared `parties` / `accounts` architecture:

- **Party identity (`partyId`):** Opaque UUID (`party-...`). One party can hold separate `customer`, `supplier`, or `carrier` accounts in the future. Receivables and payables are never automatically offset.
- **Customer account (`accountId`, `reference`, `customerType`, `status`):** Opaque account UUID (`cust-...`) plus human-readable reference (`CUS-0001`, `CUS-0002`, ...). Sequence strictly increments past the highest existing number including archived customers — never derived from array length and never reused.
- **Contact records:** Stored separately in `aparts.preview.customers.v1` with **no financial fields**.
- **Financial transactions & calculated balances:** Stored strictly in a separate owner-only fixture (`sampleFinancialFixtures.ts`) and calculated dynamically in integer paise (`opening_due`, `sale_credit`, `sale_paid`, `receipt`, `return_credit`).

---

## 4. Validation & Duplicate Detection Rules

- **Wholesale required:** `Shop Name`, `Primary Phone Number`, `Location`.
- **Retail required (registered customer):** `Customer Name` _(prototype assumption pending owner confirmation)_. Fully paid walk-in retail bills may remain anonymous in future Billing without creating customer records.
- **Optional validations:** Valid Indian mobile (10 digits starting `6–9`, optional `+91`/`91`/`0`) or STD landline (`0483-2760101`), valid email, 6-digit PIN code.
- **Exact duplicates (blocked):** Same normalized name/shop **and** same location (or same name **and** same normalized phone). Includes **archived** customers. Offers `View Existing Customer` and `Return to Form`.
- **Similar / shared phone (warning only):** Different name/shop sharing the same phone number (family members or multi-business owners), same name in a different location, or close edit-distance match. Allows explicit `Save Separate Customer`. Never merges automatically.

---

## 5. Permissions & Privacy

- **Owner (`role = "owner"`):** Full contact management, `With Dues` summary, balance badges, balance filters (`Outstanding`, `Fully Settled`, `No Transactions`), financial sorts (`Recently Purchased`, `Highest Outstanding`, `Lowest Outstanding`), and archive dues warnings. Respects existing `useFinancialPrivacy()` (`aparts-hide-sales-amounts`) to mask amounts as `₹••••`.
- **Employee (`role = "admin"`):** `buildCustomerViewItems` strictly emits `financial: null`. No dues card, no balance badges, no `Last Purchase`/`Outstanding` table columns, no balance filters, no financial sorts, and no `₹` symbols in DOM, tooltips, or accessible labels.
- **Future backend enforcement:** Client-side guards in this preview are structural only. Real role checks must be enforced on backend API endpoints and employee offline caches.

---

## 6. Preview Storage vs Future Database Integration

- **Current preview storage:** `localStorage` key `aparts.preview.customers.v1` (non-sensitive fictional contacts only). Financial fixtures are never persisted inside this key.
- **Future Dexie / PostgreSQL integration:** Replace `createCustomerRepository()` with an adapter backed by the shared `aparts-prototype` Dexie database (or backend API) using `parties`, `accounts (kind = 'customer')`, `party_contacts`, and separate owner-only `ledger` / `allocations` tables. Keep `CustomerRecord` shape unchanged so UI components require zero rewrite.

---

## 7. Future Billing & Main-App Integration Notes

- **Pending billing integration.** Wire `CustomerSelector` into the future Billing screen to search active customers, select a customer, or create one inline without losing bill line items.
- **Preserved Billing rules to keep during integration:**
  - Customer classification (`Wholesale` / `Retail`) never automatically overrides selling prices during billing.
  - Wholesale shop details are mandatory for wholesale bills.
  - Fully paid walk-in retail sales may remain anonymous.
  - Identified customers are proposed for credit sales; offline credit requires special validation (unknown-customer offline sales stay as drafts until online).

---

## 8. Pending Business Decisions

- Confirm minimum required fields for registered retail customers (currently `Customer Name` only).
- Confirm employee customer management permissions (edit/create/view contact list).
- Confirm migration rules if a customer with historical transactions ever needs to switch between Wholesale and Retail.
- Confirm offline credit policy and shared-party supplier/customer visibility rules.

---

## 9. Customer Details, Opening Balance & Ledger Architecture

### 9.1 Component Structure (`src/customers/components/details/`)

- `CustomerDetailsPage.tsx` — Dedicated customer details screen (internal navigation inside `/customers-preview.html`), sticky header (`Back`, name, `Edit`, `More`), collapsible secondary contact fields on mobile, owner-only financial summary, 5 horizontal-scrollable tabs (`Overview`, `Bills`, `Payments`, `Ledger`, `Products`), and strict employee restriction notice.
- `CustomerFinancialSummaryCard.tsx` — Prominent `Outstanding Balance` card opening `OutstandingBreakdownSheet`, plus `Opening Dues` (strictly separated from `Total Sales`), `Total Received`, `Last Purchase Date`, `Last Payment Date`, and `Outstanding Bills` count.
- `AddOpeningBalanceSheet.tsx` — Preselected customer, positive amount, non-future `Balance As Of Date`, optional reference/notes, overlap warning with explicit acknowledgment checkbox, confirmation step, and `submissionId` idempotency guard.
- `CustomerOverviewTab.tsx` — Up to 5 recent bills, 5 recent payments, 5 outstanding bills, 5 frequently purchased products, `View All` tab actions, and owner-only `Add Opening Balance` prompt when no opening balance exists.
- `CustomerBillsTab.tsx` & `BillDetailsSheet.tsx` — Bill search (bill number/product), date range, payment status, Wholesale/Retail filter, Latest/Oldest sort, read-only bill snapshot (original items, discounts, round-off, net total, received, balance, payments), plus separate read-only section for historical reference-only bills.
- `CustomerPaymentsTab.tsx` — Read-only Cash/UPI receipts and allocation breakdown modal (counts each receipt once even across multiple allocations).
- `CustomerLedgerTab.tsx` — Desktop 6-column table (`Date | Description | Reference | Due Added | Amount Received | Running Balance`) and mobile chronological timeline cards, with Indian FY (`April–March`) and custom date filters preserving running balances.
- `OutstandingBreakdownSheet.tsx` — Oldest-first unsettled debt breakdown (opening dues + unpaid/partially paid bills) with days outstanding (never assumes overdue without a due date).
- `CustomerProductsTab.tsx` — Searchable/sortable customer purchase history (name, SKU, brand, model; net qty after returns; excludes cancelled bills; historical selling price snapshots only — zero purchase costs).

### 9.2 Accounting & Reconciliation Rules

- Single pure calculation engine: `src/customers/services/customerLedgerEngine.ts`.
- Formula (integer INR paise):
  `Outstanding = Opening Dues + Posted Net Sales − Customer Receipts − Return Credits ± Approved Adjustments`
- For every posted bill (including immediately paid sales), full `netAmountPaise` is recorded once as a debit and the associated receipt is recorded once as a credit — never double-counted.
- Negative balances are **never** silently clamped to `₹0` (`needsCreditReview = true` flags advance/credit review).
- Directory summary, Directory cards/table, Customer Details summary, Ledger closing balance, and Outstanding Debt breakdown ALL derive from the exact same `LedgerDataset` and reconcile down to the single paise.

### 9.3 Opening Balance & Migration Cut-Off Safety

- Initial migration allows **one active opening balance per customer** (`OB-0001`, `OB-0002`, ...).
- Opening balances are immutable once posted (future corrections must use a controlled adjustment workflow rather than overwriting history).
- Historical reference-only bills/payments (`isHistoricalReference: true`) and cancelled bills (`status: "cancelled"`) **never** enter the ledger or affect outstanding balances.
- If an opening balance `asOfDate` overlaps existing posted bills/receipts, a clear warning is shown requiring explicit confirmation before posting.

### 9.4 Separate Financial Storage Strategy

- Contact records: `aparts.preview.customers.v1` (non-sensitive contacts only).
- Owner-only added opening balances & processed `submissionIds`: `aparts.preview.customer-ledger.v1` (strictly separate from contact storage; seeded fixtures are deterministic so reload never duplicates entries).
- Dataset includes **32 fictional bills** (30 posted + 1 cancelled + 1 historical reference-only), opening balances, multi-bill receipts, and a return credit.

### 9.5 Pending Business Decisions (Future Phases)

- Controlled correction/reversal workflow for mistakenly posted opening balances.
- Advance payment / negative balance (customer credit) policy.
- Actual payment collection posting, bill creation/editing, credit limits, payment reminders, PDF export, and WhatsApp sharing.

---

## 10. Customer Payment Collection Architecture

### 10.1 Components & Services

- `src/customers/components/payments/ReceivePaymentSheet.tsx` — Mobile-first payment workflow (`entry` → `confirm` → `success` screens) with searchable customer selector when no customer is preselected (prioritizing customers with dues and showing an `Archived` badge on archived customers with dues), large `₹` amount input (`inputMode="decimal"`), quick chips (`+₹100`, `+₹500`, `+₹1,000`, `+₹5,000`), `Pay Full Balance`, `Clear`, `Cash` (default) / `UPI` toggle with duplicate UPI reference warning, `Oldest Dues First` vs `Select Bills` allocation modes (`Select All`, `Clear Selection`, `Allocate Selected`, `Pay Selected Balance`), sticky remaining balance, stale-balance revalidation, `postLockRef` double-submission guard, unsaved-changes discard prompt, and `Payment Recorded` success screen (`View Receipt`, `View Ledger`, `Done`, `"All dues settled"` badge when remaining is `₹0`).
- `src/customers/components/payments/ReceiptDetailsSheet.tsx` — Read-only Receipt Details sheet/modal with APARTS branding, frozen receipt snapshot (`customerSnapshot`, `previousBalancePaise`, `newBalancePaise`, `actor`, `createdAt`), allocation breakdown with clickable linked bills (`onOpenLinkedBill`), total allocated, notes, and immutable footer notice. Intentionally excludes PDF export, printing, WhatsApp, SMS, and email.
- `src/customers/services/customerPaymentService.ts` — Pure integer-paise validation & allocation helpers (`parsePaymentAmountToPaise`, `getEligibleDebtsForDate`, `buildAutoAllocationPreview`, `distributeAcrossSelectedDebts`, `buildManualAllocationPreview`, `hasDuplicateUpiReference`, `validatePaymentDate`).
- `src/customers/repository/customerLedgerRepository.ts` — Atomic `recordPayment()` persisted inside `aparts.preview.customer-ledger.v1` (`addedReceipts` + `processedPaymentOperationIds`), collision-safe `RCP-XXXX` reference generator (`getNextReceiptReference`), strict `operationId` idempotency, stale-balance check, and `simulateFailure` rollback test hook.

### 10.2 Connected Entry Points (Owner-Only, Eligible Dues Only)

1. **Customer Details Summary Card** (`CustomerFinancialSummaryCard.tsx`)
2. **Customer Quick View** (`CustomerQuickView.tsx`)
3. **Customer Ledger Toolbar** (`CustomerLedgerTab.tsx`) — payment ledger entries also click through to `ReceiptDetailsSheet`
4. **Outstanding Balance Breakdown** (`OutstandingBreakdownSheet.tsx`)
5. **Bill Details Sheet** (`BillDetailsSheet.tsx`) — auto-preselects the bill and its remaining amount in `Select Bills` mode
6. **Directory Three-Dot Action Menu** (`CustomerActionMenu.tsx`) — allowed for archived customers with dues
7. **Directory Header** (`CustomersPage.tsx`) — opens `ReceivePaymentSheet` with searchable customer selector

### 10.3 Payment Safety & Accounting Rules

- All amounts stored strictly as integer INR paise; rejects zero, negative, invalid, `> 2` decimal places, and overpayments (no advance credit posting).
- Never allocates to fully paid, cancelled, historical reference-only, or post-dated debts (`debtDate > paymentDate`).
- One multi-bill receipt creates **one** receipt record and **one** ledger credit entry (never double-counted).
- Posted receipts are immutable (`immutable: true`); future corrections/reversals require a separate controlled workflow.
- Payment History tab (`CustomerPaymentsTab.tsx`) adds search (receipt # / transaction ref), `All` / `Cash` / `UPI` filter, From/To date range, Latest/Oldest sort, and allocation counts.

### 10.4 Pending Decisions / Deferred Features

- Controlled reversal/correction workflow for posted receipts or opening balances.
- Advance payments / excess customer credit policy.
- Split payment methods inside one receipt.
- Real UPI / bank verification or payment gateways, PDF export, printing, WhatsApp/SMS/email notifications, credit limits, and payment reminders.

---

## 11. Test Results & Verification

- **Unit tests (`npm test`):** **`163/163`** passed (`39` suites, `0` failed, `0` skipped, `1.56s`), including:
  - `tests/customers.test.ts` (**`8/8`** passed)
  - `tests/customers-details.test.ts` (**`9/9`** passed — all 8 accounting cases + full reconciliation)
  - `tests/customers-payments.test.ts` (**`12/12`** passed — TC1 Full payment, TC2 Partial payment, TC3 Oldest-first allocation, TC4 Targeted bill payment, TC5 Multi-bill single receipt, TC6 Excess payment rejected, TC7 Duplicate `operationId` idempotency, TC8 Decimal paise arithmetic, TC9 Archived customer payment, TC10 Simulated atomic failure rollback, TC11 Reload persistence & collision-safe `RCP-XXXX`, plus stale-balance, post-dated allocation, future-date, and duplicate UPI checks)
- **Production build & TypeScript check (`npm run build`):** Passed (`tsc --noEmit && vite build`, `825ms`, `main-ceBJTy_2.js`: `492.11 kB` raw / `126.27 kB` gzip).
- **Playwright E2E (via Vite dev server at `http://127.0.0.1:5194/customers-preview.html`):**
  - Combined run across all 3 specs: `8/9` passed (`customers.spec.ts` **`3/3`**, `customers-details.spec.ts` **`3/3`**, `customers-payments.spec.ts` `2/3` — test 3 timed out only because it lacked a mobile viewport before clicking a mobile card selector).
  - Re-run of `tests/customers-payments.spec.ts` after setting `{ width: 390, height: 844 }`: **`3/3`** passed (`9.7s`) — covering oldest-first payment from Customer Details, UPI ref, Success screen, Receipt Details, Payments tab search/filter, clickable Ledger receipt entry, reload persistence, directory customer selector, archived customer (`CUS-0011`) payment staying archived, Bill Details (`INV-1042`) preselection, zero-due gating (`CUS-0006`), strict Employee privacy (zero `Receive Payment`, zero `₹`), and **`0px` horizontal overflow** across **`320px`, `360px`, `390px`, `430px`, `768px`, and `1440px`**.
- **Shared files modified:** **None** (`MODIFIED_SHARED_FILES: []`, `MISSING_SHARED_FILES: []`, `TOTAL_ISOLATED_FILES: 56` — SHA-256 verified against baseline ZIP).
- **Not run / requires future physical device check:** Physical Android soft keyboard over `ReceivePaymentSheet` / amount keypad, and main-app `/customers` + Billing integration.

---

## 12. Outstanding Management, Customer Collections & Final QA

### 12.1 Primary 3-Section Navigation (`CustomersPage.tsx`)

- **Customers** — Existing directory & Customer Details (all 5 tabs).
- **Outstanding** (`src/customers/components/outstanding/OutstandingPage.tsx`, owner-only) — Prominent `Total Outstanding`, `Customers with Dues`, `Unsettled Bills`, `Opening Dues`, compact `Today` / `This Month` collection indicators, expandable `"Outstanding by Age"` per-debt breakdown (`0–7`, `8–30`, `31–60`, `61–90`, `Above 90` days) with drilldown showing matching debt separately from full customer outstanding, search (name/shop/phone/ref/location/bill #), filters, sorting, active chips, matching subtotal, mobile cards, desktop table, and reconciliation warning banner.
- **Collections** (`src/customers/components/collections/CollectionsPage.tsx`, owner-only) — Compact `Today's Collections` breakdown (`Cash`, `UPI`, `Total`, `Receipts`, `Unique Customers` — clickable Cash/UPI drilldown), period summary, Indian FY (`April–March`) date presets, search, Cash/UPI filter, sorting, and read-only receipt list strictly excluding `immediate_sale`, `draft`, `failed`, `reversed`, and `isHistoricalReference` entries.
- **Reconciliation (`src/customers/services/customerReconciliationService.ts`)** — Audits all 5 invariants continuously and blocks unsafe payment posting on inconsistent accounts without mutating history.

### 12.2 Final Verification Results

- **Unit tests (`npm test`):** **`172/172`** passed (`40` suites, `0` failed, `0` skipped, `2.13s`):
  - `tests/customers.test.ts`: **`8/8`**
  - `tests/customers-details.test.ts`: **`9/9`**
  - `tests/customers-payments.test.ts`: **`12/12`**
  - `tests/customers-outstanding.test.ts`: **`9/9`** (mandatory scenarios TC1–TC13, full sample reconciliation, corrupted-receipt mismatch detection, and 1,000/5,000/3,000 performance benchmark)
- **Performance Benchmark (dev-only generator `customerPerformanceFixture.ts`: 1,000 customers, 5,000 bills, 3,000 receipts):**
  - Dataset generation: `14.9 ms`
  - Customer search (`1,000` records): `5.2 ms`
  - Collections summary (`3,000` receipts): `4.5 ms`
  - Financial + aging (`100` customers across `5,000` bills / `3,000` receipts): `21.1 ms`
- **Production build & TypeScript (`npm run build`):** Passed (`tsc --noEmit && vite build`, `883ms`, `main-DRiXRPbx.js`: `492.11 kB` raw / `126.27 kB` gzip).
- **Playwright E2E (`http://127.0.0.1:5194/customers-preview.html`):**
  - Combined run across all 4 specs: `11/12` passed (`customers.spec.ts` **`3/3`**, `customers-details.spec.ts` **`3/3`**, `customers-payments.spec.ts` **`3/3`**, `customers-outstanding.spec.ts` `2/3` — test 1 asserted `"Nilambur Kitchen Care"` instead of `CUS-0016`'s real sample name `"Meera Krishnan (Demo)"`).
  - Re-run of `tests/customers-outstanding.spec.ts` after syncing `sampleLedgerData.ts` snapshots and the assertion: **`3/3`** passed (`9.8s`) — covering 3-section navigation, per-debt aging drilldown (`Meera Krishnan (Demo)` / `INV-1103` / `Total Due: ₹6,000`), direct full settlement removing archived `CUS-0011` from Outstanding, Today's Collections excluding immediate sale `RCP-0096`, daily UPI drilldown, reload persistence, owner privacy masking (`₹••••`), strict Employee hiding of `Outstanding`/`Collections`, and **`0px` horizontal overflow** across **`320px`, `360px`, `390px`, `430px`, `768px`, and `1440px`**.
- **Shared files modified:** **None** (`MODIFIED_SHARED_FILES: []`, `MISSING_SHARED_FILES: []` — SHA-256 verified against baseline ZIP).
- **Rendered UI phase labels:** None found in rendered UI components.
- **Integration guide:** See [PHASE_14_INTEGRATION.md](PHASE_14_INTEGRATION.md).
