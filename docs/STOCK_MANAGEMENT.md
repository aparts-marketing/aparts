# APARTS Marketing — Stock Management (Phase 10)

Isolated module implementing **Stock Adjustments**, **Damaged Stock**, **Stock Movement History**, and **Stock Reconciliation** using the existing APARTS design system.

## Modules (`src/stock-management/`)

- **Stock Adjustments (`StockAdjustmentModal`, `AdjustmentDetailSheet`):** `Add Stock`, `Remove Stock`, `Set Physical Count`, and `Manual Stock` status updates. Live before/after calculation, mandatory reason, negative-stock confirmation (never clamped to 0), unique `ADJ-xxxx` reference, IST timestamp, and idempotent `operationId`.
- **Damaged Stock (`DamagedStockModal`, `DamageDetailSheet`):** Quarantine tracking separated from sellable stock, compressed photo attachments (max 3, ≤640px JPEG), and partial/full resolution workflows:
  - **Restore to Sellable (`repair`):** Restores sellable stock only after explicit inspection confirmation.
  - **Dispose / Write off (`scrap`):** Clears quarantine without deducting sellable stock a second time.
  - **Return to Supplier (`supplier_return`):** Owner-only; clears quarantine and records dispatch reference separately from credit.
- **Stock Movement History (`StockMovementHistoryView`, `MovementDetailSheet`):** Unified audit trail supporting all 11 movement types (`opening_stock`, `purchase_received`, `sale`, `sales_return`, `purchase_return`, `stock_added`, `stock_removed`, `physical_count_correction`, `damaged_stock`, `stock_restoration`, `manual_status_change`), search, type/date/SKU filters, and read-only detail sheet. Unavailable external module entries are tagged `Sample`.
- **Stock Reconciliation (`StockReconciliationView`):** Compares recorded stock with physical counts, shows excess (`+`) and shortage (`−`), flags negative balances requiring review, and applies corrections as new `ADJ` + `MOV` records after confirmation and mandatory reason.

## Key Business Rules

- Manual stock products never receive invented piece quantities.
- Historical adjustment, damage, and movement records are never overwritten.
- `owner`: full access; `employee`: adjustments, damage recording, restore & dispose; `viewer`: read-only.
- Isolated browser storage key: `aparts.stockManagement.preview.v1` (non-destructively migrates Phase 10.1 records lacking `movements`).

## Preview & Tests

- Standalone preview: `stock-management-preview.html`
- Deep links: `?tab=adjustments|damaged|movements|reconciliation&sku=AP-1002&action=new_adjustment|record_damage|view_movements`
- Unit rule checks: `node --experimental-strip-types --test tests/stock-management.rules.test.ts`
