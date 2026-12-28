# പരിശോധന

## Phase 13 — സെയിൽസ് മാനേജ്മെന്റ്

`tests/sales.rules.test.ts` ഉൾപ്പെടെ `npm test` (`268/268`), `tests/sales.spec.ts` (`3/3`: `/sales` summary, `FilterSheet`, `320px`–`1440px` `0px` ഓവർഫ്ലോ, `/sales-preview.html` role switcher), `tests/routing.spec.ts` (`3/3`) എന്നിവ വിജയിച്ചു. (ഈ VM-ൽ Node `v22.23.5` ഉം സിസ്റ്റം `/usr/bin/google-chrome` ഉം ആണ് ഉപയോഗിച്ചത്; മറ്റ് പഴയ Playwright സ്യൂട്ടുകളും ഭൗതിക Android ഫോണും ഇവിടെ പരിശോധിച്ചിട്ടില്ല.)

## Phase 12 — ബില്ലിംഗും POS-ഉം

`tests/billing.spec.ts` (`3/3`) വഴി `/billing` പൂർണ്ണ POS ഫ്ലോ (`AP-1001` Quick Add, `MobileBottomNav`-ന് മുകളിലുള്ള കാർട്ട്/റിവ്യൂ ബാറുകൾ, Exact Cash, Review Bill, `INV-DEMO-0001`, A4/80mm/58mm ഇൻവോയ്സ് പ്രിവ്യൂ, New Bill), `320px`–`1440px` `0px` ഓവർഫ്ലോ, `/billing-preview.html` `Owner`/`Staff` ഡിസ്കൗണ്ട്/ക്രെഡിറ്റ് നിയന്ത്രണങ്ങൾ എന്നിവ പരിശോധിച്ചു. ബന്ധപ്പെട്ട `sorting-global-search.spec.ts` (`2/2`), `quick-actions.spec.ts` (`3/3`), `routing.spec.ts` (`3/3`), `layout.spec.ts` (`1/1`), `sidebar.spec.ts` (`1/1`) സ്യൂട്ടുകളും വിജയിച്ചു. (ഈ VM-ൽ Node `v22.23.5` ഉം സിസ്റ്റം `/usr/bin/google-chrome` ഉം ആണ് ഉപയോഗിച്ചത്; യഥാർഥ തെർമൽ/A4 പ്രിന്ററും ഭൗതിക Android ഫോണും ഇവിടെ പരിശോധിച്ചിട്ടില്ല.)

## Phase 10 — സ്റ്റോക്ക് മാനേജ്മെന്റ്

`tests/stock-management.rules.test.ts` (`5/5`) വഴി ബിസിനസ് നിയമങ്ങളും, `tests/stock-management.spec.ts` (`4/4`) വഴി `/stock-adjustments`, `/damaged-stock`, `/stock-movements`, `/stock-reconciliation`, `Adjust`/`Damaged`/`History`/`Verify` ടാബുകൾ, `FilterSheet`, `MobileBottomNav`-ന് മുകളിലുള്ള സ്റ്റിക്കി CTA, Inventory/Phase 09 SKU പ്രീ-സെലക്ട്, `320px`–`1440px` `0px` ഓവർഫ്ലോ, `stock-management-preview.html` റീഡ്-ഓൺലി വ്യൂവർ മോഡ് എന്നിവയും പരിശോധിച്ചു. ബന്ധപ്പെട്ട `product-quick-actions.spec.ts` (`2/2`), `routing.spec.ts` (`3/3`), `product-details-main.spec.ts` (`1/1`), `more.spec.ts` (`1/1`) സ്യൂട്ടുകളും വിജയിച്ചു. (ഈ VM-ൽ Node `v22.23.5` ഉം സിസ്റ്റം `/usr/bin/google-chrome` ഉം ആണ് ഉപയോഗിച്ചത്; മറ്റു പഴയ Playwright സ്യൂട്ടുകളും ഭൗതിക Android ഫോണും ഇവിടെ പ്രവർത്തിപ്പിച്ചിട്ടില്ല.)

## ഉപഭോക്തൃ അക്കൗണ്ടുകൾ

`npm run test:ui` പ്രധാന ആപ്പിന്റെ ബിൽഡ് 5190 പോർട്ടിലും പ്രത്യേക കസ്റ്റമർ പ്രിവ്യൂ 5194 പോർട്ടിലും തുറക്കും. `tests/customer-routes.spec.ts` വഴി More മെനു, തിരികെ വരുമ്പോൾ തിരച്ചിലിന്റെ നില, ചെറിയ സ്ക്രീനുകളിലെ ബട്ടണുകൾ, തുകകൾ മറയ്ക്കൽ, രസീത് നൽകിയ ശേഷമുള്ള ബാലൻസ് എന്നിവ പരിശോധിക്കുന്നു. ജീവനക്കാരന്റെ റോൾ പരിശോധിക്കാൻ പ്രത്യേക പ്രിവ്യൂവാണ് ഉപയോഗിക്കുന്നത്.

