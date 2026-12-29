# മാറ്റങ്ങൾ

## Cloudflare Workers deployment fix

- Worker `aparts`-ന് explicit Wrangler static-assets config, SPA fallback; Pages rewrite source സംരക്ഷിച്ച് Workers output-ൽ മാത്രം നീക്കം ചെയ്യുന്നു (error 100324).
- Node 24-ൽ പുതിയ `workersAssets.test.ts` വിജയിച്ചു (1/1). പൂർണ്ണ build/UI suite ഈ മാറ്റത്തിനുശേഷം ഇവിടെ നടത്തിയിട്ടില്ല; Cloudflare deployment സ്ഥിരീകരിക്കണം.

## Phase 13 · സെയിൽസ് മാനേജ്മെന്റും ഇൻവോയ്സ് ചരിത്രവും (Sales History & Invoice Management)

- **ZIP ഇന്റഗ്രേഷൻ (`src/sales/`, `sales-preview.html`, `docs/SALES.md`, `docs/PHASE_13_INTEGRATION.md`, `tests/sales.rules.test.ts`):**
  - `MANIFEST.json`-ലെ 20 ഫയലുകൾ നിലവിലുള്ള Phase 08/09/10/11/12/14 ഫയലുകളും സമാനമായ `public/branding/favicon.*` ഫയലുകളും Dexie v5 ഡാറ്റയും മാറ്റാതെ ചേർത്തു.
  - `vite.config.ts`-ൽ `"sales-preview": "sales-preview.html"` പ്രൊഡക്ഷൻ ബിൽഡ് ഇൻപുട്ടായി ചേർത്തു.
- **റൂട്ടിംഗും സംയോജനവും:**
  - പുതിയ `src/app/SalesRoutePage.tsx` വഴി `/sales` റൂട്ട് (`src/app/App.tsx`) `SalesApp`-ലേക്ക് ബന്ധിപ്പിച്ചു (`onViewCustomer` → `/customers`, `onSalesReturn` → `/sales-returns`).
  - `Owner`/`Staff`/`View` റോൾ മാറ്റം `sales-preview.html`-ൽ മാത്രം നിലനിർത്തി.
  - പഴയ ബിൽ സ്നാപ്പ്ഷോട്ടുകൾ മാറ്റാതെയും `aparts.sales.previewOverlay.v1` വേറിട്ടു സൂക്ഷിച്ചും `Dexie v5` സംരക്ഷിച്ചു.
- **പരിശോധനകൾ:**
  - `npm test`: **`268/268`** വിജയിച്ചു (`60` സ്യൂട്ടുകൾ, `tests/sales.rules.test.ts` ഉൾപ്പെടെ).
  - `npm run build` (`tsc --noEmit && vite build`): വിജയിച്ചു (`dist/sales-preview.html` ഉൾപ്പെടെ).
  - Playwright (`/usr/bin/google-chrome`): `sales.spec.ts` (**`3/3`**, `320px`–`1440px` `0px` ഓവർഫ്ലോ), `routing.spec.ts` (**`3/3`**).
  - **നടത്താത്തവ:** Node 24 (ഈ VM-ൽ `v22.23.5`), മറ്റ് പഴയ Playwright `.spec.ts` ഫയലുകൾ, ഭൗതിക Android ഫോൺ പരിശോധന.

## Phase 12 · ബില്ലിംഗും POS-ഉം (Billing, Checkout, Payments & Demo Invoice)

- **ZIP ഇന്റഗ്രേഷൻ (`src/billing/`, `billing-preview.html`, `docs/BILLING.md`, `docs/PHASE_12_INTEGRATION.md`):**
  - `BILLING_FILE_MANIFEST.txt`-ലെ 20 പ്രോജക്ട് ഫയലുകൾ നിലവിലുള്ള Phase 08/09/10/11/14 ഫയലുകളും Dexie v5 ഡാറ്റയും മാറ്റാതെ ചേർത്തു.
  - [vite.config.ts](vite.config.ts)-ൽ `"billing-preview": "billing-preview.html"` പ്രൊഡക്ഷൻ ബിൽഡ് ഇൻപുട്ടായി ചേർത്തു.
- **റൂട്ടിംഗും UI ഇന്റഗ്രേഷനും:**
  - പുതിയ `src/app/BillingRoutePage.tsx` വഴി `/billing` റൂട്ട് (`src/app/App.tsx`) `BillingPage`-ലേക്ക് ബന്ധിപ്പിച്ചു; `Owner`/`Staff` റോൾ മാറ്റം `billing-preview.html`-ൽ മാത്രം നിലനിർത്തി.
  - `BillingPage.tsx`, `CheckoutSummaryView.tsx`, `ReviewBillView.tsx` എന്നിവയിൽ `stickyBottomOffsetClass` (ഡീഫോൾട്ട് `"bottom-0"`) ചേർത്ത് പ്രധാന ആപ്പിൽ `MobileBottomNav`-ന് മുകളിലായി സ്റ്റിക്കി കാർട്ട്/റിവ്യൂ/കൺഫേം ബാറുകളും ഡെസ്‌ക്ടോപ്പിൽ `lg:sticky` സ്ഥാനവും ഉറപ്പാക്കി.
  - `src/billing/invoicePrint.css`-ൽ `.invoice-print-shell` പ്രിന്റ് ചെയ്യുമ്പോൾ പ്രധാന ആപ്പിന്റെ ഹെഡർ, സൈഡ്ബാർ, താഴത്തെ നാവിഗേഷൻ എന്നിവ മറയ്ക്കാനുള്ള നിയമങ്ങൾ ചേർത്തു.
  - എല്ലാ ബിസിനസ് ഡാറ്റയും വേറിട്ട `aparts.billing.*.v1` ബ്രൗസർ സ്റ്റോറേജിൽ (`INV-DEMO-*`) സൂക്ഷിക്കുന്നു.
- **പരിശോധനകൾ:**
  - `npm test`: **`264/264`** വിജയിച്ചു (`59` സ്യൂട്ടുകൾ).
  - `npm run build` (`tsc --noEmit && vite build`): വിജയിച്ചു (`dist/billing-preview.html` ഉൾപ്പെടെ).
  - Playwright (`/usr/bin/google-chrome`): `billing.spec.ts` (**`3/3`**), `sorting-global-search.spec.ts` (**`2/2`**), `quick-actions.spec.ts` (**`3/3`**), `routing.spec.ts` (**`3/3`**), `layout.spec.ts` (**`1/1`**), `sidebar.spec.ts` (**`1/1`**); `320px`–`1440px` വ്യൂപോയിന്റുകളിൽ `0px` ഓവർഫ്ലോ.
  - **നടത്താത്തവ:** Node 24 (ഈ VM-ൽ `v22.23.5`), മറ്റ് പഴയ Playwright `.spec.ts` ഫയലുകൾ, യഥാർഥ തെർമൽ/A4 പ്രിന്റർ & Android ഫോൺ പരിശോധന.

## Phase 10 · സ്റ്റോക്ക് മാനേജ്മെന്റ് (Stock Adjustments, Damaged Stock, Movement History & Reconciliation)

- **മൊബൈൽ UI പരിഷ്കരണങ്ങൾ (`aparts-phase-10-stock-management-mobile-refined.zip`):**
  - പുതിയ `src/stock-management/CompactUI.tsx` (`CompactSummaryBar`, `FilterTriggerButton`, `FilterSheet`, തീയതി പ്രീസെറ്റുകളും IST ഗ്രൂപ്പിംഗും, `StickyBottomAction`, `useKeyboardOpen`).
  - `StockManagementApp.tsx`, `StockMovementHistoryView.tsx`, `StockReconciliationView.tsx`, `preview.tsx` — സ്ക്രോളിംഗ് ഇല്ലാത്ത 4-കോളം മൊബൈൽ ടാബ് ബാർ (`Adjust`, `Damaged`, `History`, `Verify`), കോംപാക്റ്റ് `FilterSheet`, തീയതി-ഗ്രൂപ്പ് ലിസ്റ്റുകൾ, കോംപാക്റ്റ് പ്രിവ്യൂ ഹെഡർ (`Owner`/`Staff`/`View`, `aria-label="Reset sample data"`).
  - `StockManagementRoutePage.tsx`-ൽ `stickyBottomOffsetClass="bottom-[calc(69px+env(safe-area-inset-bottom))] lg:bottom-0"` നൽകി പ്രധാന ആപ്പിലെ `MobileBottomNav`-ന് മുകളിൽ സ്റ്റിക്കി CTA ഉറപ്പാക്കി; മൊബൈൽ വ്യൂവർ മോഡിനായി `Read-only role` ബാഡ്ജും ടോസ്റ്റിന് `lg:bottom-6` / safe-area ഓഫ്സെറ്റും ചേർത്തു.
  - പരിശോധനകൾ: `npx tsc --noEmit` വിജയിച്ചു, `npm test` **`264/264`**, `npm run build` വിജയിച്ചു, Playwright `stock-management.spec.ts` (**`4/4`**), `product-quick-actions.spec.ts` (**`2/2`**), `routing.spec.ts` (**`3/3`**).
- **ZIP ഇന്റഗ്രേഷൻ (`src/stock-management/`, `stock-management-preview.html`, `docs/STOCK_MANAGEMENT.md`, `docs/PHASE_10_INTEGRATION.md`, `tests/stock-management.rules.test.ts`):**
  - `MANIFEST.json`-ലെ `20` ഫയലുകൾ പരിശോധിച്ച് നിലവിലുള്ള Phase 08/09/11/14 ഫയലുകളും സമാനമായ `public/branding/favicon.*` ഫയലുകളും Dexie v5 ഡാറ്റയും മാറ്റാതെ ചേർത്തു.
  - സ്റ്റാൻഡ്‌അലോൺ പ്രിവ്യൂ പ്രൊഡക്ഷൻ ബിൽഡിൽ ലഭിക്കാൻ `vite.config.ts`-ൽ `"stock-management-preview": "stock-management-preview.html"` ചേർത്തു; മൊബൈൽ വീതിയിൽ `Reset Demo` ബട്ടണിന് `aria-label="Reset Demo"` ചേർത്തു.
- **റൂട്ടിംഗും എൻട്രി കോൾബാക്കുകളും:**
  - `src/app/StockManagementRoutePage.tsx` വഴി `/stock-adjustments`, `/damaged-stock`, `/stock-movements`, `/stock-reconciliation` റൂട്ടുകൾ (`src/app/App.tsx`, `src/app/routes.ts`) ബന്ധിപ്പിച്ചു.
  - `InventoryPage.tsx` & `ProductQuickActions.tsx` — സാമ്പിൾ ഉൽപ്പന്നങ്ങൾക്ക് `Adjust Stock` ക്ലിക്ക് ചെയ്യുമ്പോൾ `/stock-adjustments?sku=<SKU>&action=new_adjustment` തുറക്കുന്നു (മൊബൈൽ ഹിസ്റ്ററി-ബാക്ക്ഡ് ബോട്ടം ഷീറ്റിലെ `navigate(-1)` റേസ് `replaceSheetEntry` വഴി പരിഹരിച്ചു); `isPersistedLocal` Dexie ഉൽപ്പന്നങ്ങൾ അവയുടെ `/inventory/:sku` പേജിൽ തന്നെ തുടരുന്നു.
  - `ProductRoutePage.tsx` (Phase 09) — `onAdjustStock`, `onMarkDamaged`, `onViewStockHistory`, ഹെഡറിലെ `Stock movements` ബട്ടൺ എന്നിവ പ്രീ-സെലക്റ്റ് ചെയ്ത SKU-വുമായി ബന്ധിപ്പിച്ചു.
  - `StockManagementApp.tsx` ടോസ്റ്റ് മൊബൈൽ `MobileBottomNav`-ന് മുകളിൽ സുരക്ഷിതമായി (`bottom-[calc(80px+env(safe-area-inset-bottom))] lg:bottom-6`) കാണിക്കുന്നു.
- **ബിസിനസ് നിയമങ്ങളും Dexie v6 പ്ലാനും:**
  - എല്ലാ ബിസിനസ് നിയമങ്ങളും `src/stock-management/stockRules.ts`-ൽ നിലനിർത്തി (മാന്വൽ സ്റ്റോക്കിന് എണ്ണം അനുമാനിക്കില്ല, കേടായ സ്റ്റോക്കിന് ഇരട്ട കിഴിവോ പരിശോധനയില്ലാത്ത റീസ്റ്റോറോ ഇല്ല, നെഗറ്റീവ് സ്റ്റോക്ക് `0` ആക്കില്ല, `supplier_return` `owner`-ന് മാത്രം, എക്സ്റ്റേണൽ സീഡ് എൻട്രികൾ `Sample`).
  - നിലവിലെ `aparts-prototype` Dexie v5 സംരക്ഷിച്ച്, വിശദമായ Dexie v6 അറ്റോമിക് മൈഗ്രേഷൻ പ്ലാൻ `docs/PHASE_10_INTEGRATION.md`-ൽ രേഖപ്പെടുത്തി.
- **പരിശോധനകൾ:**
  - `npm test`: **`264/264`** വിജയിച്ചു (`59` സ്യൂട്ടുകൾ, `tests/stock-management.rules.test.ts`-ലെ `5/5` ഉൾപ്പെടെ).
  - `npm run build` (`tsc --noEmit && vite build`): വിജയിച്ചു (`dist/stock-management-preview.html` ഉൾപ്പെടെ).
  - Playwright (`/usr/bin/google-chrome`): `stock-management.spec.ts` (**`4/4`**), `product-quick-actions.spec.ts` (**`2/2`**), `routing.spec.ts` (**`3/3`**), `product-details-main.spec.ts` (**`1/1`**), `more.spec.ts` (**`1/1`**); `320px`, `390px`, `768px`, `1024px`, `1440px` വ്യൂപോയിന്റുകളിൽ `0px` ഓവർഫ്ലോ സ്ഥിരീകരിച്ചു.
  - **നടത്താത്തവ:** പൂർണ്ണ Playwright സ്യൂട്ടിലെ മറ്റു പഴയ `.spec.ts` ഫയലുകൾ, Node 24 (ഈ VM-ൽ `v22.23.5`), ഭൗതിക Android ഫോൺ പരിശോധന.

## Phase 14.1–14.4 · ഉപഭോക്താക്കളും കുടിശ്ശികയും

- More → Customers വഴി ഉപഭോക്താക്കളെ ചേർക്കാനും പഴയ കടം തീയതി സഹിതം രേഖപ്പെടുത്താനും ലെഡ്ജർ കാണാനും കഴിയും. Outstanding വഴി കുടിശ്ശികയുടെ പഴക്കം പരിശോധിക്കാം. Home → Payment വഴി പിരിവുകൾ തുറക്കാം.
- സാമ്പിൾ Cash/UPI രസീത് പഴയ കടം മുതൽ അല്ലെങ്കിൽ തിരഞ്ഞെടുത്ത ബില്ലുകൾക്ക് നീക്കിവയ്ക്കാം. തുകകൾ മറച്ചിരിക്കുമ്പോൾ Receive Payment തുറക്കാൻ ആദ്യം അവ കാണിക്കണം.
- Quick View കണക്കുകളിൽ പഴയ കടം വിൽപ്പനയിൽ നിന്നും റിട്ടേൺ ക്രെഡിറ്റ് പിരിവിൽ നിന്നും വേർതിരിച്ചു. നിലവിലെ സ്ക്രീനുകൾക്ക് അനുസരിച്ച് ലേഔട്ട്, സ്റ്റോക്ക് അലേർട്ട് ടെസ്റ്റുകൾ പുതുക്കി.

## Phase 08.3 · കസ്റ്റം ഫീൽഡുകളും ഡൈനാമിക് സവിശേഷതകളും (Custom Fields & Dynamic Specifications)

- **Dexie v5 നോൺ-ഡിസ്ട്രക്റ്റീവ് മൈഗ്രേഷൻ & റെപ്പോസിറ്ററി (`src/data/`):**
  - `apartsDb.ts` (`v1`–`v4` പട്ടികകൾ സംരക്ഷിച്ച് `version(5)` / native `50` — പുതിയ `customFields` പട്ടിക + `CatalogProductRecord.customFieldMeta` സംഖ്യാമൂല്യവും യൂണിറ്റും വേർതിരിച്ച്, സ്ഥിരമായ `optionIds`, `booleanValue: false` സംരക്ഷണം).
  - `customFieldRules.ts` (8 ഫീൽഡ് ടൈപ്പുകൾ: `text`, `textarea`, `number`, `decimal`, `dropdown`, `multiselect`, `boolean`, `measurement`; 18 സ്റ്റാൻഡേർഡ് യൂണിറ്റുകൾ + കസ്റ്റം യൂണിറ്റ്; Phase 07.4 സ്റ്റാറ്റിക് ഫീൽഡുകളുടെ സുരക്ഷിത മൈഗ്രേഷൻ + `Mixer Grinder Motor/Coupler`, `Washing Machine Belt`, `Refrigerator Compressor`, `Fan Capacitor` റിയലിസ്റ്റിക് സാമ്പിൾ കോൺഫിഗറേഷനുകൾ; സ്റ്റാൻഡേർഡ് ഫീൽഡ് ഡ്യൂപ്ലിക്കേറ്റ് & സ്കോപ്പ് ഡ്യൂപ്ലിക്കേറ്റ് തടയൽ; സേവ് ചെയ്ത മൂല്യമുള്ളപ്പോൾ പൊരുത്തപ്പെടാത്ത തരം/പ്രാഥമിക യൂണിറ്റ് ലോക്ക്).
  - `customFieldRepository.ts` & `CustomFieldCatalogContext.tsx` (ഒരിക്കൽ മാത്രം ഓർഫൻ-രഹിത സീഡിങ്, CRUD, ഡ്യൂപ്ലിക്കേഷൻ, ഓർഡർ സംഭരണം, ആർക്കൈവ്/റീസ്റ്റോർ, `BroadcastChannel` ക്രോസ്-ടാബ് സിങ്ക്).
- **UI ഘടകങ്ങൾ & സംയോജനം:**
  - `CategoryDetailsPage.tsx` (`Subcategories` | `Custom Fields` ടാബുകൾ, `SubcategoryActionMenu`-ൽ `Manage Custom Fields`, വേറെ സൈഡ്ബാർ മെനു ഇല്ല).
  - `CustomFieldsTab.tsx`, `CustomFieldFormModal.tsx` (തത്സമയ `DynamicAttributeField` പ്രിവ്യൂ, ഡീഫോൾട്ടായി കൊളാപ്സ് ചെയ്ത `Advanced Options`), `CustomFieldOptionsEditor.tsx` (ചേർക്കൽ/റീനെയിം/ഓർഡർ/ആർക്കൈവ്/റീസ്റ്റോർ), `CustomFieldActionMenu.tsx` (റീനെൻഡറിങ്ങിൽ പോപ്പോവർ അബദ്ധത്തിൽ അടയാതിരിക്കാൻ rAF സ്ക്രോൾ ലിസണർ), `ArchiveCustomFieldDialog.tsx`.
  - `AddProductPage.tsx`, `DynamicAttributeField.tsx`, `useProductAttributes.ts`, `CategoryAttributeConfig.ts` — തത്സമയ കാറ്റഗറി/ഇൻഹെറിറ്റഡ് + സബ്കാറ്റഗറി ഫീൽഡ് റെൻഡറിങ്, `textarea`, ന്യൂമറിക് യൂണിറ്റ് സഫിക്സ്, തിരയാവുന്ന മൾട്ടിസെലക്ട്, ആർക്കൈവ് ചെയ്ത തിരഞ്ഞെടുത്ത ഓപ്ഷനുകളുടെ സംരക്ഷണം.
  - `productSearch.ts` (18 യൂണിറ്റുകൾക്ക് കൃത്യമായ ടോക്കൺ സമീകരണം; Unicode `µF`/`Ω` ബൗണ്ടറി ഫിക്സ്), `productFilterEngine.ts` + `DynamicAttributeFilter.tsx` + `InventoryFilterSheet.tsx` + `InventoryPage.tsx` (`filterable: false` ഒഴിവാക്കൽ, ന്യൂമറിക് Min/Max റേഞ്ച് ഫിൽറ്റർ), `ProductQuickPreview.tsx` (`showInPreview`), `ProductDetailPlaceholderPage.tsx`.
