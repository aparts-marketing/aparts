# Product Details, Edit Product & History Module (`src/product-details/`)

Isolated, mobile-first **Product Details** (Phase 09.1), **Edit Product** (Phase 09.2), and **Product History & Actions** (Phase 09.3) module prepared against `champspprt/aparts` `main` (`67e29cc`) for seamless future integration into `/inventory/:sku`.

> **Scope note:** Implements the read-only Product Details screen, multi-image gallery with swipe navigation & reused fullscreen pinch-to-zoom viewer, stock status & warnings, privacy-aware pricing & owner-only margin calculation, dynamic specifications, 8 product quick actions, product metadata, loading/error/not-found states, mobile-first Edit Product screen, **Product History** (6 tabs, 12 activity types, filters, search, Activity Details modal, browser Back handling), and **owner-only Archive / Restore** confirmation flow inside `/product-details-preview.html`. Phase 09.4, live stock adjustments (Phase 10), Billing, Purchase creation (Phase 11), and backend services are intentionally deferred.

---

## 1. Module Structure

```text
product-details-preview.html                  # Isolated Vite dev preview (/product-details-preview.html)
src/product-details/
  types.ts                                    # ProductDetailsRecord, ownerOnly, specs, metadata, action handlers
  productDetailsUtils.ts                      # Pure helpers: formatOptionalPrice, margin, specs, photos, timestamps, role projection
  sampleProductDetails.ts                     # Isolated read-only sample enrichment + AP-9901 (negative stock) & AP-9902 (missing photo / ₹0 retail)
  editProductTypes.ts                         # EditProductFormValues, photo item, validation error & save result types
  editProductUtils.ts                         # Pure edit helpers: form prefill, dirty check, validation, duplicate check, category diff, applyEditValuesToRecord
  productHistoryTypes.ts                      # Phase 09.3 history tabs, 12 activity types, filters, diffs, archive result types
  productHistoryUtils.ts                      # Pure history helpers: dedupe, RBAC projection, Indian local date presets, sort, edit diff builder
  sampleProductHistory.ts                     # Isolated fictional sample history (source: "sample")
  productDetailsRepository.ts                 # Isolated localStorage repos (product-details.v1 & product-history.v1) with failure simulator
  ProductDetailsScreen.tsx                    # Responsive details screen + Product History + Activity Detail modal + Archive/Restore modal
  EditProductScreen.tsx                       # Single scrollable Edit Product form with sticky bottom actions & unsaved-changes guard
  preview.tsx                                 # Isolated preview wrapper (product picker, Owner/Employee, price modes, privacy toggle, simulate error, reset edits)
  index.ts                                    # Barrel exports for Codex integration
  components/
    ProductDetailsHeader.tsx                  # Sticky header: Back, name, SKU, category/subcategory, brand, Active/Archived, Edit, More
    ProductImageGallery.tsx                   # Primary photo, swipe nav, counter ("1 / 5"), thumbnails, fallback, reused ProductImageViewer
    ProductStockCard.tsx                      # Reuses StockStatusFormatter & StockStatusBadge; Counted vs Manual; low & negative warnings
    ProductPricingCard.tsx                    # Purchase (owner-only), Wholesale, Retail, MRP (if present), Margin (owner-only), PriceDisplayMode & masking
    ProductSpecificationsCard.tsx             # Model, part number, dynamic category-specific attributes, compatible models, description, role-safe notes
    ProductQuickActionsCard.tsx               # All 8 actions: Edit, Add to Bill, New Purchase, Adjust Stock, Mark as Damaged, View History, Archive / Restore
    ProductMetadataCard.tsx                   # Created date, Last updated date, Sync status, Product reference (omits missing fields)
    ProductMoreActionsSheet.tsx               # BottomSheet More menu: Copy SKU, Edit, Mark as Damaged, View History, Archive/Restore
    ProductDetailsStates.tsx                  # Loading skeleton, Product Not Found, and Load Error (with Retry)
    EditProductPhotoManager.tsx               # Camera/Gallery add, replace, reorder, set main, remove (>= 1 photo), 44px balanced rows, fullscreen preview
    ProductHistorySection.tsx                 # 6 tabs, search, activity type/date filters, sort toggle, timeline (< 1024px) & table (>= 1024px)
    ProductActivityDetailModal.tsx            # BottomSheet modal with complete applicable details & conditional original route link
    ProductArchiveConfirmModal.tsx            # Owner-only Archive/Restore confirmation with name, SKU, stock info, warnings, reason, error recovery
tests/
  product-details.test.ts                     # Phase 09.1 unit tests (7 tests)
  product-details.spec.ts                     # Phase 09.1 Playwright E2E (4 tests, 7 viewports)
  product-details-edit.test.ts                # Phase 09.2 unit tests (7 tests)
  product-details-edit.spec.ts                # Phase 09.2 Playwright E2E (3 tests, 7 viewports)
  product-details-history.test.ts             # Phase 09.3 unit tests (7 tests)
  product-details-history.spec.ts             # Phase 09.3 Playwright E2E (4 tests, 7 viewports)
  product-details-qa.test.ts                  # Phase 09.4 edge-case & 500-entry perf unit tests (5 tests)
docs/
  PRODUCT_DETAILS.md                          # This document
  PHASE_09_INTEGRATION.md                     # Codex integration instructions for /inventory/:sku and Phases 10–14
  PHASE_09_TEST_REPORT.md                     # Final QA, build, unit, E2E & known-issues report
```

