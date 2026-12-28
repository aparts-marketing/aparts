# APARTS Marketing — Phase 14 Integration Guide (Customers, Credit & Payments)

This guide covers the **Customers, Credit and Payments** module (`src/customers/`) covering:

- **Phase 14.1:** Customer Management Directory (`Wholesale` / `Retail`, search, filters, sorting, add/edit, duplicate detection, archive/restore)
- **Phase 14.2:** Customer Details, Opening Balance Management & Digital Customer Ledger
- **Phase 14.3:** Customer Payment Collection (`Cash` / `UPI`, oldest-first & specific-bill allocation, immutable receipts)
- **Phase 14.4:** Outstanding Management, Per-Debt Aging, Customer Collections, Account Reconciliation & Final QA

---

## 1. Original ZIP contents before integration

- **Baseline project snapshot:** `aparts-cd5e2cd604e605102a4bc75ae07ccc7224b459e4`
- **Modified shared files:** **None** (100% isolated inside `src/customers/`, `customers-preview.html`, `docs/CUSTOMERS.md`, `docs/PHASE_14_INTEGRATION.md`, and `tests/customers*.{test,spec}.ts`).
- **New npm dependencies added:** **None**.
- **External APIs / paid services / backend calls:** **None**.
- **Intentionally excluded:** Credit limits, automated payment reminders, advance payments / excess credit posting, split payment methods inside one receipt, receipt/bill PDF generation, printing, WhatsApp/SMS/email sharing, and payment gateway verification.

---

## 2. Complete Module Architecture

```text
customers-preview.html                          # Isolated Vite dev preview (/customers-preview.html)
src/customers/
  CustomersPage.tsx                             # 3-section shell: Customers | Outstanding | Collections (owner-only tabs)
  preview.tsx                                   # Isolated preview wrapper (Owner/Employee toggle, financial privacy, reset)
  index.ts                                      # Complete public barrel exports
  types/
    customerTypes.ts                            # Party, Account, Contact, Filter & ViewItem types
    customerLedgerTypes.ts                      # OpeningBalance, Bill, Receipt (source/status), Allocation, Ledger, Aging types
  data/
    sampleCustomers.ts                          # 20 fictional Kerala customers (active & archived)
    sampleFinancialFixtures.ts                  # Legacy read-only fixture exports (kept compatible)
    sampleLedgerData.ts                         # 38 reconciled fictional bills (36 posted + 1 cancelled + 1 historical ref) + relative today/aging fixtures
  repository/
    customerRepository.ts                       # Contact-only localStorage adapter (aparts.preview.customers.v1)
    customerLedgerRepository.ts                 # Financial localStorage adapter (aparts.preview.customer-ledger.v1)
  services/
    customerIdService.ts                        # Opaque UUIDs + collision-safe CUS-XXXX sequence
    customerValidationService.ts                # Trimming & Wholesale/Retail validation
    customerDuplicateService.ts                 # Exact duplicate blocking + shared-phone / similar warnings
    customerSearchService.ts                    # Multi-word, normalized phone/+91/last-4 search + safe highlight segments
    customerFilterSortService.ts                # Role-aware directory filtering & sorting
    customerFinancialService.ts                 # Integer-paise summary metrics & role-safe projection
    customerLedgerEngine.ts                     # Pure ledger, reconciliation, Indian FY range, product history & oldest-first engine
    customerPaymentService.ts                   # Pure amount parser, eligible-debt filter, auto/manual allocation & UPI duplicate check
    customerAgingService.ts                     # Per-debt aging buckets (0–7, 8–30, 31–60, 61–90, >90)
    customerCollectionsService.ts               # Debt-collection totals & strict source/status exclusions
    customerReconciliationService.ts            # 5-invariant financial auditor + inconsistent-account blocker
    customerPerformanceFixture.ts               # Dev-only 1,000 / 5,000 / 3,000 benchmark generator (not imported in UI)
  hooks/
    useCustomers.ts                             # Unified state, role guard, CRUD, Opening Balance, Payment & toast actions
  utils/
    customerFormatters.ts                       # Display names, initials, Indian dates, en-IN integer-paise currency
    phoneValidation.ts                          # Indian mobile/landline/+91 normalization, email & 6-digit PIN
  components/
    CustomerCard.tsx, CustomerTable.tsx, CustomerSearch.tsx, CustomerSelector.tsx,
    CustomerSummaryStrip.tsx, CustomerFilterSortSheet.tsx, CustomerForm.tsx,
    CustomerQuickView.tsx, CustomerActionMenu.tsx, CustomerArchiveDialog.tsx,
    CustomerEmptyState.tsx, CustomerHighlightText.tsx, CustomerBalanceBadge.tsx, CustomerTypeBadge.tsx
    details/
      CustomerDetailsPage.tsx, CustomerFinancialSummaryCard.tsx, AddOpeningBalanceSheet.tsx,
      BillDetailsSheet.tsx, OutstandingBreakdownSheet.tsx, CustomerOverviewTab.tsx,
      CustomerBillsTab.tsx, CustomerPaymentsTab.tsx, CustomerLedgerTab.tsx,
      CustomerProductsTab.tsx, CustomerPartThumb.tsx
    payments/
      ReceivePaymentSheet.tsx, ReceiptDetailsSheet.tsx
    outstanding/
      OutstandingPage.tsx
    collections/
      CollectionsPage.tsx
docs/
  CUSTOMERS.md                                  # Module reference & changelog
  PHASE_14_INTEGRATION.md                       # This integration guide
tests/
  customers.test.ts, customers.spec.ts
  customers-details.test.ts, customers-details.spec.ts
  customers-payments.test.ts, customers-payments.spec.ts
  customers-outstanding.test.ts, customers-outstanding.spec.ts
```