- **പരിശോധനകൾ & ബിൽഡ്:**
  - `npm test`: **`154/154`** വിജയിച്ചു (`35` സ്യൂട്ടുകൾ, `tests/custom-fields.test.ts`-ലെ 6 പുതിയ ടെസ്റ്റുകൾ ഉൾപ്പെടെ).
  - `npm run build`: വിജയിച്ചു (`tsc --noEmit && vite build`, `977ms`; `dist/assets/main-C3hkJa0a.js`: `681.62 kB` raw / `165.69 kB` gzip).
  - Playwright (`/usr/bin/google-chrome`): `custom-fields.spec.ts` (**`4/4`**), `phase075-save-stock.spec.ts` (**`5/5`**, `v1 → v5` native `50`), `categories.spec.ts` (**`3/3`**), `subcategories.spec.ts` (**`4/4`**), `add-product.spec.ts` (**`4/4`**), `product-pricing-specs.spec.ts` (**`5/5`**), `inventory.spec.ts` (**`2/2`**), `product-filters.spec.ts` (**`2/2`**), `sidebar.spec.ts` (**`1/1`**).

## Phase 08.2 · സബ്കാറ്റഗറി മാനേജ്മെന്റ് (Subcategory Management)

- **Dexie v4 നോൺ-ഡിസ്ട്രക്റ്റീവ് മൈഗ്രേഷൻ & റെപ്പോസിറ്ററി (`src/data/`):**
  - `apartsDb.ts` (`v1`–`v3` പട്ടികകൾ സംരക്ഷിച്ച് `version(4)` / native `40` — പുതിയ `subcategories` പട്ടിക: `id, parentId, &[parentId+nameKey], archived, createdAt`).
  - `subcategoryRepository.ts` (`seedSubcategoriesIfNeeded` — 39 റിയലിസ്റ്റിക് സ്പെയർ-പാർട്സ് സബ്കാറ്റഗറികൾ, `others` ശൂന്യം, `Mixer Grinder` & `Washing Machine` രണ്ടിനും `Motor`, നിലവിലുള്ള ഉൽപ്പന്നങ്ങളിലെ സബ്കാറ്റഗറി സംരക്ഷണവും ഓർഫൻ തടയലും; `createSubcategoryAtomic`, `updateSubcategoryAtomic` — ലിങ്ക് ചെയ്ത ഉൽപ്പന്നങ്ങളുള്ളപ്പോൾ പേരന്റ് മാറ്റം തടയുന്നു, `setSubcategoryArchivedAtomic` — വ്യക്തിഗത ആർക്കൈവ് നില മാത്രം മാറ്റുന്നു).
  - `CategoryCatalogContext.tsx`, `ProductCatalogContext.tsx`, `productRepository.ts` — തത്സമയ `subcategoriesByParentId`, `subcategoryNameById`, പേരന്റ് ആർക്കൈവ് ഇൻഹെറിറ്റൻസ് (പേരന്റ് ആർക്കൈവ് ചെയ്താൽ പുതിയ ഉൽപ്പന്ന തിരഞ്ഞെടുപ്പിൽ നിന്ന് മറയ്ക്കുന്നു; റീസ്റ്റോർ ചെയ്യുമ്പോൾ വ്യക്തിഗത സബ്കാറ്റഗറി ആർക്കൈവ് നിലകൾ സംരക്ഷിക്കുന്നു).
- **UI ഘടകങ്ങൾ & സംയോജനം:**
  - `CategoryDetailsPage.tsx` (`/categories/:categoryId` — `Categories` സൈഡ്ബാർ ഹൈലൈറ്റ് നിലനിർത്തി വേറെ `Subcategories` മെനു ഐറ്റം ചേർക്കാതെ), `SubcategoryFormModal.tsx`, `SubcategoryActionMenu.tsx`, `ArchiveSubcategoryDialog.tsx`, `subcategoryRules.ts`.
  - `CategoriesPage.tsx` — തത്സമയ സബ്കാറ്റഗറി എണ്ണം, കാർഡ്/വരി ടാപ്പ് & `Manage Subcategories` ആക്ഷൻ.
  - `AddProductPage.tsx`, `ProductForm.tsx`, `SubcategorySelector.tsx`, `SearchableSelectionSheet.tsx` — ഇൻലൈൻ `+ Add Subcategory` ആക്ഷൻ (ഫോം വിവരങ്ങളും ഫോട്ടോകളും നഷ്ടപ്പെടാതെ ഓട്ടോ-സെലക്ട്).
  - `InventoryPage.tsx`, `ProductListCard.tsx`, `ProductQuickPreview.tsx` — `?category=<id>&subcategory=<id>` ഫിൽറ്ററിങ്, ആർക്കൈവ് ചെയ്ത സബ്കാറ്റഗറി ബാനർ, `Category › Subcategory` പ്രദർശനം.
- **പരിശോധനകൾ & ബിൽഡ്:**
  - `npm test`: **`148/148`** വിജയിച്ചു (`34` സ്യൂട്ടുകൾ, `tests/subcategories.test.ts`-ലെ 6 പുതിയ ടെസ്റ്റുകൾ ഉൾപ്പെടെ).
  - `npm run build`: വിജയിച്ചു (`dist/assets/main-DopNu0-e.js`: `598.08 kB` raw / `146.63 kB` gzip).
  - Playwright (`/usr/bin/google-chrome`): `subcategories.spec.ts` (**`4/4`**), `categories.spec.ts` (**`3/3`**), `add-product.spec.ts` (**`4/4`**), `inventory.spec.ts` (**`2/2`**), `product-filters.spec.ts` (**`2/2`**), `sidebar.spec.ts` (**`1/1`**), `phase075-save-stock.spec.ts` (**`5/5`**, `v1 → v4` `native 40` റേസ് പരിഹരിച്ചു).

## Phase 08.1 · കാറ്റഗറി മാനേജ്മെന്റ് (Category Management)

- **Dexie v3 നോൺ-ഡിസ്ട്രക്റ്റീവ് മൈഗ്രേഷൻ & റെപ്പോസിറ്ററി (`src/data/`):**
  - `apartsDb.ts` (`aparts-prototype` v1 `demo` & v2 ഉൽപ്പന്ന/ഫോട്ടോ/വില/സ്റ്റോക്ക് പട്ടികകൾ സംരക്ഷിച്ച് `version(3)` / native `30` — പുതിയ `categories` പട്ടിക: `id, &nameKey, archived, createdAt`).
  - `categoryRepository.ts` (`seedCategoriesIfNeeded` ഒരിക്കൽ മാത്രം സുരക്ഷിത സീഡിങ്ങും പഴയ `catalogProducts`-ലെ കാറ്റഗറി സംരക്ഷണവും, `createCategoryAtomic`, `updateCategoryAtomic` — സ്ഥിരമായ `id` നിലനിർത്തി ബന്ധിപ്പിച്ച ഉൽപ്പന്നങ്ങളുടെ `categoryName` അറ്റോമിക്കായി പുതുക്കുന്നു, `setCategoryArchivedAtomic` — ഒരിക്കലും സ്ഥിരമായി ഡിലീറ്റ് ചെയ്യുന്നില്ല).
  - `CategoryCatalogContext.tsx` (`BroadcastChannel` ക്രോസ്-ടാബ് അപ്‌ഡേറ്റ്, തത്സമയ `categoryNameById`, `inventoryCategoryNames`, `categoryCatalog`).
  - `ProductCatalogContext.tsx` & `productRepository.ts` — `categoryId` വഴി തത്സമയ കാറ്റഗറി പേര് പ്രൊജക്ട് ചെയ്യുന്നു (കസ്റ്റം/റീനെയിം ചെയ്ത കാറ്റഗറികൾ `"Others"` ആക്കി മാറ്റില്ല; `categoryNameByIdRef` വഴി അനാവശ്യ Dexie റീ-ഓപ്പണിങ് ഒഴിവാക്കി).
- **UI ഘടകങ്ങൾ (`src/categories/`):**
  - `CategoriesPage.tsx` (മൊബൈൽ കോംപാക്റ്റ് കാർഡുകൾ, ടാബ്‌ലെറ്റ്/ഡെസ്‌ക്ടോപ്പ് `table-fixed` പട്ടിക, സെർച്ച്, `All`/`Active`/`Archived` ഫിൽറ്ററുകൾ, `A–Z`/`Z–A` സോർട്ടിങ്, ലോഡിങ്/എംപ്റ്റി/നോ-റിസൾട്ട്സ്/എറർ അവസ്ഥകൾ).
  - `CategoryFormModal.tsx` (മൊബൈൽ ബോട്ടം ഷീറ്റ് / ഡെസ്‌ക്ടോപ്പ് മോഡൽ, Lucide ഐക്കൺ പിക്കർ, നോർമലൈസ്ഡ് കേസ്-ഇൻസെൻസിറ്റീവ് ഡ്യൂപ്ലിക്കേറ്റ് തടയൽ, `Save Category` & `Save & Add Another`, അൺസേവ്ഡ് മാറ്റങ്ങളുടെ സ്ഥിരീകരണം).
  - `CategoryActionMenu.tsx` (`Edit`, `View Products`, `Archive` / `Restore`), `ArchiveCategoryDialog.tsx` (ബന്ധിപ്പിച്ച ഉൽപ്പന്ന/സബ്കാറ്റഗറി എണ്ണം), `CategoryIcon.tsx`, `categoryIcons.ts`, `categoryRules.ts`, `CategoryStatusBadge.tsx`, `CategoryToast.tsx`.
- **റൂട്ടിങ്ങും സംയോജനവും:**
  - `/categories` പ്ലേസ്ഹോൾഡർ മാറ്റി `CategoriesPage` ഘടിപ്പിച്ചു (`src/app/App.tsx`).
  - `InventoryPage.tsx` & `inventoryData.ts` — ഡൈനാമിക് കാറ്റഗറി ചിപ്പുകൾ, `?category=<id>` URL ഫിൽറ്റർ (`View Products`), ആർക്കൈവ് ചെയ്ത കാറ്റഗറി ബാനർ.
  - `AddProductPage.tsx` — `useCategoryCatalog()` വഴി തത്സമയ കാറ്റഗറികൾ (ആർക്കൈവ് ചെയ്തവ പുതിയ തിരഞ്ഞെടുപ്പിൽ നിന്ന് ഒഴിവാക്കുന്നു).
- **പരിശോധനകൾ & ബിൽഡ്:**
  - `npm test`: **`142/142`** വിജയിച്ചു (`33` സ്യൂട്ടുകൾ, `tests/categories.test.ts`-ലെ 8 പുതിയ സ്യൂട്ടുകൾ ഉൾപ്പെടെ).
  - `npm run build`: വിജയിച്ചു (`dist/assets/main-BmIXRCuB.js`: `543.86 kB` raw / `138.46 kB` gzip).
  - Playwright (`/usr/bin/google-chrome`): `categories.spec.ts` (**`3/3`**), `phase075-save-stock.spec.ts` (**`5/5`**), `add-product.spec.ts`, `inventory.spec.ts`, `more.spec.ts`, `sidebar.spec.ts`, `product-filters.spec.ts`, `routing.spec.ts` (ഒറ്റയ്ക്കുള്ള റണ്ണിൽ **`3/3`**; സമാന്തര റണ്ണിൽ 1 സ്ക്രോൾ-റീസ്റ്റോർ ടൈമിങ് ഫ്ലേക്ക് നിരീക്ഷിച്ചു).

## Vercel റൂട്ടിങ്

- `/inventory/new` പോലുള്ള ലിങ്കുകൾ നേരിട്ട് തുറക്കുമ്പോഴും റിഫ്രഷ് ചെയ്യുമ്പോഴും Vercel `index.html` നൽകാൻ `vercel.json` ചേർത്തു. രണ്ട് സാഹചര്യങ്ങളിലും Add Product ഫോം തുറക്കുന്നുണ്ടെന്ന് പരിശോധിക്കാൻ ബ്രൗസർ ടെസ്റ്റ് ചേർത്തു.

## Phase 07.5 · സ്റ്റോക്ക് ട്രാക്കിങ്, അന്തിമ വാലിഡേഷൻ & സമ്പൂർണ്ണ പ്രാദേശിക സേവ് (Stock Tracking & Save Workflow)

- **ഏകീകൃത Dexie v2 ഡാറ്റാബേസ് & അറ്റോമിക് സേവ് (`src/data/`):**
  - `apartsDb.ts` (`aparts-prototype` v1 `demo` സ്റ്റോർ സംരക്ഷിച്ച് നോൺ-ഡിസ്ട്രക്റ്റീവ് v2 മൈഗ്രേഷൻ: `catalogProducts`, `productPhotos` Blob-കൾ, ഉടമ-മാത്ര `productCosts`, `priceHistory`, `stockMovements`, `productSubmissions`). `src/main.tsx`-ഉം ഇതേ `getApartsDb()` പങ്കിടുന്നു.
  - `productRepository.ts` (`saveNewProductAtomic` — പ്രോസസ്സ് ചെയ്ത Blob-കൾ ഇടപാടിന് മുമ്പ് പൂർത്തിയാക്കി ഒറ്റ `"rw"` ഇടപാടിൽ സേവ്; `submissionId` idempotency, ആക്ടീവ് + ആർക്കൈവ് + സീഡ് + legacy `demo` ഡ്യൂപ്ലിക്കേറ്റ് & SKU കൂട്ടിയിടി സുരക്ഷ, ഇനീഷ്യൽ `priceHistory` എൻട്രികൾ; `recordOpeningStockAtomic` — വേറിട്ട `"Opening Stock"` ഇടപാടും `operationId` idempotency-യും ഇരട്ട ഓപ്പണിങ് സ്റ്റോക്ക് തടയലും).
  - `ProductCatalogContext.tsx` — `InventoryPage`, `GlobalProductSearch`, `ProductDetailPlaceholderPage`, `LowStockAlerts`, `AddProductPage` എന്നിവയ്ക്ക് ഏകീകൃത ലൈവ് കാറ്റലോഗും managed Blob URL കാഷും `BroadcastChannel` ക്രോസ്-ടാബ് അപ്‌ഡേറ്റും. `ProductImageViewer` കാൾ-സൈറ്റുകളിൽ `revokeBlobUrlsOnUnmount={false}` ചേർത്തു. `getProductPhotos` യഥാർഥ `galleryPhotos`-ന് മുൻഗണന നൽകുന്നു.
- **ഭാഗം A, D, E — UI ഘടകങ്ങൾ (`src/products/`):**
  - `stockTrackingLogic.ts`, `useProductStockTracking.ts`, `ProductStockTrackingSection.tsx` (`Counted Stock` റേഡിയോ കാർഡ് + `Low Stock Alert Level` `pcs`, ഡീഫോൾട്ട് `5`, `0` സാധുതം; `Manual Stock` റേഡിയോ കാർഡ് + ന്യൂമറിക് പരിധിയില്ലാതെ ലെവൽ വിശദീകരണം; പൊരുത്തപ്പെടാത്ത ഫീൽഡുകൾ ഒരുമിച്ച് സൂക്ഷിക്കില്ല; ഓപ്പണിങ് സ്റ്റോക്ക് എല്ലായ്‌പ്പോഴും `"Stock not set"`).
  - `ProductFormActions.tsx` (`Save & Add Another`, `"Saving Product..."` ലോഡർ/ലോക്ക്), `ProductAddedSuccessSheet.tsx` (`"Product Added Successfully"`, `"Saved on this device."`, `"Stock not set"`, `Set Opening Stock` / `View Product` / `Skip for Now`), `OpeningStockSheet.tsx` (കൗണ്ടഡ് `Opening Quantity` `pcs` `0` സാധുതം / മാനുവൽ `High`..`Out of Stock` നിർബന്ധിത തിരഞ്ഞെടുപ്പ്, തീയതി).
  - `ProductDetailPlaceholderPage.tsx` — സേവ് ചെയ്ത ഉൽപ്പന്നങ്ങൾക്കായി `Set Opening Stock` ആക്ഷനും (`Stock not set` ആയിരിക്കുമ്പോൾ മാത്രം) വിവര പ്രദർശനവും.
- **പരിശോധനകൾ & ബിൽഡ്:**
  - `npm test`: **`134/134`** വിജയിച്ചു (`32` സ്യൂട്ടുകൾ, `tests/phase075-save-stock.test.ts` ഉൾപ്പെടെ).
  - `npm run build`: വിജയിച്ചു (`dist/assets/main-CH4xfPg-.js`: **`492.11 kB`** raw / **`126.27 kB`** gzip).
  - Playwright: `phase075-save-stock.spec.ts` **`5/5`**, `add-product.spec.ts` **`5/5`**, `product-photos.spec.ts`, `duplicate-detection.spec.ts`, `product-pricing-specs.spec.ts`, `inventory.spec.ts`, `sorting-global-search.spec.ts` വിജയിച്ചു (യഥാർഥ IndexedDB പെർസിസ്റ്റൻസ്, Blob റീലോഡ്, `v1 → v2` (`native 20`) നോൺ-ഡിസ്ട്രക്റ്റീവ് മൈഗ്രേഷൻ, കോംപാറ്റിബിൾ മോഡൽ തിരച്ചിൽ, വാങ്ങൽ വില ചോരാത്ത ലിസ്റ്റിങ്, `320px` `0px` ഓവർഫ്ലോ).

## Phase 07.4 · ഉൽപ്പന്ന വിലകളും ഡൈനാമിക് സവിശേഷതകളും (Pricing & Dynamic Specifications)