---

## 2. Phase 09.3 History Data Model & Privacy Rules

- **6 Filter Tabs:** `All Activity`, `Purchases`, `Sales`, `Stock Movements`, `Price Changes`, `Product Updates`.
- **12 Activity Types:** `product_created`, `product_updated`, `opening_stock`, `purchase_received`, `sale_completed`, `sales_return`, `purchase_return`, `stock_adjustment`, `damaged_stock`, `price_updated`, `product_archived`, `product_restored`.
- **Sample vs Recorded Separation:** Every entry carries `source: "sample" | "recorded"`. Fictional preview entries are rendered with a subtle `"Sample"` badge and are **never** written into recorded storage or Dexie inventory tables.
- **Deduplication:** `dedupeHistoryEntries()` removes duplicate entries using stable `id` keys.
- **Strict RBAC Projection (`projectHistoryEntryForRole` applied BEFORE search/filtering):**
  - `purchase` price updates are completely omitted for Employees (never leaked via counts, search, tooltips, or modals).
  - `purchase_received` / `purchase_return` keep stock-in/out quantities and supplier reference, while stripping `unitRatePaise`, `discountPaise`, and `totalAmountPaise` for Employees.
  - `product_updated` diffs strip `purchasePricePaise` and `internalNotes`; entries with no remaining non-sensitive fields are omitted completely.
- **Manual & Negative Stock Safety:** Manual stock tracking (`AP-1005`) records `movementDirection: "level_change"` (`Medium → High`) and never invents numeric quantities. Negative stock (`AP-9901`) displays a prominent **`Review Required`** indicator.
- **Edit & Lifecycle History Safety:** `buildProductUpdateHistoryEntries()` generates readable diffs (never storing Base64/Blob image data) **only** after a successful, valid, non-noop save. Failed or cancelled edits/archives write zero history.
- **Archive & Restore (Owner-only):** Products are **never** permanently deleted. Confirmation displays product name, SKU, available stock info, warnings (including remaining stock & negative stock alerts), optional reason, outlined **Cancel**, and **Confirm Archive** / **Confirm Restore**. All SKUs, photos, and historical records are preserved. Synchronous `archiveLockRef` and `saveLockRef` guards prevent double submissions.
- **Browser Back Support:** Opening `ProductActivityDetailModal` pushes a history state so browser Back closes the modal first while preserving active history filters and scroll position.
- **Responsive Layout:** Timeline cards render below `1024px` (mobile & tablet portrait `768px` stay spacious and overflow-free); full 7-column aligned table renders at `>= 1024px` with zero horizontal scrolling.

---

## 3. Storage Keys (Isolated Preview Only)

| Storage Key                         | Purpose                                                                               |
| ----------------------------------- | ------------------------------------------------------------------------------------- |
| `aparts.preview.product-details.v1` | JSON-safe product edit & archive/restore overrides (strips session `blob:` URLs)      |
| `aparts.preview.product-history.v1` | Append-only deduplicated recorded edit, price-change, archive & restore history       |
| `aparts.inventory.priceDisplayMode` | Existing shared price visibility preference (`retail`, `wholesale`, `both`, `hidden`) |

---

## 4. Reused Shared Modules (No Shared Files Modified)