Node 24 ഉപയോഗിച്ച് പ്രോജക്ടിന്റെ പ്രധാന ഫോൾഡറിൽ `npm ci` പൂർത്തിയാക്കുക.

| കമാൻഡ് | പരിശോധിക്കുന്നത് |
| --- | --- |
| npm test | പേര്, ഡിസ്കൗണ്ട് വിഹിതം, പൈസയിലെ വ്യത്യാസം, വില മുന്നറിയിപ്പ്, ഇരട്ട സേവ്, മാനുവൽ സ്റ്റോക്ക്, ക്രെഡിറ്റ്, വിലചരിത്രം |
| npm run build | കർശനമായ TypeScript പരിശോധനയും Vite ബിൽഡും |
| npm run test:ui | പുതിയ ബിൽഡ്, പോർട്ട് 5190-ലെ പ്രാദേശിക ടെസ്റ്റ് സെർവർ, Playwright Chromium |

സിസ്റ്റത്തിൽ `/usr/bin/chromium` ഇല്ലെങ്കിൽ `npx playwright install chromium` പ്രവർത്തിപ്പിക്കുക. ഓരോ ബ്രൗസർ ടെസ്റ്റിനും പ്രത്യേക സംഭരണമാണ്. യഥാർഥ ഡാറ്റ ചേർക്കരുത്.

ആദ്യ പതിപ്പിൽ ഏഴ് യൂണിറ്റ് ടെസ്റ്റുകളും അഞ്ച് ബ്രൗസർ ടെസ്റ്റുകളും വിജയിച്ചു. 320, 390, 600, 800, 1024, 1280 പിക്സൽ വീതികളിൽ ഇൻവെന്ററിയുടെ വീതി പരിശോധിച്ചു. 360 പിക്സലിൽ ഉൽപ്പന്നം, ഫോട്ടോ, ഡ്രാഫ്റ്റ്, ബിൽ, ഭാഗിക പണമടവ്, റീസെറ്റ് എന്നിവ പരീക്ഷിച്ചു.

ഭൗതിക ഫോണിലെ Chrome, ക്യാമറ, കീബോർഡ്, സംഭരണപരിധി എന്നിവ നേരിട്ട് പരിശോധിക്കണം. കടയുടമയോടൊപ്പം [ഉപയോഗക്രമം](USER_GUIDE.md) പരീക്ഷിച്ച് പ്രതികരണം രേഖപ്പെടുത്തുക. Requirements.md-ലെ സർവർ, സിങ്ക്, റിട്ടേൺ, ബാക്കപ്പ് പരിശോധനകൾ നടത്തിയിട്ടില്ല.

## Phase 05.1–05.10 പരിശോധനാ ഫലം

- **യൂണിറ്റ് ടെസ്റ്റുകൾ (`npm test`):** `61/61` വിജയിച്ചു (വില ദൃശ്യത, സ്റ്റോക്ക് അതിർത്തികളും നെഗറ്റീവ് സ്റ്റോക്ക് വേർതിരിവും, ക്വിക്ക് ആക്ഷൻ റോളുകളും സുരക്ഷാ നിയമങ്ങളും, `viewMode` പെർസിസ്റ്റൻസും ആങ്കർ ലുക്ക്അപ്പും, LRU ഒബ്ജക്റ്റ്-URL കാഷും `100–5,000` ഫിൽട്ടറിങ്ങും).
- **ബ്രൗസർ ടെസ്റ്റുകൾ (Playwright, സിസ്റ്റം Chrome):** `26/26` വിജയിച്ചു (`home`, `routing`, `inventory`, `product-list-card`, `product-grid`, `image-viewer`, `price-visibility`, `stock-display`, `product-quick-actions`, `view-switching`, `inventory-journey`). **10 വ്യൂപോയിന്റുകളിലും** (`320×568`–`1440×900` + `844×390` ലാൻഡ്‌സ്‌കേപ്പ്) `0px` ഓവർഫ്ലോ സ്ഥിരീകരിച്ചു.
- **നടത്താത്ത / ഭൗതിക ഫോണിൽ വേണ്ടവ:** പഴയ `tests/low-stock-alerts.spec.ts` (Phase 05.1-ന് മുമ്പുള്ള ടെസ്റ്റ്) വീണ്ടും പ്രവർത്തിപ്പിച്ചിട്ടില്ല; ഈ VM-ൽ Playwright-ന്റെ ബണ്ടിൽ ചെയ്ത `chromium-1260` ഇല്ലാത്തതിനാൽ സിസ്റ്റം `/usr/bin/google-chrome` ആണ് ഉപയോഗിച്ചത്. രണ്ട്-വിരൽ പിഞ്ച്-സൂം, താഴേക്ക് സ്വൈപ്പ്-ഡിസ്മിസ്, Android സിസ്റ്റം Back, 2GB–4GB RAM ഫോണിലെ `5,000`-ഇനം ഫ്ലിക്-സ്ക്രോളിങ്, ഓൺ-സ്ക്രീൻ കീബോർഡ് എന്നിവ യഥാർഥ Android ഫോണിൽ നേരിട്ട് പരിശോധിക്കണം.