- **ഭാഗം A — ഐച്ഛിക ഉൽപ്പന്ന വിലകൾ (`src/products/`):**
  - `productPricing.ts`, `useProductPricing.ts`, `CurrencyInput.tsx`, `ProductPricingSection.tsx` (കൊളാപ്സിബിൾ `Pricing · Optional`, മൊബൈൽ 1-കോളം / ഡെസ്‌ക്ടോപ്പ് 3-കോളം — നോൺ-ഓണർ 2-കോളം).
  - **പൈസ അടിസ്ഥാനമാക്കിയ വാലിഡേഷൻ:** സ്ട്രിങ്-സ്പ്ലിറ്റ് പൂർണ്ണസംഖ്യ പൈസ ഗണിതം (`MAX_PRICE_PAISE = 9,999,999,999`, `validMoney` അനുസൃതം). ശൂന്യമായ വില `null` ആക്കുന്നു (`0` ആക്കില്ല), `0`/`0.00` സാധുതം, നെഗറ്റീവ്/`>2` ദശാംശങ്ങൾ/കറൻസി ചിഹ്നങ്ങൾ/അക്ഷരങ്ങൾ തടയുന്നു.
  - **ഉടമ-മാത്ര വാങ്ങൽ വില & മുന്നറിയിപ്പുകൾ:** `Purchase Price` `owner` റോളിന് മാത്രം. വാങ്ങൽ വില അറിയാമെങ്കിൽ മാത്രം അതിൽ താഴെയുള്ള വിൽപ്പന വിലകൾക്ക് നോൺ-ബ്ലോക്കിങ് മുന്നറിയിപ്പ് (`"Wholesale/Retail price is below the purchase price."`). കൊളാപ്സ് ചെയ്ത ചുരുക്കം `usePriceVisibility()` പാലിക്കുന്നു; വാങ്ങൽ വില ഒരിക്കലും കാണിക്കില്ല. വിൽപ്പന വിലകൾ സ്വയമേ കണക്കാക്കില്ല.
- **ഭാഗം B & D — ഡൈനാമിക് സവിശേഷതകളും കസ്റ്റം ഫീൽഡുകളും:**
  - `CategoryAttributeConfig.ts` (`DEFAULT_ATTRIBUTE_DEFINITIONS`: `pressure-cooker`, `gas-stove`, `washing-machine`, `refrigerator`, `others` — `text`, `number`, `decimal`, `dropdown`, `multiselect`, `boolean`, `measurement`, `archived` പിന്തുണ).
  - `useProductAttributes.ts`, `SearchableOptionField.tsx` (താൽക്കാലിക കസ്റ്റം ഓപ്ഷനുകളും കേസ്/സ്പേസ് ഡ്യൂപ്ലിക്കേറ്റ് തടയലും, `__apartsSelectionSheet` ഹിസ്റ്ററി പിന്തുണ), `BrandSelector.tsx`, `MaterialSelector.tsx`, `ProductModelField.tsx` (സാങ്കേതിക കോഡുകൾ അതേപടി സംരക്ഷിക്കുന്നു), `MeasurementInput.tsx` (ദശാംശങ്ങളും `1/2`, `3/4`, `1/4` ഭിന്നസംഖ്യകളും), `DynamicAttributeField.tsx`, `DynamicAttributeRenderer.tsx`, `ProductSpecificationsSection.tsx`.
  - **കാറ്റഗറി മാറ്റ സുരക്ഷ:** `CategoryChangeConfirmDialog.tsx` (`"Changing the category may remove some product specifications."`, ബാധിക്കപ്പെടുന്ന ഫീൽഡുകൾ പട്ടികപ്പെടുത്തുന്നു; `Keep Current Category` / `Change Category`, shared `Brand`/`Model Number`/`Compatible Models` നിലനിർത്തുന്നു).
- **ഭാഗം C — `Compatible Models` & സെർച്ച് സംയോജന തയ്യാറെടുപ്പ്:**
  - `CompatibleModelsSection.tsx`, `CompatibleModelEditor.tsx` (ഒന്നിലധികം അപ്ലയൻസ് ബ്രാൻഡ്+മോഡൽ ജോഡികൾ ചേർക്കാനും തിരുത്താനും നീക്കം ചെയ്യാനും; ഡ്യൂപ്ലിക്കേറ്റ് ജോഡി തടയൽ). `buildFilterableSpecificationsPayload()` `ProductSearchEngine`/`ProductFilterEngine` കീകളുമായി പൊരുത്തപ്പെടുന്നു (ഒരു ഉൽപ്പന്നം ഒരിക്കൽ മാത്രം തിരച്ചിൽ ഫലത്തിൽ വരുന്നു).
- **സംയോജനവും പരിശോധനകളും:** `ProductForm.tsx`, `AddProductPage.tsx`, `src/products/index.ts` പുതുക്കി (`pricing.isDirty || attributes.isDirty` അൺസേവ്ഡ്-ചേഞ്ച് സംരക്ഷണത്തിലും `Discard Changes` റീസെറ്റിലും ചേർത്തു; `Save Product` Phase 07.5 വരെ ഡിസേബിൾഡ്). `tests/product-pricing-specs.test.ts` (`13` പുതിയ യൂണിറ്റ് ടെസ്റ്റുകൾ; `npm test` ആകെ **`129/129`**), `tests/product-pricing-specs.spec.ts` (`5` പുതിയ Playwright ടെസ്റ്റുകൾ; 4 സ്യൂട്ടുകളിൽ **`15/15`** വിജയിച്ചു). `npm run build` വിജയിച്ചു (`dist/assets/main-B5Jpz4sl.js`: `446K` raw / `117,036` bytes gzip).

## Phase 07.3 · ഡ്യൂപ്ലിക്കേറ്റ് ഉൽപ്പന്ന പരിശോധനയും സമാന ഉൽപ്പന്ന നിർദ്ദേശങ്ങളും (Duplicate Detection & Similar Suggestions)

- **പുതിയ ലോജിക് & UI ഘടകങ്ങൾ (`src/products/`):**
  - `DuplicateProductDetector.ts` (`normalizeProductNameKey`, `O(1)` `Map` ഇൻഡക്സ് — ആക്ടീവ്, ആർക്കൈവ് ചെയ്തവ, ഓഫ്‌ലൈൻ അൺസിങ്ക് ചെയ്തവ ഉൾപ്പെടുന്നു; ദശാംശങ്ങൾ `1.5L`, ഭിന്നസംഖ്യകൾ `1/2` vs `3/4`, `5L` vs `15L`, `110V` vs `220V`, `500W` vs `550W`, `6mm` vs `16mm` എന്നിവ സംരക്ഷിക്കുന്നു).
  - `SimilarProductEngine.ts` (കൺസർവേറ്റീവ് റാങ്കിങ്: spelling typo, same core with different measurements/voltage, brand & type / reordered keywords, partial matches; വ്യാജ AI കോൺഫിഡൻസ് ശതമാനങ്ങളില്ല; `fuzzyProductSearch.ts` പുനരുപയോഗം).
  - `ProductNameValidator.ts` (`validateProductNameAuthoritative` — Phase 07.5 സേവ് സമയത്തെ നിർണായക റീ-ചെക്കിങ്ങിന് തയ്യാറാണ്), `useProductNameValidation.ts` (തൽക്ഷണ `O(1)` കൃത്യമായ ഡ്യൂപ്ലിക്കേറ്റ് + `120ms` ഡീബൗൺസ് ചെയ്ത സമാന തിരച്ചിൽ).
  - UI: `DuplicateProductWarning` (`"A product with this name already exists."` / `"An archived product already uses this name."` + `Archived` ബാഡ്ജ്, `Continue Anyway` ഇല്ല), `SimilarProductsPanel` (`Similar Products Found (N)`, പരമാവധി `3` ഇനങ്ങൾ, `Continue as New Product`, `View all similar products`), `SimilarProductRow`, `SimilarProductsSheet`, `ProductPhotoComparison` (വിലകളില്ലാത്ത ഫോട്ടോ താരതമ്യവും `ProductImageViewer` സൂമും), `EditExistingProductDialog` (ഫോം നഷ്ടപ്പെടാതിരിക്കാൻ സ്ഥിരീകരണം).
- **പുനരുപയോഗം:** `ProductQuickPreview.tsx`-ൽ `showViewDetailsButton?: boolean` ചേർത്ത് Add Product-ലെ റീഡ്-ഒൺലി പ്രിവ്യൂവിനായി പുനരുപയോഗിച്ചു. `useProductForm.ts` കേന്ദ്രീകൃത `DuplicateProductDetector` ഉപയോഗിക്കുന്ന വിധം പുതുക്കി.
- **പ്രകടനം (`5,000` സാമ്പിൾ ഉൽപ്പന്നങ്ങൾ, Node.js):** ഇൻഡക്സ് നിർമ്മാണം **`123.4 ms`**, കൃത്യമായ ഡ്യൂപ്ലിക്കേറ്റ് പരിശോധന **`0.036 ms`**, ഫസി സമാന തിരച്ചിൽ **`34.1 ms`** (`167` പൊരുത്തങ്ങൾ, UI-ൽ ആദ്യം `3`).
- **പരിശോധനകൾ:** `tests/duplicate-detection.test.ts` (`7/7`; `npm test` ആകെ `116/116`), `tests/duplicate-detection.spec.ts` (`3/3`).

## Phase 07.2 · ക്യാമറ, ഗാലറി, ഒന്നിലധികം ഫോട്ടോകൾ & ഇമേജ് കംപ്രഷൻ (Product Photos)

- **പുതിയ ഫോട്ടോ പ്രോസസ്സിങ്ങും മാനേജ്മെന്റ് ഘടകങ്ങളും (`src/products/`):**
  - `photoTypes.ts`, `photoLogic.ts` (DOM-രഹിത വാലിഡേഷൻ/അളവ്/റൊട്ടേഷൻ/ക്രോപ്പ്/മെയിൻ ഫോട്ടോ നിയമങ്ങൾ), `ImageCompressionService.ts`, `ThumbnailGenerator.ts`, `useProductPhotos.ts`.
  - UI: `ProductPhotoSection`, `CameraCaptureButton` (`accept="image/*" capture="environment"`), `GalleryPicker` (മൾട്ടി-സെലക്ട് & നീക്കംചെയ്ത ഫയൽ വീണ്ടും തിരഞ്ഞെടുക്കൽ), `ProductPhotoGallery`, `ProductPhotoThumbnail` (ഓവർലാപ്പില്ലാത്ത `96×76` പ്രിവ്യൂ + `44px` `Options` ബട്ടൺ), `MainPhotoBadge`, `PhotoActionSheet` (`View Photo`, `Set as Main Photo`, `Replace Photo`, `Rotate Left/Right`, `Crop Photo`, `Remove Photo`), `PhotoCropEditor` (`Free` & `Square`, ഡ്രാഗ്/റീസൈസ്/റീസെറ്റ്), `PhotoProcessingIndicator`, `RemoveLastPhotoDialog`.
- **പ്രധാന ഗുണങ്ങൾ:**
  - **പ്രാദേശിക ഓഫ്‌ലൈൻ കംപ്രഷൻ & തംബ്നെയിൽ:** WebP (JPEG ഫാൾബാക്ക്), മെയിൻ പരമാവധി `1600px` (ഗുണനിലവാരം `0.80 → 0.62`, ചെറിയ ചിത്രങ്ങൾ അപ്‌സ്കെയിൽ ചെയ്യാതെ), വേറിട്ട `320px` തംബ്നെയിൽ, EXIF ഓറിയന്റേഷൻ സംരക്ഷണം + ക്യാൻവാസ് റീ-എൻകോഡ് വഴി EXIF/GPS മെറ്റാഡാറ്റ നീക്കം.
  - **സീക്വൻഷ്യൽ ക്യൂ & മെമ്മറി സുരക്ഷ:** താഴ്ന്ന ശേഷിയുള്ള Android ഫോണുകളിൽ 1 സമയം 1 ചിത്രം മാത്രം ഡീകോഡ് ചെയ്യുന്നു, `bitmap.close()`, `canvas.width = 0`, `URL.revokeObjectURL`. `SHA-256` ഫിംഗർപ്രിന്റ് വഴി ഒരേ ഫോട്ടോ വീണ്ടും ചേർക്കുന്നത് തടയുന്നു (`"This photo has already been added."`).
  - **വാലിഡേഷനും സുരക്ഷയും:** മാജിക്-ബൈറ്റ് പരിശോധന + യഥാർഥ ഡീകോഡിങ് (`SVG`/കറപ്റ്റഡ്/വ്യാജ `.jpg` തടയുന്നു; HEIC ബ്രൗസർ സപ്പോർട്ടുണ്ടെങ്കിൽ മാത്രം). പരാജയപ്പെട്ട ചിത്രങ്ങൾക്ക് `Retry` / `Remove`.
  - **പുനരുപയോഗം:** `ProductImageViewer.tsx`-ൽ `revokeBlobUrlsOnUnmount?: boolean` (ഡീഫോൾട്ട് `true`) ചേർത്ത് Add Product ഫോട്ടോ വ്യൂവർ ആയി അതേ Phase 05.4 വ്യൂവർ തന്നെ പുനരുപയോഗിച്ചു (`revokeBlobUrlsOnUnmount={false}`).
  - **ബഗ് പരിഹാരങ്ങൾ:** തംബ്നെയിലിലെ `Options` ബട്ടൺ ഓവർലാപ്പും പ്രിവ്യൂവിലെ `"View"` പിൽ മെറ്റാ ബാർ ഓവർലാപ്പും നീക്കി; `PhotoActionSheet` നീക്കം ചെയ്യൽ `history` ടൈമിങ്ങും `useUnsavedChangesGuard`-ലെ `ignoringGuardPopRef` റീസെറ്റും പരിഹരിച്ചു.
- **യഥാർഥ Chrome അളവുകൾ (സിന്തറ്റിക് ഫിക്ഷണൽ സാമ്പിളുകൾ):**
  - `2800×2100` JPEG (`230.8 KB`) → `1600×1200` · **`24 KB` (89% ചെറുത്)**
  - `1500×2000` JPEG (`111.6 KB`) → `1200×1600` · **`21 KB` (82% ചെറുത്)**
  - `480×480` WebP (`13.1 KB`) → `480×480` · **`9 KB` (30% ചെറുത്)**
  - `900×900` Transparent PNG (`37.8 KB`) → `900×900` · **`9 KB` (75% ചെറുത്)**
  - `320px` WebP തംബ്നെയിലുകൾ: **`4.8 KB – 5.5 KB`**.
- **പരിശോധനകൾ:** `tests/product-photos.test.ts` (യൂണിറ്റ്), `tests/product-photos.spec.ts` (Playwright).

## Phase 07.1 · ഉൽപ്പന്നം ചേർക്കൽ: അടിസ്ഥാന ഫോം (Add Product: Basic Product Form)

- **പുതിയ `src/products/` മൊഡ്യൂൾ (`/inventory/new`):**
  - `AddProductPage`, `ProductForm`, `ProductFormHeader`, `ProductNameField`, `ProductSKUDisplay`, `CategorySelector`, `SubcategorySelector`, `SearchableSelectionSheet`, `ProductFormSection`, `ProductFormActions`, `DiscardChangesDialog`, `useProductForm`, `useUnsavedChangesGuard`, `productFormTypes.ts`, `skuGenerator.ts`, `categoryData.ts`.
  - എല്ലാ എൻട്രി പോയിന്റുകളും (`Inventory → Add Product`, `Home → Quick Actions → Add Product`, `Empty Inventory → Add Product`, `Search No Results → Add Product`) ഒരേ `/inventory/new` പേജിലേക്ക് ബന്ധിപ്പിച്ചു. `/prototype.html` പ്രോട്ടോടൈപ്പും `/dev/*` പ്രിവ്യൂകളും സംരക്ഷിച്ചു.
  - **നിർബന്ധിത നിയമങ്ങൾ:** ഉൽപ്പന്നത്തിന്റെ പേരും കുറഞ്ഞത് ഒരു സാധുവായ ഫോട്ടോയും മാത്രമേ നിർബന്ധമാകൂ. Category, Subcategory, വിലകൾ, സവിശേഷതകൾ, ഓപ്പണിങ് സ്റ്റോക്ക് എന്നിവയെല്ലാം ഐച്ഛികം. ഫോട്ടോ ഇല്ലാത്ത ഡ്രാഫ്റ്റുകൾ `localStorage`/IndexedDB-യിൽ സംഭരിക്കുന്നില്ല; ഫോട്ടോ അപ്‌ലോഡും സേവ് ഫ്ലോയും പൂർത്തിയാകുന്നതുവരെ (Phase 07.2–07.5) `Save Product` വ്യക്തമായ വിശദീകരണത്തോടെ ഡിസേബിൾ ചെയ്തിട്ടുണ്ട്.
  - **ഹെഡറും ലേഔട്ടും:** `AppLayout`-ൽ `customHeader` & `flushContent` ചേർത്ത് `/inventory/new`-ൽ ഇരട്ട ഹെഡർ ഒഴിവാക്കി (`ArrowLeft` + `Add Product` + ഒരൊറ്റ ഗ്ലോബൽ സെർച്ച് ബട്ടൺ). മൊബൈൽ താഴത്തെ നാവിഗേഷൻ മറച്ചുവച്ചു; ഡെസ്‌ക്ടോപ്പ് സൈഡ്ബാർ നിലനിർത്തി.
  - **ഓട്ടോമാറ്റിക് SKU:** `skuGenerator.ts` (`products.length` മാത്രം ഉപയോഗിക്കുന്നില്ല, ആർക്കൈവ് ചെയ്ത SKU വീണ്ടും ഉപയോഗിക്കുന്നില്ല, സാമ്പിൾ കാറ്റലോഗിലെ `AP-1009` ഗ്യാപ്പ് പരിഗണിച്ച് അടുത്ത സുരക്ഷിത ഫോർമാറ്റ് `AP-1017`). ഫോം തുറന്ന് റദ്ദാക്കുമ്പോൾ SKU നഷ്ടപ്പെടാതിരിക്കാൻ `"Assigned on save"` കാണിക്കുന്നു.
  - **ഡൈനാമിക് കാറ്റഗറി & സബ്‌കാറ്റഗറി:** തിരയാനാവുന്ന മൊബൈൽ ബോട്ടം ഷീറ്റ് (`SearchableSelectionSheet`), സ്ഥിരമായ ഐഡികൾ, ആർക്കൈവ് ചെയ്തവ ഒഴിവാക്കൽ, ഡ്യൂപ്ലിക്കേറ്റ് പ്രതിരോധം. മാതൃ കാറ്റഗറി തിരഞ്ഞെടുക്കും വരെ സബ്‌കാറ്റഗറി ഡിസേബിൾ; മാതൃ കാറ്റഗറി മാറ്റുമ്പോൾ പൊരുത്തപ്പെടാത്ത സബ്‌കാറ്റഗറി സ്വയമേ മായ്ക്കുന്നു; സബ്‌കാറ്റഗറികളില്ലാത്ത `Others`-ന് `"No subcategories available."`.
  - **സേവ് ചെയ്യാത്ത മാറ്റങ്ങളുടെ സുരക്ഷ:** `src/app/NavigationGuardContext.tsx` & `useUnsavedChangesGuard.ts` (BrowserRouter അനുയോജ്യം) — Header Back, Cancel, Android/Browser Back, ഡെസ്‌ക്ടോപ്പ് സൈഡ്ബാർ, ഗ്ലോബൽ സെർച്ചിലെ നാവിഗേഷൻ എന്നിവ സംരക്ഷിക്കുന്നു. കാറ്റഗറി ഷീറ്റ്/ഗ്ലോബൽ സെർച്ച് തുറന്ന് Back അമർത്തുമ്പോൾ അവ ആദ്യം അടയുന്നു; ഡാറ്റ സുരക്ഷിതമായി നിലനിൽക്കുന്നു.
  - **വിഭാഗങ്ങളുടെ നില:** `A. Product Photos` (Phase 07.2 പ്ലേസ്ഹോൾഡർ), `B. Product Name` (നടപ്പാക്കി), `C. Automatic SKU` (നടപ്പാക്കി), `D. Category` (നടപ്പാക്കി), `E. Subcategory` (നടപ്പാക്കി), `F. Pricing` (Phase 07.3 കൊളാപ്സിബിൾ), `G. Product Specifications` (Phase 07.4 കൊളാപ്സിബിൾ), `H. Stock Tracking` (Phase 07.5 കൊളാപ്സിബിൾ), `I. Form Actions` (Cancel + ഡിസേബിൾ ചെയ്ത `Save Product`).
