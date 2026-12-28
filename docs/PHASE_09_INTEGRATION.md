# Codex Integration Guide — Phase 09 (09.1–09.4 Product Details, Edit, History & Actions)

This guide explains how to connect the isolated **`src/product-details/`** module into the existing **`/inventory/:sku`** route (`src/app/ProductDetailPlaceholderPage.tsx`), persist **Edit Product**, **Archive / Restore**, and **Product History** atomically inside Dexie **`aparts-prototype`**, and prepare integration hooks for **Phases 10, 11, 12, 13, and 14**.

---

## 1. Current Isolation Baseline

- **Based on branch/commit:** `champspprt/aparts` `main` (`67e29cc`)
- **Modified shared files in Phases 09.1–09.4:** **None**
- **New dependencies:** **None**
- **Standalone preview:** `http://localhost:5173/product-details-preview.html` (Vite dev server)

---

## 2. History Data Mapping & Integration Sources

| History Source        | `ProductActivityType`                                     | Codex Integration Source                                                                                                                             |
| --------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stock movements       | `opening_stock`, `stock_adjustment`, `damaged_stock`      | Phase 10 `db.stockMovements` (read-only; preserve `level_change` for manual tracking without inventing piece counts)                                 |
| Purchases             | `purchase_received`, `purchase_return`                    | Phase 11 Suppliers & Purchases repository (set `isOwnerOnlyFinancial: true` so purchase rates & totals never leak to employees)                      |
| Sales & Customers     | `sale_completed`, `sales_return`                          | Phase 12 Billing / Phase 13 Sales module; populate `partyName` from Phase 14 Customers (leave blank/`"Walk-in Customer"` for anonymous retail bills) |
| Price & Product edits | `price_updated`, `product_updated`                        | Generated via `buildProductUpdateHistoryEntries()` inside the same `rw` transaction as `db.catalogProducts.update()`                                 |
| Lifecycle             | `product_created`, `product_archived`, `product_restored` | Recorded atomically alongside `db.catalogProducts` writes (never delete products permanently)                                                        |

---

## 3. Action Callbacks for Phases 10, 11 & 12

Pass these optional callbacks into `ProductDetailsScreen.actions`:

```ts
actions={{
  onEditProduct: (product) => setIsEditing(true),
  onAddToBill: (product) => addToActiveBill(product),             // Phase 12 (gated by getAddToBillAvailability)
  onNewPurchase: (product) => navigate(`/purchases/new?sku=${...}`), // Phase 11
  onAdjustStock: (product) => openStockAdjustmentSheet(product),  // Phase 10
  onMarkDamaged: (product) => openDamagedStockSheet(product),     // Phase 10
  onViewHistory: () => scrollToHistorySection(),                  // Optional override (auto-scrolls by default when historyEntries passed)
  onConfirmArchive: async (product, reason) => {                  // Owner-only!
    // Update db.catalogProducts.update(id, { archived: true, updatedAt })
    // + append product_archived history entry in ONE Dexie rw transaction
  },
  onConfirmRestore: async (product, reason) => {                  // Owner-only!
    // Update db.catalogProducts.update(id, { archived: false, updatedAt })
    // + append product_restored history entry in ONE Dexie rw transaction
  },
  onNavigateOriginalTransaction: (route) => navigate(route),      // Only set entry.originalRoute when route truly exists!
}}
```

Unwired callbacks automatically render an honest `"Soon"` pill and open a non-simulating `"Coming soon"` dialog.

---

## 4. Atomic Dexie Persistence Checklist (Edit, Archive, History & Photos)

1. **Product Edit Save:** Update `db.catalogProducts` (never overwrite `id`, `sku`, `createdAt`, or `stock.qty`/`stock.mode`), update `db.productCosts` **only** when `role === "owner"`, persist `db.productPhotos` changes, and append entries returned by `buildProductUpdateHistoryEntries()` **inside one `rw` transaction**.
2. **Photo Safety:** Only delete removed `db.productPhotos` rows after the transaction commits. Keep `revokeBlobUrlsOnUnmount={false}` when displaying catalog-managed `blob:` URLs.
3. **Archive / Restore:** Enforce `role === "owner"` in both UI and backend API. Never delete historical transactions, photos, or SKUs. Archived products must stay hidden from active selection (`archived !== true`) while remaining searchable under Archived filters.
4. **History Storage:** Use a dedicated `productHistory` table (or append-only event log synced from server). Never embed Base64/Blob images inside history diffs — `buildProductUpdateHistoryEntries()` stores readable summaries (`"3 photos (Main: ...)"`) only.
5. **Deduplication:** Store stable unique IDs (e.g., `opId`-derived IDs) so retried offline syncs never create duplicate history entries.

---

## 5. Backend Security Requirements

Client-side RBAC projection (`projectProductDetailsForRole` and `projectHistoryEntryForRole`) is **not** a substitute for server enforcement:

- Strip `purchasePricePaise`, `internalNotes`, `purchase_received`/`purchase_return` monetary fields, and `price_updated` rows where `priceType === "purchase"` on the **backend API** and from **employee offline sync payloads**.
- Enforce server-side `owner` authorization for `archive`, `restore`, `purchase` updates, and financial reports.
- Maintain append-only audit timestamps using server UTC ISO timestamps once online sync is introduced.

---

## 6. Preserving Inventory State & Preview Cleanup

- Keep `navigate(-1)` when `hasInternalHistory()` is true so `useInventoryScrollRestoration`, `useInventoryViewMode`, `useInventoryFilters`, `useInventorySort`, and search query remain intact.
- `product-details-preview.html`, `src/product-details/preview.tsx`, `src/product-details/productDetailsRepository.ts`, and `src/product-details/sampleProductHistory.ts` are **development-only** preview modules. Do **not** link them from normal app navigation (`src/more/menuConfig.ts` or `src/app/routes.ts`).

## Main app integration

The app now routes /inventory/:sku through ProductRoutePage. Demo SKUs use the existing inventory seed and separate app-prefixed storage. Archived demo products can be reopened from Inventory. Newly edited photos are session-only. Persisted Dexie products retain their existing details and opening-stock flow pending transactional editing and durable photo handling. The standalone preview still runs on the development server. Its reset control does not reset main app demo edits.