## Phase 06.1–06.5 അന്തിമ പരിശോധനാ ഫലം

- **യൂണിറ്റ് ടെസ്റ്റുകൾ (`npm test`):** **`89/89`** വിജയിച്ചു (`19` സ്യൂട്ടുകൾ, `0` പരാജയം — `product-search`, `intelligent-search`, `product-filters`, `sorting-global-search`, `phase06-qa` ഉൾപ്പെടെ).
- **ടൈപ്പ്‌ചെക്കും ബിൽഡും (`npm run build`):** വിജയിച്ചു (`tsc --noEmit && vite build`, `1.24s`).
- **ബ്രൗസർ ടെസ്റ്റുകൾ (Playwright, സിസ്റ്റം `/usr/bin/google-chrome`):** **`31/31`** വിജയിച്ചു (`13` സ്യൂട്ടുകൾ, `36.9s`: `phase06-qa`, `sorting-global-search`, `product-filters`, `intelligent-search`, `product-search`, `inventory`, `inventory-journey`, `view-switching`, `price-visibility`, `stock-display`, `product-quick-actions`, `image-viewer`, `routing`).
- **വ്യൂപോർട്ട് & ഓഫ്‌ലൈൻ പരിശോധന:** 9 വ്യൂപോയിന്റുകളിലും (`320×568`–`1440×900`) `844×390` ലാൻഡ്‌സ്‌കേപ്പിലും `0px` ഓവർഫ്ലോയും പ്രാദേശിക തിരച്ചിൽ/ഫിൽറ്റർ/സോർട്ട് സമയത്ത് **പൂജ്യം ബാഹ്യ നെറ്റ്‌വർക്ക് അഭ്യർത്ഥനകളും** സ്ഥിരീകരിച്ചു.
- **നടത്താത്തവ:** ഭൗതിക Android ഫോൺ (സോഫ്റ്റ് കീബോർഡ്/ഹാർഡ്‌വെയർ Back/ടച്ച് ഫ്ലിക്-സ്ക്രോളിങ്), തത്സമയ ബില്ലിങ് ഡ്രാഫ്റ്റ് ഫീൽഡ് പരിശോധന (`/billing` നിലവിൽ പ്ലേസ്ഹോൾഡറാണ്), ഓഫ്‌ലൈൻ ആപ്പ് സ്റ്റാർട്ടപ്പ് (സർവീസ് വർക്കർ ഇല്ല), പഴയ `tests/low-stock-alerts.spec.ts`.

## Phase 07.1 പരിശോധനാ ഫലം

- **എൻവയോൺമെന്റ്:** `node v22.23.5` (AGENTS.md-ൽ Node 24 നിർദേശിച്ചിട്ടുണ്ടെങ്കിലും ഈ VM-ൽ Node 22.23.5 ആണ് ഉള്ളത്), സിസ്റ്റം `/usr/bin/google-chrome`.
- **യൂണിറ്റ് ടെസ്റ്റുകൾ (`npm test`):** **`100/100`** വിജയിച്ചു (`23` സ്യൂട്ടുകൾ, `0` പരാജയം — `tests/add-product.test.ts` ഉൾപ്പെടെ).
- **ടൈപ്പ്‌ചെക്കും ബിൽഡും (`npm run build`):** വിജയിച്ചു (`tsc --noEmit && vite build`).
- **ബ്രൗസർ ടെസ്റ്റുകൾ (Playwright, 6 സ്യൂട്ടുകൾ):** **`16/16`** വിജയിച്ചു (`20.5s`: `add-product`, `inventory`, `quick-actions`, `product-search`, `routing`, `sorting-global-search`). `320px`, `360px`, `390px`, `430px`, `768px`, `1440px` എന്നീ 6 വ്യൂപോയിന്റുകളിലും `0px` ഹൊറിസോണ്ടൽ ഓവർഫ്ലോയും ≥44px ടച്ച് ടാർഗറ്റുകളും സ്ഥിരീകരിച്ചു.
- **നടത്താത്തവ:** മറ്റു പഴയ Playwright സ്യൂട്ടുകൾ (`design-system`, `home`, `image-viewer`, `intelligent-search`, `inventory-journey`, `layout`, `low-stock-alerts`, `more`, `owner`, `phase06-qa`, `price-visibility`, `product-filters`, `product-grid`, `product-list-card`, `product-quick-actions`, `recent-transactions`, `sidebar`, `stock-display`, `today-summary`, `view-switching`), ഭൗതിക Android ഫോണിലെ ഓൺ-സ്ക്രീൻ കീബോർഡ് / റൊട്ടേഷൻ / സിസ്റ്റം Back ബട്ടൺ പരിശോധന.