- **പരിശോധനകൾ:** `tests/add-product.test.ts` (യൂണിറ്റ്), `tests/add-product.spec.ts` (Playwright, `320px`–`1440px` ഓവർഫ്ലോ ഇല്ലാതെ).

## Phase 06.5 · തിരച്ചിലും ഫിൽറ്ററുകളും അന്തിമ പരിശോധന (Search & Filters Final Testing)

- **കണ്ടെത്തി പരിഹരിച്ച ബഗുകൾ:**
  1. **ഇലക്ട്രിക്കൽ റേറ്റിങ് സബ്‌സ്ട്രിങ് സുരക്ഷാ പിഴവ്:** `productSearch.ts` & `fuzzyProductSearch.ts` എന്നിവയിലെ കൃത്യമായ ടോക്കൺ പരിശോധന `v`, `w`, `hz`, `a` ഏകകങ്ങളിലേക്കും വ്യാപിപ്പിച്ചു (`220V` ഇനി `1220V`-യുമായും `500W` `1500W`-യുമായും തെറ്റായി പൊരുത്തപ്പെടില്ല).
  2. **Global Search `Clear all` സ്ഥിരീകരണം:** `GlobalSearchOverlay.tsx`-ൽ `Clear all` അമർത്തുമ്പോൾ സ്ഥിരീകരണ സംഭാഷണ ജാലകം (`"Clear recent searches?"`) കൂടാതെ ചരിത്രം മായ്ച്ചിരുന്നത് പരിഹരിച്ചു (`Cancel` ചരിത്രം സംരക്ഷിക്കും; `Clear all` `aparts.inventory.recentSearches` മാത്രം നീക്കംചെയ്യും).
  3. **Filter Sheet ലൈവ് പ്രിവ്യൂ കൗണ്ട്:** സെർച്ച് ക്വറി സജീവമായിരിക്കുമ്പോൾ Filter Sheet-ലെ `"Show X Products"` കൗണ്ട് ഫിൽറ്റർ മാത്രമല്ലാതെ **സെർച്ച് + ഡ്രാഫ്റ്റ് ഫിൽറ്റർ** സംയുക്ത കൗണ്ട് കാണിക്കുന്ന വിധം `InventoryPage.tsx`-ൽ ശരിയാക്കി.
  4. **സൗന്ദര്യശാസ്ത്ര പരിഷ്കരണം:** `SearchSuggestion.tsx`-ൽ `"Gasket"?` എന്നതിലെ അധിക വിടവ് നീക്കം ചെയ്തു.
- **റിഗ്രഷൻ ടെസ്റ്റുകൾ:** `tests/phase06-qa.test.ts` (ഇലക്ട്രിക്കൽ/അളവ് കൃത്യത, A–E കട സാഹചര്യങ്ങൾ, ഹോം `Low Stock Alerts` ഏകീകരണം), `tests/phase06-qa.spec.ts` (8 റൂട്ടുകളിലെ ഗ്ലോബൽ സെർച്ച്, `Clear all` സ്ഥിരീകരണം, 4 വില മോഡുകളിലെ സ്വകാര്യതാ പരിശോധന, സംയുക്ത ലൈവ് പ്രിവ്യൂ കൗണ്ട്, അസാധുവായ URL പാരാമീറ്റർ, **9 വ്യൂപോയിന്റുകൾ + ലാൻഡ്‌സ്‌കേപ്പ് `0px` ഓവർഫ്ലോ**, **പൂജ്യം ബാഹ്യ നെറ്റ്‌വർക്ക് അഭ്യർത്ഥനകൾ**).
- **അന്തിമ ഫലം:** `npm test` **89/89** (19 സ്യൂട്ടുകൾ), `npm run build` വിജയിച്ചു (`main-*.js`: `307.30 kB` raw / `83.43 kB` gzip), **Playwright 13 സ്യൂട്ടുകൾ `31/31` വിജയിച്ചു** (`36.9s`). യഥാർഥ 100–5,000 ഇന ബെഞ്ച്മാർക്ക് `docs/PERFORMANCE.md`-ൽ രേഖപ്പെടുത്തി.

## Phase 06.4 · സോർട്ടിങ്ങും ഗ്ലോബൽ ഉൽപ്പന്ന തിരച്ചിലും (Sorting & Global Product Search)

- **ഭാഗം A — ഇൻവെന്ററി സോർട്ടിങ്:**
  - `src/inventory/productSortEngine.ts` (`ProductSortEngine`, `sortProducts`, `getStockSortGroup`, `getAvailableSortOptions`, `resolveEffectiveSort`) & `useInventorySort.ts` (`aparts.inventory.sortBy` വേറിട്ട `localStorage` കീ).
  - 11 സോർട്ടിങ് ഓപ്ഷനുകൾ: `Default` (സെർച്ച് റെലവൻസ് നിലനിർത്തുന്നു), `Name: A to Z` / `Z to A` (നാച്ചുറൽ സംഖ്യാ ക്രമം `2L → 5L → 10L`), `Retail Price` / `Wholesale Price` (Low–High / High–Low; ഇല്ലാത്ത വിലകൾ എല്ലായ്‌പ്പോഴും അവസാനം, യഥാർഥ `₹0` സാധുതം, വാങ്ങൽ വില/ലാഭം ഒരിക്കലുമില്ല), `Stock: Low to High` / `High to Low` (കൗണ്ടഡ് & മാന്വൽ ഉൽപ്പന്നങ്ങൾക്ക് സാർവത്രിക അർജൻസി ഗ്രൂപ്പുകൾ; എണ്ണം അനുമാനിക്കില്ല, `Stock Not Set` എല്ലായ്‌പ്പോഴും അവസാനം, നെഗറ്റീവ് സ്റ്റോക്ക് `Review Required` മുന്നറിയിപ്പ് നിലനിർത്തുന്നു), `Recently Added` / `Recently Updated` (നിലവിലെ സാമ്പിൾ ഉൽപ്പന്നങ്ങളിൽ `createdAt`/`updatedAt` ടൈംസ്റ്റാമ്പുകൾ ഇല്ല; വ്യാജ തീയതികൾ ചേർത്തിട്ടില്ല).
  - **വില സ്വകാര്യതാ അനുയോജ്യത:** `Retail Only` / `Wholesale Only` / `Both Prices` / `Hide Prices` മോഡുകൾക്കനുസരിച്ച് അനുയോജ്യമല്ലാത്ത വില സോർട്ടുകൾ മറയ്ക്കുകയും ആവശ്യമെങ്കിൽ `Default`-ലേക്ക് മടങ്ങുകയും ചെയ്യുന്നു.
  - `InventorySortControl.tsx` (`ArrowUpDown`, `44×44px`, `< 400px` വീതിയിൽ ഒതുങ്ങിയ ഡോട്ട് ഇൻഡിക്കേറ്റർ), `ProductSortSheet.tsx` (`"Sort by"`, `Reset to Default`, റേഡിയോ ഓപ്ഷനുകൾ, ഉടൻ പ്രയോഗിക്കൽ, Escape/Android Back), `ProductListToolbar.tsx` (`sortControl` സ്ലോട്ട്).
- **ഭാഗം B — ഗ്ലോബൽ ഉൽപ്പന്ന തിരച്ചിൽ:**
  - `AppShell.tsx`-ൽ ഒറ്റ ഗ്ലോബൽ ഹെഡർ സെർച്ച് ഐക്കൺ `/inventory` ഉൾപ്പെടെ **എല്ലാ പേജുകളിലും** വീണ്ടും സജീവമാക്കി (Phase 05.10-ലെ മറയ്ക്കൽ മാറ്റി Phase 06.4 വിഭാഗം 8 പ്രകാരം), ഡെസ്‌ക്ടോപ്പ് `Ctrl+K`/`Cmd+K` ഷോർട്ട്കട്ട് ചേർത്തു (ഇൻപുട്ടുകളിൽ ടൈപ്പ് ചെയ്യുമ്പോൾ തടസ്സപ്പെടില്ല).
  - `GlobalProductSearch.tsx`, `GlobalSearchOverlay.tsx` (മൊബൈൽ `100dvh` ഫുൾ-സ്ക്രീൻ / ഡെസ്‌ക്ടോപ്പ് `max-w-2xl` ഡയലോഗ്, `ArrowUp`/`ArrowDown`/`Enter`/`Escape`, ആദ്യം `8` ഫലങ്ങൾ + `"View all X results"` → `/inventory?q=...`, പഴയ കാറ്റഗറി ഫിൽറ്ററുകൾ സ്വയമേ മായ്ക്കുന്നു), `GlobalSearchResultRow.tsx`, `ProductQuickPreview.tsx`, `useGlobalProductSearch.ts` (Phase 06.1–06.2 എഞ്ചിനും `useRecentSearches`-ഉം പുനരുപയോഗിക്കുന്നു; വില സ്വകാര്യത കർശനമായി പാലിക്കുന്നു).
  - **ബില്ലിങ് ഡ്രാഫ്റ്റ് സംരക്ഷണവും നെസ്റ്റഡ് Back-ഉം:** അണ്ടർലയിംഗ് റൂട്ട് (`Home`, `Billing`, ഫോമുകൾ, ഡ്രാഫ്റ്റുകൾ) ഒരിക്കലും അൺമൗണ്ട് ചെയ്യാതെ ലെയർ-തിരിച്ച് Back പ്രവർത്തിക്കുന്നു (`Photo Viewer → Product Preview → Global Search → Original Page`).
- `tests/sorting-global-search.test.ts` (5 പുതിയ യൂണിറ്റ് ടെസ്റ്റുകൾ; `npm test` ആകെ `86/86`), `tests/sorting-global-search.spec.ts` (`320px` ഓവർഫ്ലോ, പ്രൈവസി ഫാൾബാക്ക്, `Billing` നെസ്റ്റഡ് Back, `?q=` ഹാൻഡ്ഓഫ്, `Ctrl+K`), `tests/inventory-journey.spec.ts` പുതുക്കി.

## Phase 06.3 · വിപുലമായ ഉൽപ്പന്ന ഫിൽറ്ററുകൾ (Advanced Product Filters)

- `src/inventory/productFilterEngine.ts` എന്ന പൂർണ്ണമായി വേർതിരിച്ച, ഡാറ്റാ-അധിഷ്ഠിത ഫിൽറ്റർ എഞ്ചിൻ ചേർത്തു (`ProductFilterEngine`, `createEmptyFilterState`, `cloneFilterState`, `pruneIncompatibleSubcategories`, `countActiveFilterGroups`, `buildActiveFilterChips`, `removeFilterChip`, `formatFilterApplyLabel`, `getProductStockFlags`).
  - ഒരു ഗ്രൂപ്പിനുള്ളിൽ `OR` ലോജിക്കും വിവിധ ഗ്രൂപ്പുകൾക്കിടയിൽ `AND` ലോജിക്കും. **ഫസി സെർച്ചിന് മുമ്പ് ഫിൽറ്ററുകൾ നടപ്പാക്കുന്നതിനാൽ** ഫസി പൊരുത്തങ്ങൾ ഒരിക്കലും വ്യക്തമായ ഫിൽറ്റർ തിരഞ്ഞെടുപ്പുകളെ മറികടക്കില്ല.
  - ഡൈനാമിക് കാറ്റഗറി, സബ്‌കാറ്റഗറി (മാതൃ കാറ്റഗറി മാറുമ്പോൾ അനുയോജ്യമല്ലാത്ത സബ്‌കാറ്റഗറികൾ സ്വയമേ നീക്കംചെയ്യുന്നു), ബ്രാൻഡ് (കേസ്/സ്പേസ് ഡ്യൂപ്ലിക്കേറ്റ് ഒഴിവാക്കൽ), മോഡൽ & കോംപാറ്റിബിലിറ്റി (കൃത്യമായ സാങ്കേതിക ഐഡന്റിഫയറുകൾ), കപ്പാസിറ്റി/സൈസ് (Phase 06.1 `normalizeMeasurements` പുനരുപയോഗം; `5 L` ≠ `15 L` ≠ `1.5 L`), മെറ്റീരിയൽ, ഭാവി കസ്റ്റം ആട്രിബ്യൂട്ടുകൾ (`customAttributes?: Record<string, string | string[]>` — ഡാറ്റയുള്ളവ മാത്രം പ്രദർശിപ്പിക്കുന്നു).
  - സ്റ്റോക്ക് സ്റ്റാറ്റസ് (`All Products`, `Available`, `Low Stock` — ഓവർലാപ്പ് അനുവദനീയം, `Out of Stock`, `Stock Not Set`, `Review Required` നെഗറ്റീവ് സ്റ്റോക്ക് സുരക്ഷ), ട്രാക്കിങ് തരം (`All Tracking Types`, `Counted Stock`, `Manual Stock` + കൃത്യമായ മാന്വൽ ലെവലുകൾ). ഹോം സ്ക്രീനിൽ നിന്നുള്ള `?filter=stock-alerts` സംരക്ഷിക്കുന്നു.
- പുനരുപയോഗിക്കാവുന്ന UI ഘടകങ്ങൾ: `useInventoryFilters.ts` (വേറിട്ട `draftFilters` & `appliedFilters`; `Reset All`-ന് `Apply` വേണം, `Cancel`/`Escape`/Android Back/ബാക്ക്ഡ്രോപ്പ് മാറ്റങ്ങൾ തള്ളിക്കളയുന്നു), `InventoryFilterSheet.tsx` (മൊബൈൽ `90dvh` ബോട്ടം ഷീറ്റ് & ടാബ്‌ലെറ്റ്/ഡെസ്‌ക്ടോപ്പ് വലത് സൈഡ് ഡ്രോയർ, ലൈവ് `"Show X Products"` കൗണ്ട്), `FilterSection.tsx`, `FilterOption.tsx`, `FilterChip.tsx`, `SearchableFilterList.tsx`, `DynamicAttributeFilter.tsx`, `StockStatusFilter.tsx`, `ActiveFilterChips.tsx` (`Clear Filters` തിരച്ചിൽ ക്വറി നിലനിർത്തുന്നു), `InventoryFilterButton.tsx` (ആക്ടീവ് ഗ്രൂപ്പ് കൗണ്ട് ബാഡ്ജ്), `InventoryEmptyState.tsx` (`"No matching products"`, `Clear Filters` + `Edit Filters`).
- `CategoryChips.tsx`-ൽ മൾട്ടി-കാറ്റഗറി സിങ്ക് ചേർത്തു; `useInventoryScrollRestoration.ts`-ൽ പൂർണ്ണ ഫിൽറ്റർ സെഷൻ സ്റ്റേറ്റ് ചേർത്തു (`POP`/Back പുനഃസ്ഥാപനം). **നിലവിലെ 14 സാമ്പിൾ ഉൽപ്പന്നങ്ങളിൽ** `subcategory`, `brand`, `modelNumber`, `compatibleModels`, `capacity`, `size`, `material`, `customAttributes` ഫീൽഡുകൾ ഇല്ലാത്തതിനാൽ (വ്യാജ ഡാറ്റ ചേർത്തിട്ടില്ല), ആ വിഭാഗങ്ങൾ ശൂന്യമായി കാണിക്കാതെ മറച്ചുവച്ചു; അവ `tests/product-filters.test.ts`-ൽ ഒറ്റപ്പെട്ട ടെസ്റ്റ് കാറ്റലോഗ് ഉപയോഗിച്ച് പൂർണ്ണമായി പരിശോധിച്ചു.
- `tests/product-filters.test.ts` (8 പുതിയ യൂണിറ്റ്/പെർഫോമൻസ് ടെസ്റ്റുകൾ; `5,000` ഉൽപ്പന്ന ഇൻഡക്സ് + ഫിൽറ്റർ `43.2 ms`), `tests/product-filters.spec.ts` (മൊബൈൽ ഷീറ്റ്, ഡെസ്‌ക്ടോപ്പ് സൈഡ് ഡ്രോയർ, ലൈവ് കൗണ്ട്, `Cancel`/`Reset All`/`Apply`, ആക്ടീവ് ചിപ്സ്, Back പുനഃസ്ഥാപനം, `320px` `0px` ഓവർഫ്ലോ).

## Phase 06.2 · ഇന്റലിജന്റ് ഉൽപ്പന്ന തിരച്ചിൽ (Intelligent Product Search)

- `src/inventory/fuzzyProductSearch.ts` എന്ന ബാഹ്യ ആശ്രിതത്വമില്ലാത്ത പ്രാദേശിക ഫസി തിരച്ചിൽ എഞ്ചിൻ ചേർത്തു (`ProductSearchEngine`, `FuzzyProductSearch`, `damerauLevenshteinDistance`, `isProtectedSearchToken`, `buildFuzzyVocabulary`, `findFuzzyWordMatches`, `formatSimilarResultCount`).
  - അക്ഷരക്കുറവ്, അധിക അക്ഷരം, തെറ്റായ അക്ഷരം, അടുത്തടുത്ത അക്ഷരമാറ്റം (`gaskt`, `gaskett`, `gaskit`, `gakset` → `Gasket`; `Burnar`, `Cuker`, `Presure`, `Refrigator`, `Compresor`, `Thermostet`, `Prestege`, `Washng Machin`) എന്നിവയ്ക്കായി കർശന പരിധിയോടുകൂടിയ ഒപ്റ്റിമൽ സ്ട്രിങ് അലൈൻമെന്റ് അൽഗോരിതം (5 അക്ഷരങ്ങളുള്ള ദൂരം-2 പദങ്ങൾക്ക് consonant skeleton സുരക്ഷാ പരിശോധന).
  - **സംഖ്യ/സാങ്കേതിക സംരക്ഷണം:** SKU, മോഡൽ നമ്പർ, കപ്പാസിറ്റി (`5L`, `1.5L`), അളവുകൾ, വോൾട്ടേജ് (`220V`/`110V`), വാട്ടേജ് (`500W`/`550W`), 1–3 അക്ഷരമുള്ള ചെറിയ പദങ്ങൾ എന്നിവയ്ക്ക് ഫസി തിരുത്തൽ ഒരിക്കലും നടപ്പാക്കില്ല (`Gaskit 5L` → `3L`/`15L` ഒരിക്കലും ചേർക്കില്ല).
  - **റാങ്കിങ്:** Phase 06.1-ലെ 1–6 നേരിട്ടുള്ള/ആട്രിബ്യൂട്ട് പൊരുത്തങ്ങൾക്ക് കർശന മുൻഗണന; ഫസി പൊരുത്തങ്ങൾ എല്ലായ്‌പ്പോഴും താഴത്തെ തട്ടിൽ (`tier 7`), ഡ്യൂപ്ലിക്കേറ്റുകളില്ലാതെ. ശക്തമായ നേരിട്ടുള്ള പൊരുത്തം ഉള്ളപ്പോൾ നിർദ്ദേശങ്ങൾ മറയ്ക്കും.