---

## 3. Data Models & Accounting Rules

All monetary values are stored strictly as **integer INR paise**.

### 3.1 Customer Account Model (`CustomerRecord`)

- `partyId`: Opaque UUID (`party-...`), ready for shared party identity across Customer/Supplier/Carrier.
- `accountId`: Opaque UUID (`cust-...`), decoupled from display reference.
- `reference`: Human-readable `CUS-0001`, collision-safe and never reused for archived customers.
- `customerType`: `"wholesale" | "retail"` (never overrides product selling prices automatically).
- `status`: `"active" | "archived"` (no permanent deletion; archived customers retain full debt & history).

### 3.2 Opening Balance Model (`CustomerOpeningBalanceRecord`)

- `id`, `accountId`, `reference` (`OB-0001`, ...), `amountPaise`, `asOfDate`, `customReference`, `notes`, `submissionId`, `immutable: true`.
- Separate from sales revenue; never alters stock.
- One active opening balance per customer for initial migration; overlap warnings require explicit acknowledgment.

### 3.3 Receipt & Allocation Model (`CustomerReceiptRecord`)

- `id`, `reference` (`RCP-0001`, ...), `accountId`, `receivedAt`, `amountPaise`, `method` (`"Cash" | "UPI"`).
- `source`: `"debt_collection" | "immediate_sale" | "historical_reference"` (only `"debt_collection"` counts in Collections totals).
- `status`: `"posted" | "draft" | "failed" | "reversed"` (only `"posted"` counts in balances and collections).
- `allocations[]`: `{ targetType: "opening_balance" | "bill", targetId, targetReference, amountPaise }`.
- Safety & audit snapshot: `operationId` (idempotency), `actor`, `createdAt`, `previousBalancePaise`, `newBalancePaise`, `customerSnapshot`, `immutable: true`.

### 3.4 Reconciliation Formula & Invariants

`Customer Outstanding = Opening Dues + Posted Net Sales − Posted Receipts − Return Credits ± Approved Adjustments`

Verified automatically by `reconcileCustomerAccounts()`:

1. `Total Customer Outstanding === Sum of eligible remaining customer debts`
2. `Total Customer Outstanding === Sum of all debt aging buckets`
3. `Customer Outstanding === Customer ledger closing balance`
4. `Receipt Amount === Sum of receipt allocations`
5. `Total Collections === Eligible Cash Collections + Eligible UPI Collections`

### 3.5 Debt Aging Rules (`customerAgingService.ts`)

- Calculated **per individual unsettled debt item** (never lumps an entire customer into one bucket).
- Exact non-overlapping Indian local calendar-day buckets: `0–7`, `8–30`, `31–60`, `61–90`, `Above 90` days.
- Never uses "overdue" labels (no contractual payment due dates exist).

### 3.6 Collection Rules (`customerCollectionsService.ts`)

- Date presets: `Today`, `Yesterday`, `Last 7 Days`, `This Month`, `Last Month`, `This Financial Year` (April 1–March 31), `Custom Date Range`, `All Time`.
- Strictly excludes: `immediate_sale` receipts, `draft`, `failed`, `reversed`, `isHistoricalReference: true`, and zero/negative amounts.
- One receipt allocated across multiple bills is counted **once**.

### 3.7 Migration Cut-Off Safety

- Historical reference-only bills/receipts (`isHistoricalReference: true`) never enter the ledger or change balances.
- Cancelled bills (`status: "cancelled"`) never affect customer outstanding or product purchase history.
- Payments dated earlier than a debt's creation date cannot allocate to that debt.

---

## 4. Permissions, Privacy & Offline Security