## Phase 07.2 പരിശോധനാ ഫലം

- **എൻവയോൺമെന്റ്:** `node v22.23.5`, സിസ്റ്റം `/usr/bin/google-chrome`.
- **യൂണിറ്റ് ടെസ്റ്റുകൾ (`npm test`):** **`109/109`** വിജയിച്ചു (`26` സ്യൂട്ടുകൾ, `0` പരാജയം — `tests/product-photos.test.ts` ഉൾപ്പെടെ).
- **ടൈപ്പ്‌ചെക്കും ബിൽഡും (`npm run build`):** വിജയിച്ചു (`tsc --noEmit && vite build`).
- **ബ്രൗസർ ടെസ്റ്റുകൾ (Playwright, 3 സ്യൂട്ടുകൾ):** **`11/11`** വിജയിച്ചു (`19.5s`: `product-photos`, `add-product`, `image-viewer`). പ്രാദേശിക പ്രോസസ്സിങ്ങിനിടയിൽ പൂജ്യം ബാഹ്യ നെറ്റ്‌വർക്ക് അഭ്യർത്ഥനകളും `320px` വീതിയിൽ `0px` ഓവർഫ്ലോയും സ്ഥിരീകരിച്ചു.
- **നടത്താത്ത / ഭൗതിക Android ഫോണിൽ നിർബന്ധമായും പരിശോധിക്കേണ്ടവ:**
  - യഥാർഥ പിൻ ക്യാമറ തുറക്കൽ (`capture="environment"`), ക്യാമറ പെർമിഷൻ നിഷേധം, ക്യാമറ റദ്ദാക്കൽ.
  - യഥാർഥ `12MP–50MP` ഫോൺ JPEG-ുകളിലെ EXIF ഓറിയന്റേഷൻ (`Orientation 6/8`) & GPS നീക്കം.
  - `ProductImageViewer`-ലെയും `PhotoCropEditor`-ലെയും രണ്ട്-വിരൽ പിഞ്ച്-സൂം, ഡബിൾ-ടാപ്പ്, സ്വൈപ്പ് ജെസ്റ്ററുകൾ.
  - 2GB–4GB RAM ഫോണിൽ തുടർച്ചയായി 5–10 വലിയ ക്യാമറ ഫോട്ടോകൾ ചേർക്കുമ്പോഴുള്ള മെമ്മറി/വേഗത.
  - ബ്രൗസറിലെ `HEIC`/`HEIF` പിന്തുണ, Android സിസ്റ്റം Back, റൊട്ടേഷൻ, മറ്റു പഴയ Playwright സ്യൂട്ടുകൾ.

## Phase 07.3 പരിശോധനാ ഫലം

- **യൂണിറ്റ് ടെസ്റ്റുകൾ (`npm test`):** **`116/116`** വിജയിച്ചു (`29` സ്യൂട്ടുകൾ, `0` പരാജയം — `tests/duplicate-detection.test.ts` `7/7` ഉൾപ്പെടെ).
- **ടൈപ്പ്‌ചെക്കും ബിൽഡും (`npm run build`):** വിജയിച്ചു (`tsc --noEmit && vite build`).
- **`5,000`-ഉൽപ്പന്ന പ്രകടനം (Node.js):** ഇൻഡക്സ് നിർമ്മാണം `123.4 ms`, കൃത്യമായ ഡ്യൂപ്ലിക്കേറ്റ് പരിശോധന `0.036 ms`, സമാന ഉൽപ്പന്ന തിരച്ചിൽ `34.1 ms` (`167` പൊരുത്തങ്ങൾ).
- **ബ്രൗസർ ടെസ്റ്റുകൾ (Playwright, 4 സ്യൂട്ടുകൾ, `/usr/bin/google-chrome`):** **`12/12`** വിജയിച്ചു (`18.1s`: `duplicate-detection`, `add-product`, `product-photos`, `sorting-global-search`). `320px` വീതിയിൽ `0px` ഓവർഫ്ലോ സ്ഥിരീകരിച്ചു.
- **നടത്താത്തവ:** പഴയ മറ്റ് Playwright സ്യൂട്ടുകൾ ഈ റണ്ണിൽ വീണ്ടും പ്രവർത്തിപ്പിച്ചിട്ടില്ല; സെർവർ-സൈഡ് ആഗോള ഡ്യൂപ്ലിക്കേറ്റ് സിങ്ക് (ബാക്കെൻഡ് ഇതുവരെ ഇല്ല), യഥാർഥ ഉൽപ്പന്ന എഡിറ്റിങ് മോഡ്യൂൾ (`Edit Existing Product` നിലവിൽ പെൻഡിങ് അറിയിപ്പാണ്), ഭൗതിക Android ഫോൺ സോഫ്റ്റ് കീബോർഡ് & റൊട്ടേഷൻ പരിശോധന.