- `SearchSuggestion.tsx` (`"Did you mean \"Gasket\"?"` ടാപ്പ്-ടു-അപ്ലൈ നിർദ്ദേശവും `"Showing similar results for 'gaskit'"` അറിയിപ്പും; സാധുതയുള്ള പദങ്ങളും സംഖ്യകളും നിലനിർത്തുന്നു, ഉപയോക്താവ് ടാപ്പ് ചെയ്യുന്നത് വരെ ക്വറി സ്വയമേ മാറ്റില്ല).
- `recentSearches.ts` & `useRecentSearches.ts` (`aparts.inventory.recentSearches` വേറിട്ട `localStorage` കീ, ഭാവി ഉപയോക്തൃ സ്കോപ്പിങ്, കേസ്/സ്പേസ്-ഇൻസെൻസിറ്റീവ് ഡ്യൂപ്ലിക്കേറ്റ് ഒഴിവാക്കൽ, പരമാവധി `10` സംഭരണം / തുടക്കത്തിൽ `5` പ്രദർശനം, Enter/ഉൽപ്പന്ന തിരഞ്ഞെടുപ്പ്/നിർദ്ദേശ സ്വീകരണം/ചരിത്ര തിരഞ്ഞെടുപ്പ് എന്നിവയിൽ മാത്രം സംഭരണം; വിജയിക്കാത്ത ക്വറികളും ഓരോ കീസ്ട്രോക്കും സംഭരിക്കില്ല).
- `RecentSearchPanel.tsx` & `RecentSearchItem.tsx` (ഫോക്കസ് ചെയ്ത ഒഴിഞ്ഞ സെർച്ച് ബാറിൽ മാത്രം ദൃശ്യം, `Show more` ടോഗിൾ, വ്യക്തിഗത `X` നീക്കം ചെയ്യൽ, `document.body`-ലേക്ക് പോർട്ടൽ ചെയ്ത `"Clear recent searches?"` സ്ഥിരീകരണ `BottomSheet` — `BottomNavigation` തടസ്സം ഒഴിവാക്കാൻ).
- `useProductSearch.ts`, `ProductSearchBar.tsx`, `InventoryPage.tsx`, `src/inventory/index.ts` എന്നിവ പുതുക്കി (`ProductSearchEngine` ഡാറ്റാസെറ്റ് മാറുമ്പോൾ മാത്രം പുതുക്കുന്നു). `tests/intelligent-search.test.ts` (8 പുതിയ ടെസ്റ്റുകൾ; `npm test` ആകെ `73/73`, 100/500/1,000/5,000 ഉൽപ്പന്ന ഫസി ബെഞ്ച്മാർക്ക് `232.6 ms` ആകെ), `tests/intelligent-search.spec.ts` (നിർദ്ദേശ സ്വീകരണം, സംഖ്യാ സംരക്ഷണം, `320px` ഹിസ്റ്ററി പാനൽ & പോർട്ടൽ കൺഫർമേഷൻ, ഗ്രിഡ്/കാറ്റഗറി സംരക്ഷണം), `npm run build` വിജയിച്ചു.

## Phase 06.1 · സ്മാർട്ട് ഉൽപ്പന്ന തിരച്ചിൽ (Smart Product Search)

- `src/inventory/productSearch.ts` എന്ന പൂർണ്ണമായി വേർതിരിച്ച, ബാഹ്യ ആശ്രിതത്വമില്ലാത്ത തിരച്ചിൽ എഞ്ചിൻ ചേർത്തു (`normalizeSearchText`, `normalizeSKU`, `normalizeMeasurements`, `buildProductSearchIndex`, `matchProductKeywords`, `rankSearchResults`, `formatSearchResultCount`).
  - കേസ്-ഇൻസെൻസിറ്റീവ്, ഭാഗിക പദങ്ങൾ, ഏതു ക്രമത്തിലുമുള്ള മൾട്ടി-കീവേഡ് AND തിരച്ചിൽ (`gask pres`, `burner brass`, `prestige gasket`).
  - അളവ് ഏകക സമീകരണം (`5L`/`5 L`/`5 litre`/`5 litres`/`5 liter`/`5ltr` → `5l`; `kg`/`kilo`/`kilogram`, `g`/`gram`, `ml`/`millilitre`, `mm`/`millimetre`, `inch`/`in`/`"`), ദശാംശങ്ങൾ (`1.5L`, `0.5 kg`) സംരക്ഷിക്കുന്നു; **`5L` ഒരിക്കലും `15L` / `50L` ആയി പൊരുത്തപ്പെടില്ല**.
  - SKU തിരച്ചിൽ (`AP-1002`, `AP1002`, `ap 1002`, `1005`) ഉയർന്ന മുൻഗണനയിൽ; വാങ്ങൽ വില/സ്വകാര്യ കുറിപ്പുകൾ/ചിത്ര ബ്ലൊബുകൾ ഇൻഡക്സിൽ ഒരിക്കലും ഉൾപ്പെടുത്തില്ല.
  - 6-തട്ടിലുള്ള റാങ്കിങ് (1: Exact SKU, 2: Exact Name, 3: Name Starts With, 4: Complete Keywords, 5: Partial Keywords, 6: Extra Attributes Only), ഡ്യൂപ്ലിക്കേറ്റുകളില്ലാതെ.
- `ProductSearchBar.tsx` പരിഷ്കരിച്ചു (`"Search by name, SKU or keyword"`, `16px` ടെക്സ്റ്റ്, `autoCapitalize="none"`, `autoCorrect="off"`, `spellCheck={false}`, `enterKeyHint="search"`, Enter കീബോർഡ് മറയ്ക്കൽ, Clear ബട്ടൺ ഫോക്കസ് പുനഃസ്ഥാപനം). `SearchInput`-ൽ `inputRef`, `onClear`, `inputClassName` പിന്തുണ ചേർത്തു.
- `useProductSearch.ts` (ഒരിക്കൽ മാത്രം നിർമ്മിക്കുന്ന മെമ്മോയിസ് ചെയ്ത ഇൻഡക്സും React `useDeferredValue`-വും), `searchHighlight.tsx` (സുരക്ഷിതമായ React `<mark>` ഹൈലൈറ്റിങ്; `dangerouslySetInnerHTML` ഇല്ല), `SearchEmptyState.tsx` (`"No products found"`, `"Try a different product name, SKU or keyword."`, സുരക്ഷിതമായ ക്വറി പ്രദർശനം, `Clear Search`, `Add Product`, ഫിൽറ്ററുകൾ സജീവമാണെങ്കിൽ വേറിട്ട `Clear Filters`), `ProductListToolbar.tsx` (`1 product found` / `8 products found` കൗണ്ട്).
- `tests/product-search.test.ts` (4 പുതിയ ടെസ്റ്റുകൾ; ആകെ `65/65`), `tests/product-search.spec.ts` (2 പുതിയ Playwright ടെസ്റ്റുകൾ; പൂർണ്ണ സ്യൂട്ട് `28/28`), `npm run build` വിജയിച്ചു. (ചെറിയ അക്ഷരപ്പിശക്/ഫസി സെർച്ച്, തിരച്ചിൽ ചരിത്രം, വിപുലമായ ഫിൽറ്റർ പാനൽ എന്നിവ Phase 06.2+ ഘട്ടങ്ങളിലേക്ക് മാറ്റിവച്ചു.)

## Phase 05.10 · ഇൻവെന്ററി UI അന്തിമ പരിഷ്കരണം (Inventory UI Final Refinement)

- **ആവർത്തിച്ചുള്ള തിരച്ചിൽ നിയന്ത്രണം ഒഴിവാക്കി:** `HeaderActions.tsx`-ൽ `hideSearchButton` പ്രോപ്പ് ചേർത്ത് `AppShell.tsx` വഴി `/inventory`-യിൽ മാത്രം ഗ്ലോബൽ ഹെഡറിലെ തിരച്ചിൽ ബട്ടൺ മറച്ചു (ഹോം ഉൾപ്പെടെ മറ്റെല്ലാ റൂട്ടുകളിലും മാറ്റമില്ല).
- **മൊബൈൽ ലംബ സ്ഥലം മെച്ചപ്പെടുത്തി:** `InventoryPage.tsx`-ൽ സ്റ്റിക്കി തിരച്ചിൽ ബാറിന്റെയും കാറ്റഗറി ചിപ്പുകളുടെയും പാഡിങ്/വിടവ് ചുരുക്കിയും `ProductListToolbar.tsx`-ലെ `gap-y-1.5` & മൊബൈൽ `justify-between` വിന്യാസം മെച്ചപ്പെടുത്തിയും `firstCardTop` **26px കുറച്ചു** (`366px → 340px`, `320×568` സ്ക്രീനിൽ ആദ്യ List Card പൂർണ്ണമായി `24 pcs` ബാഡ്ജ് സഹിതം കാണാം; `44×44px` ടച്ച് ടാർഗെറ്റുകൾ മാറ്റമില്ല).
- `tests/inventory-journey.spec.ts` ചേർത്തു (പൂർണ്ണ യാത്ര: കാറ്റഗറി → ഗ്രിഡ് → `Retail Only` → സ്റ്റോക്ക് ഷീറ്റ് / ക്വിക്ക് ആക്ഷൻ ടച്ച്-കോൺഫ്ലിക്റ്റ് പരിശോധന → ഫോട്ടോ പ്രിവ്യൂ → ഉൽപ്പന്ന വിശദാംശങ്ങൾ → Back → ലിസ്റ്റ് വ്യൂ).
- **10 വ്യൂപോയിന്റുകളിലും** (`320×568`, `360×800`, `390×844`, `412×915`, `430×932`, `768×1024`, `1024×768`, `1366×768`, `1440×900`, `844×390` ലാൻഡ്‌സ്‌കേപ്പ്) List & Grid `0px` ഓവർഫ്ലോ സ്ഥിരീകരിച്ചു.
- `npm test` (**61/61**), `npm run build`, പൂർണ്ണ Playwright സ്യൂട്ട് (**26/26**, `routing.spec.ts` & `inventory-journey.spec.ts` ഉൾപ്പെടെ) വിജയിച്ചു.

## Phase 05.9 · വലിയ ഉൽപ്പന്ന പട്ടിക പ്രകടനം (Large Product List Performance)

- `@tanstack/react-virtual` (MIT) ഉപയോഗിച്ച് `src/inventory/`-ൽ വിൻഡോ വെർച്വലൈസേഷൻ ചേർത്തു (`VIRTUALIZATION_THRESHOLD = 48`): `VirtualProductList.tsx` (ഡൈനാമിക് കാർഡ് ഉയരം, `overscan: 6`, സ്ഥിരമായ `sku` കീകൾ), `VirtualProductGrid.tsx` (റെസ്പോൺസീവ് `2–6` കോളങ്ങൾക്കൊത്ത row-based വെർച്വലൈസേഷൻ, `overscan: 4`, അപൂർണ്ണമായ അവസാന വരികൾ, റീസൈസ്/ഓറിയന്റേഷൻ `measure()`), `useInventoryVirtualizer.ts`. ചെറിയ കാറ്റലോഗുകളിൽ (`14` ഉൽപ്പന്നങ്ങൾ) സാധാരണ DOM റെൻഡറിങ് തുടരുന്നു.
- `useInventoryScrollRestoration.ts`-ൽ `VirtualListScrollHandle` (`getAnchorSnapshot`, `scrollToSku`) ബന്ധിപ്പിച്ചു; `5,000` ഉൽപ്പന്നങ്ങളിലും മധ്യഭാഗത്ത് നിന്ന് ലിസ്റ്റ് ↔ ഗ്രിഡ് മാറുമ്പോൾ ഒരേ ഉൽപ്പന്നം വ്യൂപോർട്ടിൽ തന്നെ നിലനിൽക്കുന്നു (`PERF-00205`, `anchorInGrid: true`).
- `productImageCache.ts` (`ProductObjectUrlCache`: `120` എൻട്രികളുടെ ref-counted LRU ഒബ്ജക്റ്റ്-URL കാഷ്, വേർഷൻ ഇൻവാലിഡേഷൻ, `revokeObjectURL`), `OptimizedProductImage.tsx` / `useProductImage`, `ProductThumbnail.tsx` (`priority` / `fetchPriority="high"` / `eager` ആദ്യ കാർഡുകൾക്ക്, `lazy` + `async` ഡീകോഡിങ് മറ്റുള്ളവയ്ക്ക്) എന്നിവ ചേർത്തു.
- `ProductListCard` & `ProductGridCard` `React.memo`-വിലാക്കി; `actionsExpanded` ബൂളിയൻ പ്രോപ്പ്, `InventoryPage`-ൽ `useCallback` ഹാൻഡ്‌ലറുകൾ, `productBySku` `Map`, `activeProducts` ഒറ്റത്തവണ ഫിൽട്ടറിങ്. `inventoryData.ts`-ൽ പങ്കിട്ട `Intl.Collator("en")`, `evaluateProductStock` `Map` കാഷ് (`5,000`-ഇനം സ്റ്റോക്ക്-അലേർട്ട് സോർട്ട് `9.36 ms → 7.29 ms`).
- ഡെവലപ്മെന്റ്-മാത്രം സ്ട്രെസ്-ടെസ്റ്റ് ഹാർനെസ് (`devLargeDataset.ts`, `InventoryPerfPage.tsx`, `/dev/inventory-perf` `import.meta.env.DEV`-ൽ മാത്രം; പ്രൊഡക്ഷൻ `dist/`-ൽ പൂജ്യം ബൈറ്റുകൾ). യഥാർഥ Chrome (`390×844`, `5,000` ഉൽപ്പന്നങ്ങൾ): ആദ്യ ലോഡ് `13,417 ms → 1,505 ms` (**8.9× വേഗത**), List DOM `154,488 → 400` (`5,000 → 10` കാർഡുകൾ), List ഹീപ്പ് `109 MB → 24 MB`, List→Grid സ്വിച്ച് `14,372 ms → 277 ms` (**51.9× വേഗത**), Grid ഹീപ്പ് `243 MB → 26 MB`.
- `docs/PERFORMANCE.md` സൃഷ്ടിച്ചു. `tests/performance.test.ts` (4 പുതിയ ടെസ്റ്റുകൾ; ആകെ `61/61`), പൂർണ്ണ Playwright റിഗ്രഷൻ സ്യൂട്ട് (`22/22`), `npm run build` (`main-*.js`: `176.67 → 229.11 kB` raw / `48.04 → 63.31 kB` gzip) വിജയിച്ചു.

## Phase 05.8 · ലിസ്റ്റ് & ഗ്രിഡ് വ്യൂ സ്വിച്ചിങ് (List & Grid View Switching)

- `src/inventory/InventoryPreferences.ts` (കേന്ദ്രീകൃത `aparts.inventory.viewMode` കീ, ഭാവിയിലെ ഉപയോക്തൃ സ്കോപ്പിംഗിനുള്ള `getInventoryViewModeStorageKey`, മൂല്യപരിശോധന, `localStorage` ലഭ്യമല്ലാത്തപ്പോൾ സുരക്ഷിത `"list"` ഫാൾബാക്ക്, `resolveScrollAnchorSku`), `useInventoryViewMode.ts` (ആദ്യ റെൻഡറിൽ തെറ്റായ വ്യൂ ഫ്ലാഷ് ഒഴിവാക്കുന്ന സിൻക്രണസ് ഹൈഡ്രേഷൻ, ക്രോസ്-ടാബ് സിങ്ക്, ബ്രൗസർ ഹിസ്റ്ററി എൻട്രി ചേർക്കാതെയുള്ള സ്വിച്ചിങ്), `InventoryViewSwitcher.tsx` (പുനരുപയോഗിക്കാവുന്ന `List` / `LayoutGrid` സെഗ്‌മെന്റഡ് കൺട്രോൾ, `44×44px` ടച്ച് ടാർഗെറ്റ്, `aria-pressed`, സോഫ്റ്റ് ടീൽ സജീവ നില) എന്നിവ ചേർത്ത് `ProductListToolbar`-ൽ ഉപയോഗിച്ചു.
- `ProductListCard` & `ProductGridCard`-ൽ രൂപകൽപ്പന മാറ്റാതെ സ്ഥിരമായ `data-product-sku` ആങ്കർ ചേർത്തു. `useInventoryScrollRestoration.ts` വഴി ലിസ്റ്റ് ↔ ഗ്രിഡ് മാറുമ്പോഴും ഓറിയന്റേഷൻ/വലുപ്പം മാറുമ്പോഴും സ്റ്റിക്കി ഹെഡറിനു/സെർച്ച് ബാറിനു താഴെ കാണുന്ന ആദ്യ ഉൽപ്പന്നത്തിന്റെ യഥാർഥ സ്ഥാനം പുനഃസ്ഥാപിക്കുന്നു (`restoringRef` സംരക്ഷണവും റാപ്പിഡ്-ടോഗിൾ ഡ്രിഫ്റ്റ് തടയലും സഹിതം).
- ഉൽപ്പന്ന വിശദാംശ പേജിൽ നിന്ന് മടങ്ങുമ്പോൾ (`POP` നാവിഗേഷൻ) തിരഞ്ഞെടുത്ത കാറ്റഗറി, തിരച്ചിൽ വാക്ക് (`readInventorySessionState` / `saveInventorySessionState` ഇൻ-മെമ്മറി സെഷൻ സ്റ്റോർ), URL `?filter=stock-alerts`, `viewMode`, `priceDisplayMode`, സ്ക്രോൾ സ്ഥാനം എന്നിവയെല്ലാം സംരക്ഷിക്കപ്പെടുന്നു.
- **അറിയപ്പെടുന്ന പരിമിതികൾ:** ഇൻവെന്ററി ടൂൾബാർ (വ്യൂ സ്വിച്ചർ ഉൾപ്പെടെ) പേജിന് മുകളിലൂടെ സ്ക്രോൾ ചെയ്തുപോകുന്നതിനാൽ, നീണ്ട പട്ടികയുടെ താഴെ നിന്ന് വ്യൂ മാറ്റാൻ ഉപയോക്താവ് മുകളിലേക്ക് സ്ക്രോൾ ചെയ്യേണ്ടി വരും (ഭാവിയിൽ സ്റ്റിക്കി ടൂൾബാർ പരിഗണിക്കാം). വളരെ നീണ്ട ലിസ്റ്റിന്റെ അടിഭാഗത്ത് നിന്ന് ഉയരം കുറഞ്ഞ ഗ്രിഡ് വ്യൂവിലേക്ക് മാറുമ്പോൾ ബ്രൗസറിന്റെ `maxScroll` പരിധിയിൽ സ്ക്രോൾ സ്ഥാനം സ്വാഭാവികമായി ക്ലാമ്പ് ആകും.
- `tests/view-switching.test.ts` (4 പുതിയ ടെസ്റ്റുകൾ; 1, 5, 50, 100, 500 ഉൽപ്പന്നങ്ങളിലെ ആങ്കർ റെസൊല്യൂഷൻ; ആകെ `57/57`), `tests/view-switching.spec.ts` (3 Playwright ടെസ്റ്റുകൾ; പൂർണ്ണ സ്യൂട്ട് `22/22` വിജയിച്ചു), `npm run build` വിജയിച്ചു.

## Phase 05.7 · പ്രോഡക്ട് ക്വിക്ക് ആക്ഷനുകൾ (Product Quick Actions)