- **Owner (`role === "owner"`):** Full access to Customers, Details (all 5 tabs), Opening Balance, Receive Payment, Outstanding, Debt Aging, Collections, and Reconciliation. Respects `useFinancialPrivacy()` (`aparts-hide-sales-amounts`) by masking amounts as `₹••••`.
- **Employee (`role === "admin"`):**
  - Does **not** see `Outstanding` or `Collections` tabs or pages.
  - `buildCustomerViewItems` emits `financial: null`.
  - No balance badges, financial filters, financial sorts, `Receive Payment` actions, or `₹` symbols in DOM.
- **Production requirement (backend):** Client-side checks in preview mode are structural only. When connecting a backend, enforce role-based authorization on every API endpoint and ensure employee offline caches never sync customer ledger, opening balance, or receipt records.

---

## 5. Main app integration

### 5.1 Routes and navigation

The Phase 14 module was integrated on top of Phase 08.3 (`69ed194`). The main app loads `src/app/CustomerRoutePage.tsx` on demand. It uses the existing owner demo role, financial privacy preference and sidebar. Account selection uses browser history so Back restores the directory and its filters.

| Entry                           | Page                                   |
| ------------------------------- | -------------------------------------- |
| More → Customers                | `/customers`                           |
| Outstanding                     | `/customers/outstanding`               |
| Collections                     | `/customers/collections`               |
| Home → Payment or Payments menu | `/payments` opens customer collections |

The optional Vite development page `/customers-preview.html` provides test-only role switching and sample data reset. Its sample storage keys are shared with the main app on the same origin. Resetting the preview will clear those local customer records. No user authentication or bank verification is connected. The existing Phase 08 Dexie schema stays at v5. Switch on amount visibility before entering a receipt.

### 5.2 Shared Database / Storage Migration (Dexie & Future Backend)

- Replace `createCustomerRepository()` (`aparts.preview.customers.v1`) with an adapter reading/writing shared `parties`, `accounts (kind='customer')`, and `party_contacts` tables.
- Replace `createCustomerLedgerRepository()` (`aparts.preview.customer-ledger.v1`) with transactional Dexie / backend endpoints writing `opening_balances`, `receipts`, and `receipt_allocations` atomically.
- Never store financial balances inside contact records.

### 5.3 Future Billing, Sales & Returns Integration

- Import `CustomerSelector`, `CustomerSearch`, `CustomerForm`, `CustomerQuickView`, and `CustomerTypeBadge` from `src/customers`.
- **Immediate checkout payments:** Always create checkout receipts with `source: "immediate_sale"` so they are reflected in the customer ledger/bill without inflating debt `Collections` totals.
- **Returns:** Record approved returns as `return_credit` entries linked to `billId` and `returnedLines` so both ledger balances and customer product net quantities stay exact.
- **Anonymous retail walk-ins:** Never create customer records for fully paid anonymous walk-in sales.

---

## 6. Preview vs Production Behavior

| Capability                        | Current Preview (`customers-preview.html`) | Production Target                                                     |
| --------------------------------- | ------------------------------------------ | --------------------------------------------------------------------- |
| Persistence                       | `localStorage` (`aparts.preview.*`)        | Shared Dexie / server PostgreSQL with atomic DB transactions          |
| Auth / Role Guard                 | Preview toggle (`Owner` / `Employee`)      | Server-verified authentication & RBAC + isolated offline sync         |
| Sample Data                       | Deterministic fictional Kerala fixtures    | Real migrated shop records (zero sample data)                         |
| Opening Balance / Receipt Posting | Immutable once posted in local repository  | Immutable server-ledger events + controlled reversal workflow         |
| Payment Verification              | Manual Cash / UPI recording                | Manual recording (or future verified bank reconciliation if approved) |

---

## 7. Known Limitations & Pending Business Decisions

- **Physical Android device QA pending:** Verify soft keyboard overlap over `ReceivePaymentSheet`, `CustomerForm`, and `AddOpeningBalanceSheet` on low-end Android phones.
- **Large dataset UI virtualization:** Service-level search/collections over 1,000/5,000/3,000 records run in a few milliseconds; if live production directories exceed several hundred customers, add list virtualization (`@tanstack/react-virtual`, already used elsewhere in the repo) to `CustomerCard`/`OutstandingPage`/`CollectionsPage`.
- **Pending owner decisions:**
  1. Controlled reversal/correction workflow for posted receipts and opening balances.
  2. Policy for advance payments / negative customer credit balances.
  3. Whether registered retail customers need additional mandatory fields beyond `Customer Name`.
  4. Whether customer type switching (`Wholesale` ↔ `Retail`) should ever be allowed after transactions exist.
  5. Employee permissions for creating/editing non-financial customer contacts.