## Phase 07.4 പരിശോധനാ ഫലം

- **എൻവയോൺമെന്റ്:** `node v22.23.5` (AGENTS.md-ൽ Node 24 നിർദേശിക്കുന്നു), സിസ്റ്റം `/usr/bin/google-chrome`.
- **യൂണിറ്റ് ടെസ്റ്റുകൾ (`npm test`):** **`129/129`** വിജയിച്ചു (`31` സ്യൂട്ടുകൾ, `0` പരാജയം — `tests/product-pricing-specs.test.ts`-ലെ `13` പുതിയ ടെസ്റ്റുകൾ ഉൾപ്പെടെ).
- **ടൈപ്പ്‌ചെക്കും ബിൽഡും (`npm run build`):** വിജയിച്ചു (`tsc --noEmit && vite build`; `dist/assets/main-B5Jpz4sl.js`: `446K` raw / `117,036` bytes gzip).
- **ബ്രൗസർ ടെസ്റ്റുകൾ (Playwright, 4 സ്യൂട്ടുകൾ, `/usr/bin/google-chrome`):** **`15/15`** വിജയിച്ചു (`17.8s`: `product-pricing-specs`, `add-product`, `product-photos`, `duplicate-detection`). `320px` വീതിയിൽ വികസിപ്പിച്ച `Pricing` & `Product Specifications` വിഭാഗങ്ങളിൽ `0px` ഓവർഫ്ലോ സ്ഥിരീകരിച്ചു.
- **വിഷ്വൽ പരിശോധന:** `390×844` മൊബൈലിൽ `Pricing` (below-cost മുന്നറിയിപ്പ്), `Product Specifications` (`Pressure Cooker` + `Compatible Models`), `Change category?` ഡയലോഗ്, `1280×800` ഡെസ്‌ക്ടോപ്പിൽ 3-കോളം `Pricing` എന്നിവയുടെ സ്ക്രീൻഷോട്ടുകൾ പരിശോധിച്ചു.
- **നടത്താത്ത / ഭാവി പരിശോധനകൾ:** മറ്റു പഴയ Playwright സ്യൂട്ടുകൾ ഈ റണ്ണിൽ വീണ്ടും പ്രവർത്തിപ്പിച്ചിട്ടില്ല; അന്തിമ ഉൽപ്പന്ന സേവിംഗ് & IndexedDB സംരക്ഷണം (Phase 07.5); കസ്റ്റം ഫീൽഡ് അഡ്മിനിസ്ട്രേഷൻ UI; ഭൗതിക Android ഫോൺ ഡെസിമൽ കീബോർഡ് & റൊട്ടേഷൻ പരിശോധന.

## Phase 07.5 പരിശോധനാ ഫലം

- **എൻവയോൺമെന്റ്:** `node v22.23.5` (AGENTS.md-ൽ Node 24 നിർദേശിക്കുന്നു), സിസ്റ്റം `/usr/bin/google-chrome`.
- **യൂണിറ്റ് ടെസ്റ്റുകൾ (`npm test`):** **`134/134`** വിജയിച്ചു (`32` സ്യൂട്ടുകൾ, `0` പരാജയം — `tests/phase075-save-stock.test.ts`-ലെ `5` പുതിയ സ്യൂട്ടുകൾ ഉൾപ്പെടെ).
- **ടൈപ്പ്‌ചെക്കും ബിൽഡും (`npm run build`):** വിജയിച്ചു (`tsc --noEmit && vite build`, `1.32s`; `dist/assets/main-CH4xfPg-.js`: **`492.11 kB`** raw / **`126.27 kB`** gzip).
- **ബ്രൗസർ ടെസ്റ്റുകൾ (Playwright, `/usr/bin/google-chrome`):**
  - ആദ്യ മുഴുവൻ റണ്ണിൽ `inventory`, `sorting-global-search`, `product-photos`, `duplicate-detection`, `product-pricing-specs` എന്നിവയെല്ലാം വിജയിച്ചു (`19` ടെസ്റ്റുകൾ). `add-product` & `phase075-save-stock`-ലെ സെലക്ടർ/Dexie `version = 20` തിരുത്തലുകൾക്ക് ശേഷം `add-product.spec.ts` (**`5/5`**) & `phase075-save-stock.spec.ts` (**`5/5`**, `9.4s` — അവസാന `pcs` വിഷ്വൽ പോളിഷിനും റീബിൽഡിനും ശേഷവും വീണ്ടും വിജയിച്ചു) പൂർണ്ണമായി വിജയിച്ചു.
  - പരിശോധിച്ചവ: പേരും ഫോട്ടോയും മാത്രമുള്ള സേവ്, `Stock not set`, ഹാർഡ് റീലോഡ് IndexedDB & Blob ഫോട്ടോ പെർസിസ്റ്റൻസ്, ഡ്യൂപ്ലിക്കേറ്റ് തടയൽ, 2 ഫോട്ടോ + വിലകൾ + കോംപാറ്റിബിൾ മോഡൽ + പൂജ്യം ഓപ്പണിങ് സ്റ്റോക്ക്, വേറിട്ട `productCosts`/`priceHistory`/`stockMovements` പട്ടികകൾ, ലിസ്റ്റിംഗിൽ വാങ്ങൽ വില ചോരാതിരിക്കൽ, `Save & Add Another` ക്ലീൻ റീസെറ്റ്, `Manual Stock` `Very Low`, `v1 → v2` (`native 20`) നോൺ-ഡിസ്ട്രക്റ്റീവ് മൈഗ്രേഷൻ, `320px` `0px` ഓവർഫ്ലോ.