- എല്ലാ ലിസ്റ്റ് & ഗ്രിഡ് ഉൽപ്പന്ന കാർഡുകളിലെയും `EllipsisVertical` (`44×44px`) ത്രീ-ഡോട്ട് ബട്ടൺ സജീവമാക്കി (`ProductCardActions`: പ്രൊപ്പഗേഷൻ തടയുന്നു, `aria-haspopup`/`aria-expanded`, ഗ്രിഡ് ഫോട്ടോയുടെ മൂല മറയ്ക്കാതെ ചെറിയ ഫ്ലോട്ടിങ് വൃത്താകൃതിയിലുള്ള പില്ലും `44×44px` ടച്ച് ഏരിയയും).
- `src/inventory/productQuickActions.ts`-ൽ കേന്ദ്രീകൃത കോൺഫിഗറേഷനും സുരക്ഷാ നിയമങ്ങളും ചേർത്തു (`getProductQuickActions`, `getAddToBillAvailability`, `getStockActionLabel`):
  - ക്രമം: `View Details` (`/inventory/:sku` നിലവിലെ റൂട്ടിലേക്ക്, സ്ക്രോൾ സ്ഥാനം സംരക്ഷിച്ച്), `Add to Bill` (ഉടമയ്ക്ക് മാത്രം, ടീൽ ഊന്നൽ), `Edit Product`, `Adjust Stock` / `Update Stock Level` / `Set Opening Stock` (ട്രാക്കിങ് മോഡ് അനുസരിച്ച്; മാറ്റം അനുവദിക്കില്ല), `Update Price` / `Update Selling Prices`, `Archive Product` (വിഭജനരേഖയ്ക്ക് താഴെ, ഉടമയ്ക്ക് മാത്രം, മുന്നറിയിപ്പ് നിറം).
  - `Add to Bill` സുരക്ഷാ നിയമങ്ങൾ: `0` സ്റ്റോക്ക് (`Out of Stock`), നെഗറ്റീവ് സ്റ്റോക്ക് (`Review required before billing`), തുറക്കൽ സ്റ്റോക്ക് സെറ്റ് ചെയ്യാത്തവ (`Set opening stock first`), ഡ്രാഫ്റ്റിൽ എല്ലാം ചേർത്ത കൗണ്ടഡ് സ്റ്റോക്ക് (`All X pcs already in draft`), മാന്വൽ `Out of Stock` എന്നിവ തടയുന്നു; കാണാത്ത വിൽപ്പന വിലയ്ക്ക് വാങ്ങൽ വില പകരം നൽകാതെ `Enter selling price manually` സൂചന നൽകുന്നു.
  - റോൾ-അധിഷ്ഠിത ദൃശ്യത (`owner` vs `admin` — ഡീഫോൾട്ട് പ്രിവ്യൂ `owner`; ബില്ലിങ്ങും ആർക്കൈവും ഉടമയ്ക്ക് മാത്രം). ലൈവ് ഫോം/മ്യൂട്ടേഷൻ ഇല്ലാത്ത പ്രവർത്തനങ്ങൾ വ്യാജ വിജയ സന്ദേശങ്ങളില്ലാതെ സത്യസന്ധമായി `"Coming soon"` എന്ന് അടയാളപ്പെടുത്തുന്നു.
- പുനരുപയോഗിക്കാവുന്ന `ProductActionItem`, `ProductActionSheet` (`max-h-[85dvh]`, `56px` തംബ്നെയിൽ ഹെഡർ, സ്വൈപ്പ്-ഡൗൺ, സേഫ്-ഏരിയ, സ്ക്രോൾ ലോക്ക്, Cancel/Close/Escape/Android Back), `ProductActionMenu` (ഡെസ്‌ക്ടോപ്പ് പോർട്ടൽ പോപ്പോവർ, കീബോർഡ് നാവിഗേഷൻ, സൈഡ്ബാർ/വ്യൂപോർട്ട് ക്ലാമ്പിങ്), `ArchiveProductConfirmation` (`BottomSheet` പുനരുപയോഗിച്ച് വ്യക്തമായ പ്രിവ്യൂ-മാത്രം മുന്നറിയിപ്പും `Cancel` ബട്ടണും; സ്ഥിരമായ ഡിലീഷൻ ഒരിക്കലുമില്ല), `ProductQuickActions` & ഹിസ്റ്ററി-ബാക്ക്ഡ് `useProductQuickActions` (മൊബൈൽ ഷീറ്റ്/ആർക്കൈവ് ഒന്നിനു മുകളിൽ ഒന്നാകാതെ `replace: true` നാവിഗേഷൻ, റാപ്പിഡ്-ടാപ്പ് ലോക്ക്, ഫോക്കസ് പുനഃസ്ഥാപനം).
- **QA-യിൽ കണ്ടെത്തി പരിഹരിച്ച പ്രശ്നങ്ങൾ:** (1) `320px` ഗ്രിഡ് കാർഡിൽ `44×44px` വെളുത്ത ബട്ടൺ പശ്ചാത്തലം ഫോട്ടോ അരികിൽ മറച്ചതിനെ ചെറിയ `28×28px` ഫ്ലോട്ടിങ് പിൽ (`44×44px` ടച്ച് ഏരിയ നിലനിർത്തി) ആക്കി പരിഹരിച്ചു; (2) `1440px` ഡെസ്‌ക്ടോപ്പിൽ `ProductActionMenu` ഇടത് സൈഡ്ബാറിൽ കയറിയത് `aside` ബൗണ്ടറി പരിശോധിച്ച് വലത്തോട്ട് അലൈൻ ചെയ്ത് പരിഹരിച്ചു.
- `tests/product-quick-actions.test.ts` (4 പുതിയ ടെസ്റ്റുകൾ; ആകെ `53/53`), `tests/product-quick-actions.spec.ts` (List/Grid/Details/Back/Cancel/Archive പ്രിവ്യൂ/സ്ക്രോൾ പുനഃസ്ഥാപനം/`320px` ഓവർഫ്ലോ/`1440px` കീബോർഡ് മെനു), `tests/product-list-card.spec.ts` അപ്‌ഡേറ്റ്; `npm run build` വിജയിച്ചു.

## Phase 05.6 · സ്റ്റോക്ക് നിലയും എണ്ണവും പ്രദർശിപ്പിക്കൽ (Stock Status & Quantity Display)

- `src/inventory/StockStatusFormatter.ts` എന്ന കേന്ദ്രീകൃത ശുദ്ധ-ലോജിക് മൊഡ്യൂൾ ചേർത്തു (`formatPieces`, `formatProductStockStatus`): എല്ലാ ഇൻവെന്ററി ലിസ്റ്റ്/ഗ്രിഡ്/ഡീറ്റെയിൽസ്/ഹോം അലേർട്ട് കാഴ്ചകളിലും ഒരേ സ്റ്റോക്ക് ലേബലുകളും നിറങ്ങളും ഉറപ്പാക്കി (`en-IN` നമ്പർ ഗ്രൂപ്പിങ്, ഏകവചനം/ബഹുവചനം: `1 pc left`, `2 pcs left`, `1,250 pcs`, `Out of Stock`, `Stock not set`). `src/inventory/productDisplay.ts`-ലെ `getProductStockDisplay` ഇതിലേക്ക് റൂട്ട് ചെയ്തു.
- ഉൽപ്പന്നം-തോറുമുള്ള ലോ-സ്റ്റോക്ക് പരിധി (`lowStockThreshold`) കർശനമായി പാലിക്കുന്നു; മാന്വൽ സ്റ്റോക്ക് ലെവലുകൾ (`High` പച്ച, `Medium` നീല, `Low` ആമ്പർ, `Very Low` ഓറഞ്ച്, `Out of Stock` ചുവപ്പ്, `Stock not set` ഗ്രേ) ഒരിക്കലും എണ്ണങ്ങളോ ശതമാനങ്ങളോ ആക്കി അനുമാനിക്കുന്നില്ല. ലിസ്റ്റ്/ഗ്രിഡ് കാർഡുകളിലെ മാന്വൽ ബാഡ്ജുകളിൽ ചെറിയ `M` സൂചകം കാണിക്കുന്നു (`StockStatusBadge`).
- ഓഫ്‌ലൈൻ സിങ്ക് പൊരുത്തക്കേടുകൾക്കായി നെഗറ്റീവ് സ്റ്റോക്ക് സുരക്ഷാ അവസ്ഥ ചേർത്തു: `rawQty < 0` ഒരിക്കലും `0` ആക്കി മാറ്റാതെ യഥാർഥ നെഗറ്റീവ് മൂല്യം നിലനിർത്തി `Review Required` (`review_required`, ചുവപ്പ് `AlertOctagon` ബാഡ്ജ്) കാണിക്കുന്നു. `src/home/stockAlerts.ts`-ൽ `evaluateProductStock` നെഗറ്റീവ് സ്റ്റോക്കിനെ സാധാരണ ലോ-സ്റ്റോക്ക് എണ്ണത്തിൽ നിന്ന് മാറ്റിനിർത്തുകയും `getNegativeStockReviewProducts(products)` ഹെൽപ്പർ നൽകുകയും ചെയ്യുന്നു.
- പുനരുപയോഗിക്കാവുന്ന `StockStatusIndicator`, `ProductStockBadge` (`44px` ടച്ച് ടാർഗെറ്റ്, വിഷ്വൽ പിൽ വലുതാക്കാതെ `-my-2.5 py-2.5`, കാർഡ് നാവിഗേഷൻ തടയുന്നു), റീഡ്-ഒൺലി `StockInformationSheet` (`BottomSheet` + ഹിസ്റ്ററി-ബാക്ക്ഡ് `useStockInfoSheet`, Android/ബ്രൗസർ Back, Escape, Close ബട്ടൺ) എന്നിവ ചേർത്ത് `ProductListCard`, `ProductGridCard`, `ProductGrid`, `ProductContentArea`, `InventoryPage`, `ProductDetailPlaceholderPage` എന്നിവയിൽ ബന്ധിപ്പിച്ചു.
  - Counted: `Tracking`, `Available`, `Low stock limit`, `Status` (നെഗറ്റീവ് ആണെങ്കിൽ `Review Required` മുന്നറിയിപ്പ്).
  - Manual: `Tracking`, `Stock level` + അർഥവിവരണം (എണ്ണവും ലോ-സ്റ്റോക്ക് പരിധിയും കാണിക്കുന്നില്ല).
  - Unconfigured: `Opening stock has not been set.` — എഡിറ്റിങ് നിയന്ത്രണങ്ങളോ വാങ്ങൽ വിലയോ കാണിക്കുന്നില്ല.
- `tests/stock-display.test.ts` (4 പുതിയ ടെസ്റ്റ് സ്യൂട്ട് ഇനങ്ങൾ; 13 അതിർത്തി കേസുകളും നെഗറ്റീവ് സ്റ്റോക്ക് വേർതിരിവും; ആകെ `49/49`), `tests/stock-display.spec.ts` (List/Grid/Details ഷീറ്റ്, 44px ടാർഗെറ്റ്, Back/Escape/Close, ഹോം അലേർട്ട് സ്ഥിരത, 4 വില മോഡുകൾ, 320px/1440px), `tests/product-list-card.test.ts` / `spec.ts` & `tests/product-grid.spec.ts` ലേബൽ പുതുക്കലുകൾ; `npm run build` വിജയിച്ചു.

## Phase 05.5 · റീട്ടെയിൽ & ഹോൾസെയിൽ വില പ്രദർശനം (Retail & Wholesale Price Display)

- `src/inventory/`-ൽ വില ദൃശ്യതാ നിയന്ത്രണങ്ങൾ ചേർത്തു: `priceVisibility.ts` (`PRICE_DISPLAY_MODES`: `"retail"`, `"wholesale"`, `"both"`, `"hidden"`, ഡീഫോൾട്ട് `"both"`), `PriceVisibilityProvider` / `usePriceVisibility` (`usePriceDisplayMode` അലിയാസ്, ഹോം പ്രൈവസി ടോഗിളിൽ നിന്ന് വേറിട്ട `aparts.inventory.priceDisplayMode` `localStorage` കീ + ഭാവിയിലെ ഉപയോക്തൃ സ്കോപ്പിനുള്ള `getPriceVisibilityStorageKey`, ആദ്യ റെൻഡറിൽ ഫ്ലാഷ് ഒഴിവാക്കാൻ സിൻക്രണസ് ലോഡിങ് & ടാബ് സിങ്ക്), `PriceDisplaySelector` (`PriceDisplayControl` അലിയാസ്), `PriceDisplaySheet`.
- ഇൻവെന്ററി ടൂൾബാറിൽ List/Grid ബട്ടണുകൾക്ക് സമീപം `Eye`/`EyeOff`/`ChevronDown` ഐക്കണുകളുള്ള കോംപാക്ട് സെലക്ടർ (`44px+`). മൊബൈലിൽ (`<768px`) ഹിസ്റ്ററി-ബാക്ക്ഡ് `BottomSheet` (`Retail Only`, `Wholesale Only`, `Both Prices`, `Hide Prices`; റേഡിയോ ഓപ്ഷനുകൾ, തൽക്ഷണം പ്രയോഗിച്ച് തനിയെ അടയുന്നു, `preventScroll` വഴി സ്ക്രോൾ സ്ഥാനം സംരക്ഷിക്കുന്നു, പുറത്ത് ടാപ്പ്/Escape/Android Back പിന്തുണ), ഡെസ്‌ക്ടോപ്പിൽ (`>=768px`) കീബോർഡ്-നാവിഗേറ്റബിൾ പോപ്പോവർ ഡ്രോപ്പ്ഡൗൺ.
- `ProductPriceDisplay`, `ProductListCard`, `ProductGridCard` എന്നിവ നാലു മോഡുകളും ഒരേപോലെ പിന്തുണയ്ക്കുന്നു: മറച്ച വിലകൾ DOM/ടെക്സ്റ്റ്/ടൂൾടിപ്പ്/ARIA എന്നിവയിൽ നിന്നുപോലും പൂർണ്ണമായി ഒഴിവാക്കുന്നു; `Hide Prices`-ൽ ഒഴിഞ്ഞ പ്ലേസ്ഹോൾഡറില്ലാതെ കാർഡുകൾ കൂടുതൽ ഒതുക്കമുള്ളതാകുന്നു; `Retail Only` / `Wholesale Only`-ൽ ദൃശ്യമായ വിലയ്ക്ക് അൽപം കൂടുതൽ പ്രാധാന്യം; ഇല്ലാത്ത വിലയ്ക്ക് `—` (യഥാർഥ `₹0`-വിൽ നിന്ന് വ്യത്യസ്തം). `ProductImageViewer` തുടർന്നും വില/സാമ്പത്തിക വിവരങ്ങളില്ലാതെ തുടരുന്നു.
- `src/app/App.tsx`-ൽ `PriceVisibilityProvider` ഉൾപ്പെടുത്തി റൂട്ടുകൾ മാറുമ്പോഴും റീലോഡ് ചെയ്യുമ്പോഴും മുൻഗണന സംരക്ഷിക്കുന്നു. യഥാർഥ ഉൽപ്പന്ന വിലകൾ, ബില്ലിങ് ഡ്രാഫ്റ്റുകൾ, സ്റ്റോക്ക് എന്നിവയിലൊന്നും മാറ്റം വരുത്തുന്നില്ല.
- `tests/price-visibility.test.ts` (4 പുതിയ ടെസ്റ്റുകൾ; ആകെ `45/45`), `tests/price-visibility.spec.ts` (4 മോഡുകൾ, ബോട്ടം ഷീറ്റ്, ഡ്രോപ്പ്ഡൗൺ കീബോർഡ് നാവിഗേഷൻ, റീലോഡ് പെർസിസ്റ്റൻസ്, ഹോം ടോഗിൾ വേർതിരിവ്, 7-വ്യൂപോയിന്റ് `320–1440px` ഓഡിറ്റ്), `npm run build` വിജയിച്ചു.

## Phase 05.4 · ഉൽപ്പന്ന ചിത്രങ്ങളും പൂർണ്ണ-സ്ക്രീൻ പ്രിവ്യൂവും (Product Photos & Image Preview)

- `src/image-viewer/`-ൽ ഉപഭോക്താവിന് സുരക്ഷിതമായി കാണിക്കാവുന്ന പുനരുപയോഗിക്കാവുന്ന `ProductImageViewer`, `ZoomableImage`, `ImageThumbnailStrip`, `ImageViewerToolbar`, `ImageLoadingState`, `useProductImageViewer`, `photoViewer.ts`, `productPhotoFixtures.ts` എന്നിവ ചേർത്തു (പണമടച്ച ആശ്രിത പാക്കേജുകളില്ല).
- List View തംബ്നെയിൽ, Grid View ചിത്രം, Product Details ചിത്രം എന്നീ 3 ഇടങ്ങളിൽ നിന്ന് തുറക്കാം; കാർഡിന്റെ മറ്റ് ഭാഗങ്ങളിൽ ടാപ്പ് ചെയ്യുമ്പോൾ വിശദാംശ പേജിലേക്കുള്ള നാവിഗേഷൻ മാറ്റമില്ലാതെ തുടരും. താഴെ **ഉൽപ്പന്നത്തിന്റെ പേരും SKU-വും മാത്രം** (വില, സ്റ്റോക്ക്, സപ്ലയർ, ലാഭം, Edit/Delete എന്നിവയൊന്നുമില്ല).
- `100dvh` ഇരുണ്ട ഫുൾ-സ്ക്രീൻ മോഡൽ, സേഫ്-ഏരിയ പിന്തുണ, പിഞ്ച്-ടു-സൂം (`1×–5×`), ഡബിൾ-ടാപ്പ് സൂം (`1× ↔ 2.5×`), സിംഗിൾ-ടാപ്പ് ഇമ്മേഴ്സീവ് ടോഗിൾ, പാൻ ബൗണ്ടുകൾ, മൾട്ടി-ഫോട്ടോ സ്വൈപ്പ്/തംബ്നെയിൽ സ്ട്രിപ്പ്/കൗണ്ടർ (`1 / 5`), സിംഗിൾ-ഫോട്ടോയിൽ അധിക നിയന്ത്രണങ്ങൾ മറയ്ക്കൽ, താഴേക്ക് സ്വൈപ്പ് ചെയ്ത് അടയ്ക്കൽ, ഡെസ്‌ക്ടോപ്പ് മൗസ് വീൽ സൂം/ഡ്രാഗ്/അമ്പടയാള/Escape കീകൾ, സൂം ബട്ടൺ ബദലുകൾ.
- ഹിസ്റ്ററി-ബാക്ക്ഡ് `useProductImageViewer` വഴി Android / ബ്രൗസർ Back അമർത്തുമ്പോൾ പേജ് റീലോഡ് ആകാതെ സ്ക്രോൾ സ്ഥാനം, കാറ്റഗറി, തിരച്ചിൽ, ഫിൽറ്റർ, List/Grid മോഡ്, തംബ്നെയിൽ ഫോക്കസ് എന്നിവ സംരക്ഷിച്ച് വ്യൂവർ മാത്രം അടയ്ക്കുന്നു. `public/sample-photos/`-ൽ ഒരേ സ്പെയർ പാർട്ടുകളുടെ യഥാർഥ ക്രോപ്പുകൾ (`AP-1001` 5 ചിത്രങ്ങൾ, `AP-1002` 3 ചിത്രങ്ങൾ, `AP-1004` സ്ക്വയർ, `AP-1016` പോർട്രെയിറ്റ്, `AP-1014` ലാൻഡ്‌സ്‌കേപ്പ്, `AP-1007` ഭാഗിക പിശക്, `AP-1015` പിശക് + Retry).
- **QA-യിൽ കണ്ടെത്തി പരിഹരിച്ച പ്രശ്നങ്ങൾ:** (1) `ProductGridCard` ഇമേജ് ബട്ടണിലെ `block` കാരണം `320px`-ൽ 1:1 അനുപാതത്തിൽ വന്ന അധിക ബേസ്‌ലൈൻ ഉയരം `flex` ഉപയോഗിച്ച് പരിഹരിച്ചു; (2) React 19 പാസീവ് `onWheel`-ന് പകരം നോൺ-പാസീവ് നേറ്റീവ് `wheel` ലിസണർ നൽകി ഡെസ്‌ക്ടോപ്പ് മൗസ് വീൽ സൂം കൃത്യമാക്കി.
- `tests/image-viewer.test.ts` (6 പുതിയ ടെസ്റ്റുകൾ; ആകെ `41/41`), `tests/image-viewer.spec.ts` (മൊബൈൽ/ലാൻഡ്‌സ്‌കേപ്പ്/ടാബ്‌ലെറ്റ്/ഡെസ്‌ക്ടോപ്പ്), `npm run build` വിജയിച്ചു. (രണ്ട് വിരലുള്ള പിഞ്ച്-ടു-സൂം, താഴേക്ക് സ്വൈപ്പ്-ഡിസ്മിസ്, Android സിസ്റ്റം Back എന്നിവ യഥാർഥ Android ഫോണിലും നേരിട്ട് പരീക്ഷിക്കണം.)

