# APARTS Marketing — Sales History & Invoice Management (Phase 13)

Isolated module implementing **Sales Summary**, **Sales History**, **Invoice Details**, **Payment Tracking (`Cash` / `UPI` due collections)**, **Receipt Preview**, **Compact Action Menu**, and **Read-only Cancellation Review**.

## Modules (`src/sales/`)

- **SalesDashboard:** Single compact 4-column summary panel (`Net Sales | Bills | Received | Due`) with expandable detailed breakdown (`Gross Sales`, `Discounts`, `Cash Received`, `UPI Received`, `Credit Issued`, `Collections (Later)`, `Returns`, `Cancelled`). Respects shared financial privacy toggle (`aparts-hide-sales-amounts`) and Owner-only revenue visibility.
- **SalesApp:** Sticky single-row Search + Filter button, `SalesFilterSheet` (date presets, custom range, staff, payment method/status, return status, retail/wholesale, amount range, sort), date-grouped compact mobile rows, responsive desktop table, and scroll-position preservation on return from details.
- **InvoiceDetailsPage & InvoicePrintView:** Read-only original posted invoice snapshots (zero purchase cost or profit exposed), payment/return history, Print / Save PDF (browser print) / Share / Copy Ref. Reprinting never creates new sales or stock movements.
- **ReceivePaymentModal & PaymentReceiptSheet:** Partial/full Cash and UPI due collections with confirmation step, `RCPT-xxxx` receipt preview, overpayment blocking, `operationId` idempotency, and isolated overlay persistence (`aparts.sales.previewOverlay.v1`).
- **CancelInvoiceModal:** Owner-only cancellation review showing affected stock and financial balances (`refundAssumed: false`). Displays a read-only disabled final action until the host provides an atomic reversal handler across Inventory, Customer Ledger, and Payments.

## Business Rules

- Integer-paise math throughout (`Gross - Discounts + Round-off = Net`; `Cash + UPI + Credit = Net`).
- Subsequent credit collections are **never** counted as new sales and **never** deduct inventory.
- Payment status (`paid` / `partial` / `unpaid` / `cancelled`) and return status (`none` / `partially_returned` / `returned`) stay strictly separate.
- Original posted invoice snapshots are immutable and never deleted.

## Preview & Validation

- Standalone preview: `sales-preview.html`
- Unit rule checks: `node --experimental-strip-types --test tests/sales.rules.test.ts`
