# Phase 10 Integration Guide

Contract for integrating `src/stock-management/` into the main APARTS Marketing application (Codex integration step).

## Host Entry & Build

- Add `stock-management-preview.html` to `vite.config.ts` `build.rollupOptions.input` if keeping the standalone preview in production builds.
- Mount `<StockManagementApp />` on `/stock-adjustments` (`initialTab="adjustments"`), `/damaged-stock` (`initialTab="damaged"`), and optional movement/reconciliation routes or tabs.

## Props & Launch Helpers

```tsx
import { StockManagementApp, parseStockLaunchParams } from "./stock-management";

<StockManagementApp
  role="owner" // "owner" | "employee" | "viewer"
  initialTab="adjustments" // "adjustments" | "damaged" | "movements" | "reconciliation"
  initialSku="AP-1002"
  initialAction="none" // "none" | "new_adjustment" | "record_damage" | "view_movements"
  callbacks={{
    onStockAdjusted(record, updatedProduct) {},
    onDamageRecorded(record, updatedProduct) {},
    onDamageResolved(record, entry, updatedProduct) {},
    onMovementRecorded(movement) {},
    onReconciliationApplied(adjustments, movements) {},
    onOpenProduct(sku) {},
  }}
/>
```

## Module Bridge Contracts (`src/stock-management/integration.ts`)

- **Inventory (`InventoryStockBridge`):** Reads live stock snapshot and syncs sellable/quarantine balances on mutation callbacks.
- **Phase 09 Product Details (`ProductDetailsStockBridge`):** Opens `new_adjustment`, `record_damage`, or `view_movements` with preselected `sku` (also supported via `parseStockLaunchParams(location.search)`).
- **Phase 11 Purchases (`PurchaseStockEvent`):** Emits `purchase_received` / `purchase_return` events with `operationId`, `reference`, `sku`, `quantity`, and `actor`.
- **Future Billing & Sales (`SalesStockEvent`):** Emits `sale` / `sales_return` events with the same idempotent `operationId` structure.

## Integrated Host Status

- **Routes (`src/app/App.tsx`, `src/app/routes.ts`, `src/app/StockManagementRoutePage.tsx`):**
  - `/stock-adjustments` → `<StockManagementApp initialTab="adjustments" />`
  - `/damaged-stock` → `<StockManagementApp initialTab="damaged" />`
  - `/stock-movements` → `<StockManagementApp initialTab="movements" />`
  - `/stock-reconciliation` → `<StockManagementApp initialTab="reconciliation" />`
  - Supports `?tab=adjustments|damaged|movements|reconciliation&sku=AP-1002&action=new_adjustment|record_damage|view_movements`.
  - Role switcher and `Reset Demo` remain isolated inside `stock-management-preview.html` (never exposed in the main app).
- **Entry Callbacks:**
  - **Inventory (`src/inventory/InventoryPage.tsx`):** `Adjust Stock` / `Update Stock Level` / `Set Opening Stock` routes sample products to `/stock-adjustments?sku=<SKU>&action=new_adjustment`. Persisted Dexie products (`isPersistedLocal`) stay on `/inventory/:sku` so real Dexie records are never mixed with sample `localStorage` data.
  - **Phase 09 Product Details (`src/app/ProductRoutePage.tsx`):** Wires `onAdjustStock` (`/stock-adjustments`), `onMarkDamaged` (`/damaged-stock`), and `onViewStockHistory` / header `Stock movements` button (`/stock-movements`) with preselected `sku`.
- **Standalone Build:** `stock-management-preview.html` is registered in `vite.config.ts` `build.rollupOptions.input`.

## Dexie v6 Atomic Migration Plan (Next Integration Step)

Currently, `src/stock-management/storage.ts` persists sample records strictly in `localStorage` (`aparts.stockManagement.preview.v1`), matching Phase 09, Phase 11, and Phase 14 sample isolation. `aparts-prototype` Dexie **v5** (native IndexedDB `50`) and Phase 07.5 Opening Stock rows in `stockMovements` remain untouched in this commit.

When connecting live persisted inventory, Purchases (Phase 11), and Billing/Sales to Dexie:

1. **Non-destructive Schema Upgrade (`version(6)` / native IndexedDB `60` in `src/data/apartsDb.ts`):**
   - Preserve `v1`–`v5` store definitions verbatim (`demo`, `catalogProducts`, `productPhotos`, `productCosts`, `priceHistory`, `stockMovements`, `productSubmissions`, `categories`, `subcategories`, `customFields`).
   - Add dedicated Phase 10 tables without mutating existing Phase 07.5 `stockMovements` Opening Stock records:
     - `stockAdjustments`: `"id, &reference, &operationId, productId, sku, type, timestamp"`
     - `damagedStock`: `"id, &reference, &operationId, productId, sku, status, damageDate, timestamp"`
     - `stockLedgerMovements`: `"id, &reference, &operationId, productId, sku, type, source, sourceReference, timestamp"` (or extend `stockMovements` with optional `reference`/`source`/`stockIn`/`stockOut`/`affectsSellableStock` via a non-destructive upgrade hook)
     - `damagePhotos`: `"id, damageId, createdAt"` (store compressed `Blob` objects instead of JPEG data URLs)
     - `stockSequences`: `"key"` (`"adj" | "dmg" | "mov" | "rec"` atomic monotonic counters replacing `nextAdjSeq` / `nextDmgSeq` / `nextMovSeq`)
     - `stockOperationIds`: `"&operationId, kind, createdAt"` (global idempotency ledger across adjustments, damages, resolutions, reconciliations, `PurchaseStockEvent`, and `SalesStockEvent`)

2. **Atomic `db.transaction("rw", ...)` Boundaries (`src/data/stockRepository.ts`):**
   - Keep **every validation and calculation rule** in pure functions inside `src/stock-management/stockRules.ts`:
     - Manual stock products never receive invented piece quantities (`quantityDelta: null`, `stockIn: null`, `stockOut: null`).
     - Negative balances are never clamped to `0` and always require explicit confirmation (`confirmNegative: true`).
     - Damaged stock deductions happen once on recording; `scrap` and `supplier_return` clear quarantine without deducting sellable stock a second time; `repair` restores sellable stock only when `inspectionConfirmed: true`.
     - Role guards enforced on the server once auth exists (`owner`: full; `employee`: adjust/damage/repair/scrap; `viewer`: read-only; `supplier_return`: owner-only).
   - Execute each mutation in a single Dexie read-write transaction over `[db.catalogProducts, db.stockAdjustments, db.damagedStock, db.stockLedgerMovements, db.stockSequences, db.stockOperationIds]`:
     - First check `stockOperationIds.get(input.operationId)` — return `{ duplicate: true }` cleanly on retry/double-tap.
     - Read fresh `catalogProducts` row inside the transaction, call the pure rule helper from `stockRules.ts`, write updated `stock`, insert immutable `ADJ`/`DMG`/`MOV` record(s), increment `stockSequences`, and write `operationId`.
     - Append new `ADJ` + `MOV` rows on reconciliation and damage resolution — never overwrite historical records.

3. **Module Sync & External Events:**
   - Trigger `ProductCatalogContext.refreshCatalog()` + `BroadcastChannel` (`aparts-catalog-sync`) after commit so Inventory, Low Stock Alerts, and Product Details update immediately.
   - Map `PurchaseStockEvent` (Phase 11) and `SalesStockEvent` (future Billing/Sales) directly into `stockLedgerMovements` with their own `operationId` and remove `isSampleExternal: true` placeholder seed rows only when those modules emit live events.