## Phase 05.3 · പ്രോഡക്ട് ഗ്രിഡ് കാഴ്ച (Product Grid View)

- `src/inventory/`-ൽ ഫോട്ടോയ്ക്ക് മുൻഗണന നൽകുന്ന പുനരുപയോഗിക്കാവുന്ന `ProductGrid`, `ProductGridCard` എന്നിവ ചേർത്ത് `ProductContentArea`-ലെ താൽക്കാലിക ഗ്രിഡ് മാറ്റി; നിലവിലെ ലിസ്റ്റ് കാഴ്ചയും തിരച്ചിൽ/ഫിൽറ്ററുകളും മാറ്റമില്ലാതെ സംരക്ഷിച്ചു.
- റെസ്പോൺസീവ് CSS ഗ്രിഡ്: മൊബൈൽ (`320–767px`) 2 കോളങ്ങൾ (`10–12px` വിടവ്), ടാബ്‌ലെറ്റ് (`768px+`) 3 കോളങ്ങൾ, ഡെസ്‌ക്ടോപ്പ് (`1024px+`, സൈഡ്ബാർ കണക്കിലെടുത്ത്) 4–6 കോളങ്ങൾ (`lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6`).
- `ProductThumbnail`-ൽ `fluid` (`aspect-square w-full`, `object-fit: contain`, ലേസി ലോഡിങ്, `Package` ഫാൾബാക്ക്) ഓപ്ഷനും `ProductPriceDisplay`-ൽ ഒതുക്കമുള്ള `layout="rows"` ഓപ്ഷനും ചേർത്തു. ഓരോ വരിയിലും തുല്യ കാർഡ് ഉയരം, താഴെ വിന്യസിച്ച `Retail` / `Wholesale` വിലകൾ (വാങ്ങൽ വിലയോ ലാഭമോ ഷോപ്പിങ്-സൈറ്റ് ബട്ടണുകളോ ഇല്ല), `StockStatusBadge`, ഓപ്ഷണൽ `onActionsClick` / `onImageClick` വേറിട്ട സ്ലോട്ടുകൾ.
- **QA-യിൽ കണ്ടെത്തി പരിഹരിച്ച പ്രശ്നം:** `ProductName`-ലെ `block` ക്ലാസ് Tailwind v4 `line-clamp-2`-നെ മറികടന്ന് `320px`-ൽ 3 വരിയായിരുന്ന പ്രശ്നം `block` നീക്കി പരിഹരിച്ചു; എല്ലാ വ്യൂപോയിന്റുകളിലും പരമാവധി 2 വരി + എലിപ്സിസ് ടെസ്റ്റിൽ ഉറപ്പാക്കി.
- `tests/product-grid.spec.ts` (7-വ്യൂപോയിന്റ് `320–1440px` ഓഡിറ്റ്: കോളം എണ്ണം, 1:1 ചിത്രം, തുല്യ ഉയരം, സ്റ്റിക്കി സെർച്ച് `z-index`, `0px` ഓവർഫ്ലോ, ഫിൽറ്റർ സംരക്ഷണം), `npm test` (`35/35`), `npm run build` വിജയിച്ചു.

## Phase 05.2 · പ്രോഡക്ട് ലിസ്റ്റ് കാർഡ് രൂപകൽപ്പന (Product List Card Design)

- `src/inventory/`-ൽ പുനരുപയോഗിക്കാവുന്ന മൊബൈൽ-ആദ്യ ഘടകങ്ങൾ ചേർത്തു: `ProductListCard`, `ProductName`, `ProductPriceDisplay`, `ProductCardActions`, `productDisplay.ts` (`formatOptionalINRPaise`, `getProductStockDisplay`). `src/home/`-ലെ `ProductThumbnail` (`size={80}`, `mix-blend-multiply`, URL-മാറുമ്പോൾ പിശക് റീസെറ്റ്, `product-thumbnail-fallback`) & `StockStatusBadge` (`in_stock` പച്ച, `medium` നീല, `unset` ഗ്രേ) എന്നിവ പിൻമാറ്റ അനുയോജ്യതയോടെ വികസിപ്പിച്ചു.
- ഇടതുവശത്ത് `80×80px` ചതുരാകൃതിയിലുള്ള ഉൽപ്പന്ന ചിത്രം (ക്രോപ്പിങ് ഇല്ലാതെ `object-fit: contain`), 2 വരി വരെയുള്ള പേര്, SKU, വശങ്ങളിലായി `Retail` / `Wholesale` വിലകൾ (വാങ്ങൽ വിലയും ലാഭവും ഒരിക്കലും കാണിക്കുന്നില്ല; ലഭ്യമല്ലാത്ത വിലകൾക്ക് `₹0` അല്ലാതെ `—`), താഴത്തെ വരിയിൽ വിഭാഗവും സ്റ്റോക്ക് ബാഡ്ജും (`24 pcs`, `1 pc`, `0 pcs`, `High`/`Medium`/`Low`/`Very Low`/`Out of Stock`, `Not set`), മുകളിൽ-വലതുവശത്ത് `44×44px` ഡിസേബിൾ ചെയ്ത `EllipsisVertical` പ്രിവ്യൂ ബട്ടൺ (നെസ്റ്റഡ് `<button>` ഇല്ല; ചിത്രത്തിനും ആക്ഷനും വേറിട്ട സ്ലോട്ടുകൾ).
- `src/inventory/inventoryData.ts`-ൽ `src/home/lowStockSampleData.ts` മാറ്റാതെ തന്നെ `Washing Machine Drain Pump` (`AP-1006`) ചേർത്ത് സജീവ ഉൽപ്പന്നങ്ങൾ `14` ആയി (`Stock Alerts`: `8` തന്നെ), കാണാത്ത റീട്ടെയിൽ/ഹോൾസെയിൽ/രണ്ടു വിലകളും, ദശാംശ വിലകൾ (`AP-1014`), നീണ്ട പേരുകൾ (`AP-1003`, `AP-1007`) എന്നിവ ഉൾപ്പെടുത്തി; `ProductDetailPlaceholderPage`-ൽ `findInventoryProductBySku` പിന്തുണ ചേർത്തു.
- **QA-യിൽ കണ്ടെത്തി പരിഹരിച്ച പ്രശ്നങ്ങൾ:** (1) സ്ക്രോൾ ചെയ്ത കാർഡിന്റെ തംബ്നെയിൽ/ആക്ഷൻ ബട്ടൺ സ്റ്റിക്കി തിരച്ചിൽ ബാറിന് മുകളിൽ കാണുന്ന പ്രശ്നം `ProductListCard`-ൽ `isolate` ഉം സ്റ്റിക്കി തിരച്ചിൽ ബാറിൽ `z-[15]` ഉം നൽകി പരിഹരിച്ചു; (2) `ProductListCard` തംബ്നെയിൽ റാപ്പറിലെ ബേസ്‌ലൈൻ അധിക `5px` `flex` ഉപയോഗിച്ച് കൃത്യം `80×80px` ആക്കി; (3) വിശദാംശ പേജിലേക്ക് പോകുമ്പോൾ ബ്രൗസർ സ്ക്രോൾ ക്ലാമ്പിങ് മൂലം സംരക്ഷിച്ച സ്ക്രോൾ സ്ഥാനം `0` ആകുന്ന റേസ് കണ്ടീഷൻ `useScrollRestoration.ts`-ൽ (`history.scrollRestoration = "manual"` + തത്സമയ `window.location.pathname` പരിശോധന) പരിഹരിച്ചു.
- `tests/product-list-card.test.ts` (4 പുതിയ ടെസ്റ്റുകൾ; ആകെ `35/35`), `tests/product-list-card.spec.ts`, `tests/inventory.test.ts` & `tests/inventory.spec.ts` പുതുക്കൽ, `320–1440px` 6-വ്യൂപോയിന്റ് പരിശോധന (സ്ക്രോൾ ചെയ്യുമ്പോൾ മൊബൈലിൽ കുറഞ്ഞത് 3 പൂർണ്ണ കാർഡുകൾ ദൃശ്യം, `0px` ഓവർഫ്ലോ).

## Phase 05.1 · ഇൻവെന്ററി പേജ് ലേഔട്ട് (Inventory Page Layout)

- `/inventory` റൂട്ടിലെ താൽക്കാലിക പ്ലേസ്ഹോൾഡറിന് പകരം `src/inventory/`-ൽ `InventoryPage`, `InventoryHeader`, `ProductSearchBar`, `InventoryFilterButton`, `CategoryChips`, `ProductListToolbar`, `ProductContentArea`, `InventoryEmptyState`, `inventoryData.ts` എന്നിവ ചേർത്തു.
- യഥാർഥ സജീവ ഉൽപ്പന്നങ്ങളുടെ എണ്ണം (`13 Products`; ആർക്കൈവ് ചെയ്ത `AP-1010` ഒഴിവാക്കി, വാങ്ങൽ വിലകൾ കാണിക്കുന്നില്ല), ഹെഡറിനു താഴെ സ്റ്റിക്കിയായി നിൽക്കുന്ന തിരച്ചിൽ ബാറും ഫിൽറ്റർ ബട്ടണും (Phase 06 നോട്ടീസ് ഷീറ്റ്).
- ഒരു വരിയിൽ തിരശ്ചീനമായി സ്ക്രോൾ ചെയ്യാവുന്ന കാറ്റഗറി ചിപ്പുകൾ (`All`, `Pressure Cooker`, `Gas Stove`, `Washing Machine`, `Refrigerator`, `Others`), List/Grid ലേഔട്ട് സ്വിച്ചർ (44×44px ടാർഗെറ്റുകൾ), താൽക്കാലിക പേര് + തംബ്നെയിൽ സ്പേസ് വരികൾ (വിശദമായ കാർഡുകൾ Phase 05.2-ൽ).
- ഹോമിലെ `Low Stock Alerts → View all` (`/inventory?filter=stock-alerts`) പൂർണ്ണമായും സംരക്ഷിച്ച് 8 അലേർട്ട് ഇനങ്ങളും ബാനറും കാട്ടി; ശൂന്യമായ കാറ്റലോഗ് / ശൂന്യമായ കാറ്റഗറി (`Others`) / തിരച്ചിൽ അവസ്ഥകൾ, `tests/inventory.test.ts` (4 പുതിയ ടെസ്റ്റുകൾ; ആകെ `31/31`), `tests/inventory.spec.ts`, `320–1440px` 7-വ്യൂപോയിന്റ് Chrome ഓഡിറ്റ്.

## Phase 04.6 · ഹോം സ്ക്രീൻ അന്തിമ പരിഷ്കരണം (Home Screen Final Refinement)

- ഡാറ്റയെ ആശ്രയിച്ചുള്ള 3 വിഭാഗങ്ങൾക്കും (`Today's Summary`, `Low Stock Alerts`, `Recent Transactions`) ലേഔട്ടിന് യോജിച്ച ലോഡിങ് സ്കെലിറ്റണുകൾ (`HomeSkeletons.tsx`, കൃത്രിമ കാലതാമസമില്ലാതെ) ചേർത്തു; `prefers-reduced-motion` പിന്തുണയോടെ.
- പുനരുപയോഗിക്കാവുന്ന സെക്ഷൻ-തല പിശക് കൈകാര്യം ചെയ്യൽ (`SectionErrorState.tsx`, `SectionErrorBoundary.tsx`): `Retry` ബട്ടണും (≥44px), ഡാറ്റ ലഭ്യമല്ലാത്തപ്പോൾ `₹0` തെറ്റായി കാണിക്കാതെ സുരക്ഷിതമായ പിശക് അവസ്ഥയും, മുമ്പുള്ള ഡാറ്റ ഉണ്ടെങ്കിൽ അത് നിലനിർത്തി മുന്നറിയിപ്പ് ബാനറും.
- `ProductThumbnail`-ൽ `loading="lazy"`, `decoding="async"`, `width`/`height` ചേർത്തു; `QuickActions` & `LowStockAlerts` എന്നിവ `React.memo`-വിലാക്കി; `HomePage`-ൽ `useCallback` വഴി പ്രൈവസി ടോഗിളിൽ അനാവശ്യ റീ-റെൻഡർ ഒഴിവാക്കി; `TransactionRow` & `StockAlertRow` വരി പാഡിങ് (`py-2.5`) ഏകീകരിച്ചു.
- **QA-യിൽ കണ്ടെത്തി പരിഹരിച്ച പ്രശ്നങ്ങൾ:** (1) `SectionErrorBoundary`-യുടെ ആരോഗ്യകരമായ ശാഖയിൽ `md:col-span-2` നഷ്ടപ്പെട്ട് `768–1440px`-ൽ `Today's Summary` പകുതി വീതിയായ പ്രശ്നം പരിഹരിച്ചു (`720/712/1054/1088px` പൂർണ്ണ വീതി); (2) `QuickActions`-ലെ ദ്രുത-ടാപ്പ് ലോക്ക് ക്ലീനപ്പും ദൈർഘ്യവും (`450ms` → `300ms`) മെച്ചപ്പെടുത്തി.
- 9 വ്യൂപോയിന്റുകളിലും (`320×568`–`1440×900`) `0px` ഓവർഫ്ലോ, ഓവർലാപ്പ് ഇല്ല, എല്ലാ ടച്ച് ടാർഗെറ്റുകളും ≥44px; `360×800`-ൽ ഹെഡർ, ആശംസ, 4 ക്വിക്ക് ആക്ഷനുകൾ, പൂർണ്ണ `Today's Summary` എന്നിവ സ്ക്രോൾ ഇല്ലാതെ ദൃശ്യമാണ് (`+117px` മാർജിൻ). `npm test` (`27/27`), `npm run build` വിജയിച്ചു.

## Phase 04.5 · സമീപകാല ഇടപാടുകൾ (Recent Transactions)

- `src/home/`-ൽ ബിസിനസ് നിയമങ്ങൾ `recentTransactions.ts` (5 തരം ഇടപാടുകൾ: Sale, Purchase, Payment Received, Payment Made, Sales Return; Paid/Partial/Unpaid ബാഡ്ജുകൾ; ഡ്രാഫ്റ്റ്/റദ്ദാക്കിയവ/ചെക്കൗട്ട് ഡ്യൂപ്ലിക്കേറ്റുകൾ ഒഴിവാക്കൽ), `TransactionDateFormatter.ts` (`Asia/Kolkata` Today/Yesterday/Older + വർഷം), വേറിട്ട മാതൃകാ ഡാറ്റ `recentTransactionsSampleData.ts` (6 പൂർത്തിയായ ഇടപാടുകൾ; ഹോമിൽ ഏറ്റവും പുതിയ 5).
- പുനരുപയോഗിക്കാവുന്ന `RecentTransactions`, `TransactionRow`, `TransactionTypeIcon` (`40×40px`), `PaymentStatusBadge`, റീഡ്-ഒൺലി `TransactionDetailsSheet` (`BottomSheet` + ഹിസ്റ്ററി-ബാക്ക്ഡ് Android/ബ്രൗസർ Back + `Escape`), പങ്കിട്ട പ്രൈവസി ഹുക്ക് `useFinancialPrivacy.ts` (`Today's Summary` ടോഗിളിൽ നിന്ന് `₹••••` സിങ്ക്; `aria-label`-ൽ തുക വെളിപ്പെടുത്തില്ല).
- ഇടുങ്ങിയ സ്ക്രീനുകളിൽ സമയം മുറിയാതെ കാണാൻ `TransactionRow`-ൽ ഫ്ലെക്സ്-റാപ്പ് മെറ്റാഡാറ്റ (`320–1440px`).
- `View all →` ടാപ്പ് ചെയ്യുമ്പോൾ `/sales`-നെ ബാധിക്കാതെ പുതിയ `/transactions` (`TransactionHistoryPlaceholderPage`) തുറക്കും; മടങ്ങുമ്പോൾ ഹോം സ്ക്രോൾ സ്ഥാനം കൃത്യമായി പുനഃസ്ഥാപിക്കും (`scrollDelta: 0`).
- `tests/recent-transactions.test.ts` (5 പുതിയ ടെസ്റ്റുകൾ; ആകെ `27/27` വിജയിച്ചു), `tests/recent-transactions.spec.ts`, `320–1440px` Chrome ഓഡിറ്റ്.

## Phase 04.4 · ലോ സ്റ്റോക്ക് അലേർട്ടുകൾ (Low Stock Alerts)

- `src/home/`-ൽ കേന്ദ്രീകൃത സ്റ്റോക്ക് നിയമങ്ങൾ `stockAlerts.ts` (`evaluateProductStock`, `getStockAlertSummary`), `/parts.png` സ്പ്രൈറ്റ് ഷീറ്റ് പുനരുപയോഗിക്കുന്ന വേറിട്ട മാതൃകാ ഡാറ്റ `lowStockSampleData.ts` (വാങ്ങൽ വിലകളില്ലാതെ 8 അലേർട്ടുകൾ), പുനരുപയോഗിക്കാവുന്ന `LowStockAlerts`, `StockAlertRow`, `StockStatusBadge`, `ProductThumbnail` എന്നിവ ചേർത്തു.
- കൗണ്ടഡ് (ഓരോ ഉൽപ്പന്നത്തിനും സ്വന്തം ത്രെഷോൾഡ്, `1 pc left` ഏകവചനം) & മാനുവൽ (`High`/`Medium`/`Low`/`Very Low`/`Out of Stock`, അളവ് ഊഹിക്കില്ല) മോഡുകൾ; ആർക്കൈവ് ചെയ്തതും ഓപ്പണിങ് സ്റ്റോക്ക് ഇല്ലാത്തതുമായ ഉൽപ്പന്നങ്ങൾ ഒഴിവാക്കി. മുൻഗണന: `Out of Stock` → `Very Low` → `Low`/എണ്ണം.
- ഹോമിൽ പരമാവധി 4 വരികളും ഹെഡറിൽ ആകെ എണ്ണം `(8)` ഉം; അലേർട്ടുകൾ ഇല്ലെങ്കിൽ കാർഡില്ലാതെ `"All tracked products are sufficiently stocked."` / `"No stock levels configured yet."`.
- ഉൽപ്പന്നം ടാപ്പ് ചെയ്യുമ്പോൾ `/inventory/:sku` (`ProductDetailPlaceholderPage`), `View all →` ടാപ്പ് ചെയ്യുമ്പോൾ `/inventory?filter=stock-alerts` (8 ഫിൽറ്റർ ചെയ്ത ഇനങ്ങളും); മടങ്ങുമ്പോൾ ഹോം സ്ക്രോൾ സ്ഥാനം കൃത്യമായി പുനഃസ്ഥാപിക്കുന്നു (`scrollDelta: 0`).
- `tests/stock-alerts.test.ts` (5 പുതിയ ടെസ്റ്റുകൾ; ആകെ `22/22` വിജയിച്ചു), `tests/low-stock-alerts.spec.ts`, `320–1440px` Chrome ഓഡിറ്റ്.