- **വിഷ്വൽ പരിശോധന:** `390×844` മൊബൈലിൽ `Counted Stock`, `Manual Stock`, `Product Added Successfully`, `Set Opening Stock` സ്ക്രീൻഷോട്ടുകൾ പരിശോധിച്ചു (`pcs` സഫിക്സ് `self-stretch` ഉപയോഗിച്ച് പൂർണ്ണ ഉയരമാക്കി പോളിഷ് ചെയ്തു).
- **നടത്താത്ത / ഭാവി പരിശോധനകൾ:** മറ്റ് പഴയ Playwright സ്യൂട്ടുകൾ ഈ റണ്ണിൽ പ്രവർത്തിപ്പിച്ചിട്ടില്ല; ക്വാട്ട എറർ സിമുലേഷനും രണ്ട്-ടാബ് സമാന്തര `BroadcastChannel` റേസും നേരിട്ട് ഓട്ടോമേറ്റ് ചെയ്തിട്ടില്ല; ഭൗതിക Android ഫോൺ ക്യാമറ, കീബോർഡ്, സ്റ്റോറേജ് പരിധി, സിസ്റ്റം Back എന്നിവ പരിശോധിക്കണം.

## Phase 08.1 പരിശോധനാ ഫലം

- **എൻവയോൺമെന്റ്:** `node v22.23.5` (AGENTS.md-ൽ Node 24 നിർദേശിക്കുന്നു), സിസ്റ്റം `/usr/bin/google-chrome`.
- **യൂണിറ്റ് ടെസ്റ്റുകൾ (`npm test`):** **`142/142`** വിജയിച്ചു (`33` സ്യൂട്ടുകൾ, `0` പരാജയം — `tests/categories.test.ts`-ലെ 8 പുതിയ ടെസ്റ്റുകൾ ഉൾപ്പെടെ).
- **ടൈപ്പ്‌ചെക്കും ബിൽഡും (`npm run build`):** വിജയിച്ചു (`tsc --noEmit && vite build`, `895ms`; `dist/assets/main-BmIXRCuB.js`: `543.86 kB` raw / `138.46 kB` gzip).
- **ബ്രൗസർ ടെസ്റ്റുകൾ (Playwright, `/usr/bin/google-chrome`):**
  - `categories.spec.ts` (**`3/3`**): സൃഷ്ടിക്കൽ, ശൂന്യ/കേസ്-ഇൻസെൻസിറ്റീവ് ഡ്യൂപ്ലിക്കേറ്റ് തടയൽ, അൺസേവ്ഡ്-ചേഞ്ച് സ്ഥിരീകരണം, `Save & Add Another`, റീലോഡ് പെർസിസ്റ്റൻസ്, റീനെയിമും ഉൽപ്പന്ന എണ്ണം നിലനിർത്തലും, `View Products` → `/inventory?category=gas-stove`, Add Product കാറ്റഗറി സെലക്ടർ തത്സമയ സംയോജനം, ആർക്കൈവ് & റീസ്റ്റോർ (ആർക്കൈവ് ചെയ്തവ Add Product-ൽ നിന്ന് ഒഴിവാക്കുന്നു), `320px/360px/390px/430px/768px/1440px` **`0px` ഓവർഫ്ലോ**, സെർച്ച്, `A–Z`/`Z–A` സോർട്ട്, `v2 → v3` (`native 30`) നോൺ-ഡിസ്ട്രക്റ്റീവ് മൈഗ്രേഷൻ.
  - `phase075-save-stock.spec.ts` (**`5/5`**, `v1 → v3` `native 30` അപ്‌ഗ്രേഡിൽ പഴയ `demo` ഡാറ്റ സംരക്ഷിച്ചു), `add-product.spec.ts`, `inventory.spec.ts`, `more.spec.ts`, `sidebar.spec.ts`, `product-filters.spec.ts` എന്നിവയെല്ലാം വിജയിച്ചു.
  - `routing.spec.ts`: സമാന്തര 2-വർക്കർ റണ്ണിൽ `/more` സ്ക്രോൾ റീസ്റ്റോർ (`waitForTimeout(100)`) 1 തവണ ഫ്ലേക്ക് ആയി; തുടർന്ന് ഒറ്റയ്ക്ക് പ്രവർത്തിപ്പിച്ചപ്പോൾ **`3/3`** വിജയിച്ചു.