- `src/design-system` (`Button`, `StatusBadge`)
- `src/brand` (`BrandLogo` — Option 3 approved branding in preview header)
- `src/layout/Overlay` (`BottomSheet`)
- `src/home/CurrencyFormatter.ts` (`formatINRPaise`, `MASKED_AMOUNT`)
- `src/home/StockStatusBadge.tsx` (`StockStatusBadge`)
- `src/home/useFinancialPrivacy.ts` (`useFinancialPrivacy`)
- `src/image-viewer` (`ProductImageViewer`, `getProductPhotos`, `getNextPhotoIndex`, `SWIPE_NAV_THRESHOLD`)
- `src/inventory/StockStatusFormatter.ts` (`formatProductStockStatus`)
- `src/inventory/OptimizedProductImage.tsx` (`OptimizedProductImage`)
- `src/inventory/priceVisibility.ts` (`PRICE_DISPLAY_OPTIONS`, `getPriceDisplayOption`, `shouldShowRetailPrice`, `shouldShowWholesalePrice`, `readPriceDisplayMode`, `writePriceDisplayMode`)
- `src/inventory/productQuickActions.ts` (`getAddToBillAvailability`, `getStockActionLabel`)
- `src/inventory/inventoryData.ts` (`sampleInventoryProducts`, `InventoryProduct`)
- `src/products/DuplicateProductDetector.ts` (`validateProductNameAuthoritative`)
- `src/products/SimilarProductEngine.ts` (`SimilarProductEngine`)
- `src/products/CategoryAttributeConfig.ts` (`getFieldsForCategory`, `defaultCategoryAttributeDefinitions`)
- `src/products/CategoryData.ts` (`defaultCategoryCatalog`)
- `src/products/ProductPricingSection.tsx` (`parseOptionalPriceToPaise`)
- `src/products/DiscardChangesDialog.tsx` (`DiscardChangesDialog`)
- `src/products/CategoryChangeConfirmDialog.tsx` (`CategoryChangeConfirmDialog`)
- `src/products/CameraCaptureButton.tsx` (`CameraCaptureButton`)
- `src/products/GalleryPicker.tsx` (`GalleryPicker`)
- `src/products/MainPhotoBadge.tsx` (`MainPhotoBadge`)
- `src/products/ImageCompressionService.ts` (`processProductPhotoFile`)
- `src/products/photoLogic.ts` (`PHOTO_ERROR_MESSAGES`)

---

## 5. Verification Summary (Final Phase 09.4)

- **`npm test`:** `259 / 259` passed (`58` suites, `0` failed, `0` skipped) — includes Phase 09 (`26/26`: `7` + `7` + `7` + `5`).
- **`npm run build` (`tsc --noEmit && vite build`):** Passed with `0` TypeScript errors.
- **Strict unused audit (`tsc --noUnusedLocals --noUnusedParameters`):** `0` unused locals/parameters inside `src/product-details/` and `tests/product-details*`.
- **Prettier (`npx prettier --check`):** All Phase 09 files compliant.
- **`npm run test:ui` (Playwright full repo):** `127 / 128` passed — **`11 / 11` Phase 09 tests passed** across `320`, `360`, `390`, `430`, `768`, `1024`, and `1440px` (`1` unrelated pre-existing scroll-restore timing flake in `tests/routing.spec.ts:70`).
- Full details: see `docs/PHASE_09_TEST_REPORT.md`.

---

## 6. Created & Modified Files

- **Modified shared files:** **None**
- **Isolated files created:**
  - `product-details-preview.html`
  - `src/product-details/types.ts`
  - `src/product-details/productDetailsUtils.ts`
  - `src/product-details/sampleProductDetails.ts`
  - `src/product-details/editProductTypes.ts`
  - `src/product-details/editProductUtils.ts`
  - `src/product-details/productHistoryTypes.ts`
  - `src/product-details/productHistoryUtils.ts`
  - `src/product-details/sampleProductHistory.ts`
  - `src/product-details/productDetailsRepository.ts`
  - `src/product-details/ProductDetailsScreen.tsx`
  - `src/product-details/EditProductScreen.tsx`
  - `src/product-details/preview.tsx`
  - `src/product-details/index.ts`
  - `src/product-details/components/ProductDetailsHeader.tsx`
  - `src/product-details/components/ProductImageGallery.tsx`
  - `src/product-details/components/ProductStockCard.tsx`
  - `src/product-details/components/ProductPricingCard.tsx`
  - `src/product-details/components/ProductSpecificationsCard.tsx`
  - `src/product-details/components/ProductQuickActionsCard.tsx`
  - `src/product-details/components/ProductMetadataCard.tsx`
  - `src/product-details/components/ProductMoreActionsSheet.tsx`
  - `src/product-details/components/ProductDetailsStates.tsx`
  - `src/product-details/components/EditProductPhotoManager.tsx`
  - `src/product-details/components/ProductHistorySection.tsx`
  - `src/product-details/components/ProductActivityDetailModal.tsx`
  - `src/product-details/components/ProductArchiveConfirmModal.tsx`
  - `tests/product-details.test.ts`
  - `tests/product-details.spec.ts`
  - `tests/product-details-edit.test.ts`
  - `tests/product-details-edit.spec.ts`
  - `tests/product-details-history.test.ts`
  - `tests/product-details-history.spec.ts`
  - `tests/product-details-qa.test.ts`
  - `docs/PRODUCT_DETAILS.md`
  - `docs/PHASE_09_INTEGRATION.md`
  - `docs/PHASE_09_TEST_REPORT.md`