## Phase 04.3 · ഇന്നത്തെ വിൽപ്പന സംഗ്രഹം (Today's Sales Summary)

- `src/home/`-ൽ ബിസിനസ് കണക്കുകൂട്ടൽ UI-ൽ നിന്ന് വേർതിരിച്ച് `CurrencyFormatter.ts` (`formatINRPaise`, `MASKED_AMOUNT = "₹••••"`), `salesSummary.ts` (`calculateTodaySalesSummary`, `getKolkataDateKey`, `saleType: "retail" | "wholesale"`), വേറിട്ട മാതൃകാ ഡാറ്റ `todaySummarySampleData.ts` (12 റീട്ടെയിൽ/ഹോൾസെയിൽ ബില്ലുകൾ: `₹18,750` = `₹8,500` Cash + `₹7,250` UPI + `₹3,000` Credit; പഴയ Dexie ഡാറ്റാബേസിൽ മാറ്റമൊന്നുമില്ല), പുനരുപയോഗിക്കാവുന്ന `TodaySalesSummary`, `SalesSummaryCard`, `PaymentBreakdown`, `PaymentBreakdownItem`, `AmountDisplay` എന്നിവ ചേർത്തു.
- എല്ലാ കണക്കുകൂട്ടലുകളും പൂർണ്ണസംഖ്യാ പൈസയിലും `Asia/Kolkata` ടൈംസോണിലും; ഡ്രാഫ്റ്റ്, റദ്ദാക്കിയ ബിൽ, പർച്ചേസ്/സപ്ലയർ പേയ്മെന്റ്, മുൻ കടപ്പിരിവുകൾ, ഇന്നലത്തെ വിൽപ്പന, ഡ്യൂപ്ലിക്കേറ്റ് ബിൽ/പേയ്മെന്റ് എന്നിവ ഒഴിവാക്കി.
- ഹെഡറിൽ `Eye`/`EyeOff` പ്രൈവസി ടോഗിൾ (`44×44px` ടാർഗെറ്റ്, `localStorage` മുൻഗണന): മറയ്ക്കുമ്പോൾ എല്ലാ തുകകളും `₹••••` ആയി മാറും, ബിൽ എണ്ണം (`12 Bills`) ദൃശ്യമായി തുടരും; Owner-മാത്ര ആക്സസിനായി തയ്യാറാക്കി.
- `tests/sales-summary.test.ts` (`17/17` യൂണിറ്റ് ടെസ്റ്റുകൾ വിജയിച്ചു), `tests/today-summary.spec.ts`, `320–1440px` Chrome ഓഡിറ്റ്.

## Phase 04.2 · ഹോം സ്ക്രീൻ ക്വിക്ക് ആക്ഷൻസ്

- `src/home/`-ൽ കേന്ദ്രീകൃത കോൺഫിഗറേഷൻ (`quickActionsConfig.ts`), പുനരുപയോഗിക്കാവുന്ന `QuickActions`, `QuickActionCard` എന്നിവ ചേർത്ത് ഹോം സ്ക്രീനിലെ `Quick Actions` വിഭാഗം മാത്രം നടപ്പാക്കി (മറ്റ് 3 വിഭാഗങ്ങളും ആശംസയും മാറ്റമില്ലാതെ സംരക്ഷിച്ചു).
- കൃത്യമായ ക്രമത്തിൽ 4 ബട്ടണുകൾ: `New Bill` (പ്രമുഖ ടീൽ `#087b67`, `/billing`, ഡ്രാഫ്റ്റ് സംരക്ഷണം), `Add Product` (നീല, `/inventory/new`), `New Purchase` (ഓറഞ്ച്, `/purchases/new`), `Payment` (മൃദുവായ പർപ്പിൾ, `/payments`). ഭാവിയിലെ റോൾ-അധിഷ്ഠിത ദൃശ്യപരതയ്ക്കും കസ്റ്റമൈസേഷനും ഘടന തയ്യാറാക്കി.
- വേഗത്തിലുള്ള ഇരട്ട-ടാപ്പ് മൂലമുണ്ടാകുന്ന ഡ്യൂപ്ലിക്കേറ്റ് നാവിഗേഷൻ തടയുന്ന ഗാർഡ്, `/inventory/new` (`/inventory` ഫാൾബാക്ക്) & `/purchases/new` (`/purchases` ഫാൾബാക്ക്) പ്ലേസ്ഹോൾഡർ റൂട്ടുകൾ, `FeaturePlaceholder`-ൽ ഐച്ഛിക `description` പ്രോപ്പ്.
- മൊബൈലിൽ (`<768px`) `2×2` ഗ്രിഡും ടാബ്‌ലെറ്റ്/ഡെസ്‌ക്ടോപ്പിൽ (`≥768px`) ഒരൊറ്റ 4-കോളം വരിയും (`tests/quick-actions.spec.ts`, `320–1440px` ഓഡിറ്റ്).

## Phase 04.1 · ഹോം സ്ക്രീൻ ലേഔട്ട്

- `/` റൂട്ടിലെ താൽക്കാലിക `Home` പ്ലേസ്ഹോൾഡറിന് പകരം `src/home/`-ൽ `HomePage`, `WelcomeSection`, `HomeSection`, `SectionHeader`, `greeting.ts` എന്നിവ ചേർത്തു.
- `Asia/Kolkata` ടൈംസോണിൽ സമയാധിഷ്ഠിത ആശംസയും (`Good Morning/Afternoon/Evening, Owner` — 05:00–11:59 / 12:00–16:59 / 17:00–04:59) ഇംഗ്ലീഷ് തീയതിയും (മിനിറ്റിൽ പുതുക്കുന്നത്); പേജിനുള്ളിൽ ഇരട്ട `Home` തലക്കെട്ടില്ല.
- കൃത്യമായ ക്രമത്തിൽ 4 ലഘുവായ പ്ലേസ്ഹോൾഡർ വിഭാഗങ്ങൾ: `Quick Actions`, `Today's Summary`, `Low Stock Alerts`, `Recent Transactions` (`SectionHeader`-ൽ ഭാവിയിലെ `View all` പോലുള്ള ആക്ഷൻ സ്ലോട്ട് തയ്യാറാക്കി). മൊബൈലിൽ 1 കോളവും ടാബ്‌ലെറ്റ്/ഡെസ്‌ക്ടോപ്പിൽ 2 കോളവും (`tests/home.test.ts`, `tests/home.spec.ts`, `320–1440px` ഓഡിറ്റ്).

## Phase 03.6 · React Router റൂട്ടിങ്ങും നാവിഗേഷനും

- `react-router-dom` v7.18.8 ചേർത്ത് `src/app/`-ൽ കേന്ദ്രീകൃത റൂട്ട് കോൺഫിഗറേഷൻ (`routes.ts`, `menuConfig.ts`-ലെ `path` പുനരുപയോഗിച്ച് 20 റൂട്ടുകൾ + ബ്രാൻഡഡ് 404 പേജ്).
- `AppShell` നെസ്റ്റഡ് ലേഔട്ട് റൂട്ടിൽ ഡൈനാമിക് ടാബ് ടൈറ്റിലുകൾ (`Page | APARTS Marketing`), ഹിസ്റ്ററി-ബാക്ക്ഡ് ഓവർലേകൾ (Android/ബ്രൗസർ Back ആദ്യം ഓവർലേ അടയ്ക്കും), `useScrollRestoration` സ്ക്രോൾ പുനഃസ്ഥാപനം (`/more`, `/inventory`), നേരിട്ടുള്ള സെക്കൻഡറി റൂട്ടുകളിൽ `/more` ഫാൾബാക്ക്.
- Cloudflare Pages-നായി `public/_redirects` (`/* /index.html 200`), പഴയ Dexie പ്രോട്ടോടൈപ്പ് `/prototype.html`-ൽ സംരക്ഷിച്ചു, `/dev/*` പ്രിവ്യൂ റൂട്ടുകൾ `import.meta.env.DEV`-ൽ മാത്രം (`tests/routing.spec.ts`).

## Phase 03.5 · കൊളാപ്സിബിൾ ഡെസ്‌ക്ടോപ്പ് സൈഡ്ബാർ

- `src/layout/DesktopSidebar.tsx` (`248px` വികസിപ്പിച്ചത് / `72px` ചുരുക്കിയത്), `src/layout/DesktopSidebarNav.tsx`: `Home`, `Inventory`, `Billing` (ടീൽ പ്രാധാന്യം), `Sales` എന്നിവയും `menuConfig.ts`-ൽ നിന്നുള്ള 6 ചുരുക്കാവുന്ന ഗ്രൂപ്പുകളും (15 ഇനങ്ങൾ).
- ചുരുക്കുമ്പോൾ `BrandIcon`, അവതാർ മാത്രം, `overflow-y-auto`-ൽ ക്ലിപ്പ് ആകാത്ത ഫിക്സഡ് ടൂൾടിപ്പുകൾ (`hover`/`focus`), `localStorage` മുൻഗണന, `prefers-reduced-motion` പിന്തുണ.
- ഡെസ്‌ക്ടോപ്പ് ഹെഡറിൽ ലോഗോയും പ്രൊഫൈൽ ബട്ടണും ആവർത്തിക്കില്ല (`tests/sidebar.spec.ts`, `1024–1920px` + `1280×600`).

## Phase 03.4 · More മെനു സ്ക്രീൻ

- `src/more/`-ൽ `MorePage`, `MenuSection`, `MenuItem`, `FeaturePlaceholder`, കേന്ദ്രീകൃത റോൾ-അധിഷ്ഠിത `menuConfig.ts` (Owner/Admin ദൃശ്യപരത തയ്യാറാക്കി, സാമ്പത്തിക ഇനങ്ങൾ Owner-ന് മാത്രം).
- 6 വിഭാഗങ്ങളിലായി 15 മെനു ഇനങ്ങൾ (`Business`, `Inventory Management`, `Transactions`, `Management`, `System`, `Support`), 56px ഉയരം, Lucide React ഐക്കണുകൾ, `APARTS Marketing / Version 0.1.0` ഫൂട്ടർ.
- ഏത് ഇനം തുറന്നാലും `Coming soon` പ്ലേസ്ഹോൾഡറും `Back` ബട്ടണും; മടങ്ങുമ്പോൾ മുൻ സ്ക്രോൾ സ്ഥാനം നിലനിർത്തും (`tests/more.spec.ts`).

## Phase 03.3 · ആപ്പ് ഹെഡറും ദ്രുത പ്രവർത്തനങ്ങളും

- `AppHeader` / `DesktopSidebar`-ൽ ലോഗോ ടാപ്പ് ചെയ്താൽ `Home` ടാബിലേക്ക് മടങ്ങുന്ന സംവിധാനം; ഡെസ്‌ക്ടോപ്പിൽ (`≥1024px`) ലോഗോ ആവർത്തിക്കില്ല.
- `src/layout/HeaderActions.tsx`, `src/layout/Overlay.tsx`: ഗ്ലോബൽ സെർച്ച് ഓവർലേ, 4 മാതൃകാ സിങ്ക് നിലകളുള്ള (`CloudCheck`, `CloudUpload`, `CloudOff`, `CloudAlert`) ബോട്ടം ഷീറ്റ്, ഉടമയുടെ പ്രൊഫൈൽ ബോട്ടം ഷീറ്റ് (`Shop Owner` / `Owner` / `APARTS Marketing`).
- `Escape` കീ, പുറത്തുള്ള ടാപ്പ്, ക്ലോസ് ബട്ടൺ എന്നിവയിലൂടെ അടയ്ക്കൽ; ഓവർലേ തുറക്കുമ്പോൾ ബാക്ക്ഗ്രൗണ്ട് സ്ക്രോൾ തടയൽ; ഒരേസമയം ഒരു ഓവർലേ മാത്രം.
- `tests/layout.spec.ts` `320–1440px` ഹെഡർ പരിശോധനകളും ഓവർലേ പരിശോധനകളും ചേർത്തു. യഥാർഥ സെർച്ച്, സിങ്ക്, ലോഗിൻ എന്നിവ ചേർത്തിട്ടില്ല.

## Phase 03.2 · മൊബൈൽ താഴത്തെ നാവിഗേഷൻ

- `src/layout/MobileBottomNav.tsx` ചേർത്തു: `Home`, `Inventory`, മധ്യഭാഗത്ത് പ്രമുഖമായ `Billing` (ടീൽ നിറമുള്ള റൗണ്ടഡ്-സ്ക്വയർ), `Sales`, `More` എന്നീ 5 ടാബുകൾ (Lucide React ഐക്കണുകൾ, 68px ഉയരം, ≥44px ടച്ച് ടാർഗെറ്റ്, `aria-current="page"`).
- തിരഞ്ഞെടുത്ത ടാബിന്റെ സജീവ നിലയും `Billing`-ന്റെ തിരഞ്ഞെടുത്ത/തിരഞ്ഞെടുക്കാത്ത നിലയും വ്യക്തമായി വേർതിരിച്ചു.
- `/layout.html`-ൽ താൽക്കാലിക ലോക്കൽ ടാബ് സ്റ്റേറ്റും സ്ക്രോളിങ് പരിശോധനയും (`tests/layout.spec.ts`) ചേർത്തു. റൂട്ടിങ്ങും More മെനുവും പിന്നീട് ചേർക്കും.

## Phase 03.1 · മൊബൈൽ ആപ്പ് ലേഔട്ട് ഘടന

- `src/layout/`-ൽ `AppLayout`, `AppHeader`, `MainContent`, `BottomNavigation`, `DesktopSidebar`, `PageContainer` എന്നീ പുനരുപയോഗിക്കാവുന്ന ഘടകങ്ങൾ.
- `<768px` (മൊബൈൽ, 16px പാഡിങ്), `768–1023px` (ടാബ്‌ലെറ്റ്, 24px പാഡിങ്), `≥1024px` (ഡെസ്‌ക്ടോപ്പ്, ഇടതു സൈഡ്ബാർ) ബ്രേക്ക്‌പോയിന്റുകൾ, `100dvh`, സേഫ്-ഏരിയ പാഡിങ്, `interactive-widget=resizes-content`.
- സ്ക്രോളിങ് പരിശോധിക്കാൻ `/layout.html` താൽക്കാലിക പ്രിവ്യൂവും `tests/layout.spec.ts` പരിശോധനയും ചേർത്തു.

## Phase 02.3 · അന്തിമ ബ്രാൻഡിങ് അസറ്റുകളും ഫാവിക്കോണും

- `src/brand/BrandLogo.tsx`, `src/brand/BrandIcon.tsx` എന്നീ പുനരുപയോഗിക്കാവുന്ന React ഘടകങ്ങൾ (വലുപ്പം, ലൈറ്റ്/ഡാർക്ക്/വൈറ്റ്/മോണോക്രോം, റെസ്പോൺസീവ് സ്കെയിലിങ്, ആക്‌സസിബിൾ ലേബലുകൾ).
- `public/branding/`-ൽ SVG ലോഗോകൾ (color, white, mono), standalone SVG ഐക്കൺ, സുതാര്യ PNG ലോഗോ (`996×348`), ആപ്പ് ഐക്കണുകൾ (`192×192`, `512×512`), ഫാവിക്കോൺ (`favicon.svg`, `favicon-32.png`).
- `index.html`, `design-system.html`, `logo-final.html`, `branding.html` എന്നിവയിൽ പുതിയ ഫാവിക്കോണും `APARTS Marketing` ടൈറ്റിലും ചേർത്തു. PWA മാനിഫെസ്റ്റോ സർവീസ് വർക്കറോ ചേർത്തിട്ടില്ല.

## Phase 02.1–02.2 · ലോഗോ രൂപകൽപ്പനയും പരിഷ്കരണവും

- മൂന്ന് ഒറിജിനൽ SVG ലോഗോ മാതൃകകൾ (`/logo-concepts.html`) തയ്യാറാക്കി, തിരഞ്ഞെടുത്ത **Option 03 — Typography-Based Logo** (`/logo-final.html`) ചെറിയ വലുപ്പത്തിലും വ്യക്തതയ്ക്കായി പരിഷ്കരിച്ചു.

## Phase 01 · ഡിസൈൻ സിസ്റ്റം

- Tailwind CSS v4 + CSS വേരിയബിൾ ടോക്കണുകൾ (`src/design-system/tokens.css`), അടിസ്ഥാന ഘടകങ്ങൾ (`Button`, `TextInput`, `SearchInput`, `Dropdown`, `StatusBadge`, `Card`), `/design-system.html` പ്രിവ്യൂ, `tests/design-system.spec.ts`.

## പ്രോട്ടോടൈപ്പ് 0.1 · പ്രാദേശിക പതിപ്പ്

- ഇംഗ്ലീഷ് മൊബൈൽ ഇന്റർഫേസ്, 16 മാതൃകാ ചിത്രങ്ങൾ, തിരച്ചിൽ, ഫിൽറ്ററുകൾ, സ്റ്റോക്ക് മാറ്റങ്ങൾ.
- ഫോട്ടോ നിർബന്ധമാക്കിയ ഉൽപ്പന്ന ഫോം, സമാന പേരുകളുടെ മുന്നറിയിപ്പ്, വിലമാറ്റ രേഖ.
- രണ്ട് വിൽപ്പന നിരക്കുകൾ, ഡിസ്കൗണ്ടുകൾ, ചെലവിൽ താഴെയുള്ള വിൽപ്പനയുടെ സ്ഥിരീകരണം, പണമടവ്, പ്രാദേശിക ബിൽ ചരിത്രം.
- IndexedDB ഡ്രാഫ്റ്റ്, ഡെമോ റീസെറ്റ്, ബിസിനസ് നിയമങ്ങൾക്കും ബ്രൗസറിനുമുള്ള പരിശോധനകൾ.

## ആസൂത്രണം v3.0

ബിസിനസ് ആവശ്യകതകൾ, നിർദേശിച്ച ഡാറ്റാബേസ്, ഓഫ്‌ലൈൻ സംവിധാനം, പരിശോധനാ സാഹചര്യങ്ങൾ എന്നിവ രേഖപ്പെടുത്തി.