- **വിഷ്വൽ പരിശോധന:** `320×568`, `390×844`, `768×1024`, `1440×900`, `Add Category` ഷീറ്റ്, `Archive category?` ഡയലോഗ് എന്നിവയുടെ സ്ക്രീൻഷോട്ടുകൾ പരിശോധിച്ചു (`CONSOLE_ERRORS: []`; `768px` ടേബിൾ ഓവർഫ്ലോയും `320px` ഫിൽറ്റർ-ബാർ ക്ലിപ്പിങ്ങും പരിഹരിച്ചു).
- **നടത്താത്തവ:** ബാക്കി പഴയ Playwright സ്യൂട്ടുകൾ ഈ റണ്ണിൽ വീണ്ടും പ്രവർത്തിപ്പിച്ചിട്ടില്ല; ക്വാട്ട എറർ / മൾട്ടി-ടാബ് `BroadcastChannel` റേസ് സിമുലേഷൻ; ഭൗതിക Android ഫോൺ പരിശോധന.

## Phase 08.2 പരിശോധനാ ഫലം

- **എൻവയോൺമെന്റ്:** `node v22.23.5` (AGENTS.md-ൽ Node 24 നിർദേശിക്കുന്നു), സിസ്റ്റം `/usr/bin/google-chrome`.
- **യൂണിറ്റ് ടെസ്റ്റുകൾ (`npm test`):** **`148/148`** വിജയിച്ചു (`34` സ്യൂട്ടുകൾ, `0` പരാജയം — `tests/subcategories.test.ts`-ലെ 6 പുതിയ ടെസ്റ്റുകൾ ഉൾപ്പെടെ).
- **ടൈപ്പ്‌ചെക്കും ബിൽഡും (`npm run build`):** വിജയിച്ചു (`tsc --noEmit && vite build`, `890ms`; `dist/assets/main-DopNu0-e.js`: `598.08 kB` raw / `146.63 kB` gzip).
- **ബ്രൗസർ ടെസ്റ്റുകൾ (Playwright, `/usr/bin/google-chrome`):**
  - `subcategories.spec.ts` (**`4/4`**): സൃഷ്ടിക്കൽ, പേരന്റ്-സ്കോപ്പ് ചെയ്ത ഡ്യൂപ്ലിക്കേറ്റ് തടയൽ, വ്യത്യസ്ത പേരന്റുകളിൽ ഒരേ പേര് (`Motor`), ലിങ്ക് ചെയ്ത ഉൽപ്പന്നങ്ങളുള്ളപ്പോൾ പേരന്റ് മാറ്റം തടയൽ, റീലോഡ് പെർസിസ്റ്റൻസ്, `View Products` → `/inventory?category=pressure-cooker&subcategory=pressure-cooker--gasket`, `Category › Subcategory` പ്രദർശനം, വ്യക്തിഗത ആർക്കൈവും പേരന്റ് ആർക്കൈവ്/റീസ്റ്റോർ സംരക്ഷണവും, Add Product ഇൻലൈൻ `+ Add Subcategory` (ഫോം വിവരങ്ങൾ നഷ്ടപ്പെടാതെ ഓട്ടോ-സെലക്ട്), `320px–1440px` **`0px` ഓവർഫ്ലോ**, സൈഡ്ബാർ `Categories` ഹൈലൈറ്റ് (വേറെ `Subcategories` മെനു ഐറ്റമില്ല), `v3 → v4` (`native 40`) നോൺ-ഡിസ്ട്രക്റ്റീവ് മൈഗ്രേഷൻ.
  - `categories.spec.ts` (**`3/3`**), `add-product.spec.ts` (**`4/4`**), `inventory.spec.ts` (**`2/2`**), `product-filters.spec.ts` (**`2/2`**), `sidebar.spec.ts` (**`1/1`**), `phase075-save-stock.spec.ts` (**`5/5`**, `v1 → v4` സീഡിങ് റേസ് പരിഹരിച്ചു).
- **വിഷ്വൽ പരിശോധന:** `320×568`, `390×844`, `768×1024`, `1440×900`, `Add Subcategory` ഷീറ്റ്, `Archive subcategory?` ഡയലോഗ് എന്നിവയുടെ സ്ക്രീൻഷോട്ടുകൾ പരിശോധിച്ചു (`CONSOLE_ERRORS: []`).
- **നടത്താത്തവ:** ബാക്കി പഴയ Playwright സ്യൂട്ടുകൾ ഈ റണ്ണിൽ വീണ്ടും പ്രവർത്തിപ്പിച്ചിട്ടില്ല; `BroadcastChannel` റേസ്/ക്വാട്ട എറർ സിമുലേഷൻ; ഭൗതിക Android ഫോൺ പരിശോധന.

## Phase 08.3 പരിശോധനാ ഫലം

