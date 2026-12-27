# മാറ്റങ്ങൾ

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