- **എൻവയോൺമെന്റ്:** `node v22.23.5` (AGENTS.md-ൽ Node 24 നിർദേശിക്കുന്നു), സിസ്റ്റം `/usr/bin/google-chrome`.
- **യൂണിറ്റ് ടെസ്റ്റുകൾ (`npm test`):** **`154/154`** വിജയിച്ചു (`35` സ്യൂട്ടുകൾ, `0` പരാജയം — `tests/custom-fields.test.ts`-ലെ 6 പുതിയ ടെസ്റ്റുകൾ ഉൾപ്പെടെ: 8 ഫീൽഡ് ടൈപ്പുകളും 18 യൂണിറ്റുകളും, സാമ്പിൾ കോൺഫിഗറേഷൻ തനിമയും ഇൻഹെറിറ്റൻസും, സ്റ്റാൻഡേർഡ്/സ്കോപ്പ് ഡ്യൂപ്ലിക്കേറ്റ് തടയൽ, സേവ് ചെയ്ത മൂല്യമുള്ളപ്പോൾ ടൈപ്പ്/യൂണിറ്റ് ലോക്ക്, ഡ്രോപ്ഡൗൺ ഓപ്ഷൻ മാനേജ്മെന്റ്/ആർക്കൈവ്/`boolean false` സംരക്ഷണം, `searchable: false` ഒഴിവാക്കൽ, `6mm`/`16mm`, `5L`/`15L`, `1.5L`/`15L`, `110V`/`220V`, `500W`/`550W` കൃത്യമായ തിരച്ചിൽ, ന്യൂമറിക് റേഞ്ച് ഫിൽറ്റർ, `filterable: false` ഒഴിവാക്കൽ).
- **ടൈപ്പ്‌ചെക്കും ബിൽഡും (`npm run build`):** വിജയിച്ചു (`tsc --noEmit && vite build`, `977ms`; `dist/assets/main-C3hkJa0a.js`: `681.62 kB` raw / `165.69 kB` gzip; Vite `>500kB` chunk മുന്നറിയിപ്പ് മാത്രം).
- **ബ്രൗസർ ടെസ്റ്റുകൾ (Playwright, `/usr/bin/google-chrome`):**
  - `custom-fields.spec.ts` (**`4/4`**): `Subcategories` | `Custom Fields` ടാബുകൾ, സബ്കാറ്റഗറി സ്കോപ്പും `Inherited` ബാഡ്ജും, സൃഷ്ടിക്കൽ (തത്സമയ പ്രിവ്യൂ, ഡ്രോപ്ഡൗൺ ഓപ്ഷനുകൾ, ഡീഫോൾട്ടായി കൊളാപ്സ് ചെയ്ത `Advanced Options`), Move Up/Down ഓർഡറിങും റീലോഡ് പെർസിസ്റ്റൻസും, ആർക്കൈവ് & ഫിൽറ്റർ, Add Product ഇൻഹെറിറ്റഡ് + സബ്കാറ്റഗറി ഫീൽഡ് റെൻഡറിങ്, `1/6 HP` + `boolean false` (`No`) സേവ് & വിശദാംശ പേജ് പ്രദർശനം, `v4 → v5` (`native 50`) നോൺ-ഡിസ്ട്രക്റ്റീവ് മൈഗ്രേഷൻ, `320px/390px/768px/1440px` **`0px` ഓവർഫ്ലോ**, സൈഡ്ബാറിൽ വേറെ `Custom Fields` മെനു ഐറ്റമില്ല.
  - `phase075-save-stock.spec.ts` (**`5/5`**, `v1 → v5` `native 50` സ്ഥിരീകരിച്ചു), `categories.spec.ts` (**`3/3`**), `subcategories.spec.ts` (**`4/4`**), `add-product.spec.ts` (**`4/4`**), `product-pricing-specs.spec.ts` (**`5/5`**), `inventory.spec.ts` (**`2/2`**), `product-filters.spec.ts` (**`2/2`**), `sidebar.spec.ts` (**`1/1`**).
- **വിഷ്വൽ പരിശോധന:** `320×640`, `390×844`, `Add Custom Field` ഷീറ്റ്, `Archive Field` ഡയലോഗ്, `768×1024`, `1440×900` (`Inherited` ബാഡ്ജുകൾ) സ്ക്രീൻഷോട്ടുകൾ പരിശോധിച്ചു (`CONSOLE_ERRORS: []`).
- **നടത്താത്തവ:** മറ്റു പഴയ Playwright സ്യൂട്ടുകൾ (`routing.spec.ts` ഉൾപ്പെടെ) ഈ റണ്ണിൽ വീണ്ടും പ്രവർത്തിപ്പിച്ചിട്ടില്ല; ക്വാട്ട എറർ / മൾട്ടി-ടാബ് `BroadcastChannel` റേസ്; ഭൗതിക Android ഫോൺ പരിശോധന.
