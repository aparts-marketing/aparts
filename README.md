# APARTS Marketing

[പദ്ധതിയുടെ നിലവിലെ സ്ഥിതിയും അടുത്ത ഘട്ടങ്ങളും](docs/PROJECT_MEMORY.md)

വീട്ടുപകരണങ്ങളുടെ സ്പെയർ പാർട്സ് കടയ്ക്കായി തയ്യാറാക്കിയ മൊബൈൽ ഇൻവെന്ററി, ബില്ലിങ് പ്രോട്ടോടൈപ്പ്. ഇംഗ്ലീഷ് ഇന്റർഫേസിൽ കടയുടമയ്ക്ക് 16 സാമ്പിൾ ഉൽപ്പന്നങ്ങൾ ഉപയോഗിച്ച് ആദ്യ ഘട്ടം പരീക്ഷിക്കാം.

**യഥാർഥ ഇടപാടുകൾക്ക് ഉപയോഗിക്കരുത്.** ഈ ഡെമോയിൽ ലോഗിനോ ക്ലൗഡ് ബാക്കപ്പോ ഇല്ല. ഒരേ ബ്രൗസറിലെ ഒരേ വിലാസത്തിൽ മാത്രം വിവരങ്ങൾ നിലനിൽക്കും. യഥാർഥ ഫോട്ടോകൾ, ഉപഭോക്തൃ വിവരങ്ങൾ, പാസ്‌വേഡുകൾ എന്നിവ ചേർക്കരുത്.

## പ്രവർത്തിപ്പിക്കാൻ

Node.js 24, npm എന്നിവ ഉപയോഗിച്ച് പ്രോജക്ടിന്റെ പ്രധാന ഫോൾഡറിൽ പ്രവർത്തിപ്പിക്കുക.

```sh
npm ci
npm run dev
```

ടെർമിനലിൽ കാണുന്ന വിലാസം Chrome-ൽ തുറക്കുക. API കീയും പണമടയ്ക്കേണ്ട സേവനങ്ങളും ആവശ്യമില്ല. ആദ്യ പരീക്ഷണത്തിന് [ഉപയോഗക്രമം](docs/USER_GUIDE.md) വായിക്കുക.

## പരിശോധന

- `npm test` ബിസിനസ് നിയമങ്ങൾ പരിശോധിക്കും.
- `npm run build` TypeScript പരിശോധിച്ച് വിതരണത്തിനുള്ള ഫയലുകൾ `dist/`-ൽ സൃഷ്ടിക്കും.
- `npm run test:ui` ആ ബിൽഡ് വീണ്ടും തയ്യാറാക്കി Chromium-ൽ പരീക്ഷിക്കും. [വിശദാംശങ്ങൾ](docs/TESTING.md).

## റൂട്ടിങ്ങും പ്രിവ്യൂ പേജുകളും

Vercel-ൽ ലിങ്കുകൾ നേരിട്ട് തുറക്കാനും റിഫ്രഷ് ചെയ്യാനും പ്രോജക്ടിന്റെ പ്രധാന ഫോൾഡറിലെ [vercel.json](vercel.json) ഉപയോഗിക്കുന്നു. Cloudflare Workers-ന് [wrangler.jsonc](wrangler.jsonc) ഉപയോഗിക്കുന്നു; Pages-ന്റെ redirect നിയമം Workers output-ൽ മാത്രം ഒഴിവാക്കും. [വിന്യാസവും പരിശോധനയും](docs/DEPLOYMENT.md) കാണുക.

- `/` — Phase 04.1–04.6 ഹോം സ്ക്രീൻ (IST ആശംസ, `Quick Actions`, പങ്കിട്ട പ്രൈവസി ടോഗിളുള്ള `Today's Summary`, `Low Stock Alerts`, `Recent Transactions`, സ്കെലിറ്റണുകൾ & പിശക് അതിരുകൾ) & React Router ആപ്പ് ഷെൽ (23 റൂട്ടുകൾ + `/inventory/:sku` + 404; Cloudflare Pages-ന് `public/_redirects`).
- `/inventory` — Phase 05.1–06.5 + 08.3 ഇൻവെന്ററി പേജ് (സ്മാർട്ട് & ഫസി തിരച്ചിൽ + 18 യൂണിറ്റ് കൃത്യമായ അളവ് സമീകരണം, `"Did you mean"`, സമീപകാല തിരച്ചിലുകൾ, ഡാറ്റാ-അധിഷ്ഠിത വിപുലമായ ഫിൽറ്ററുകൾ + ന്യൂമറിക് Min/Max റേഞ്ച്, `filterable`/`searchable`/`showInPreview` നിയന്ത്രണം, സോർട്ടിങ്, ഗ്ലോബൽ പ്രൊഡക്ട് സെർച്ച്, ലിസ്റ്റ് & ഗ്രിഡ് കാർഡുകൾ, ഫുൾ-സ്ക്രീൻ ചിത്ര പ്രിവ്യൂ, വില ദൃശ്യത, ഏകീകൃത സ്റ്റോക്ക് നില & ഷീറ്റ്, ക്വിക്ക് ആക്ഷനുകൾ, സ്ഥിരമായ വ്യൂ സ്വിച്ചിങ്, `48+` വെർച്വലൈസേഷൻ — [പ്രകടന റിപ്പോർട്ട്](docs/PERFORMANCE.md)).
- `/inventory/new` — Phase 07.1–08.3 സമ്പൂർണ്ണ Add Product വർക്ക്‌ഫ്ലോ (ക്യാമറ/ഗാലറി, പ്രാദേശിക WebP/JPEG കംപ്രഷൻ + `320px` തംബ്നെയിൽ, തത്സമയ ഡ്യൂപ്ലിക്കേറ്റ് തടയലും സമാന നിർദ്ദേശങ്ങളും, ഐച്ഛിക വിലകളും തത്സമയ ഡൈനാമിക് കസ്റ്റം ഫീൽഡുകളും `Compatible Models`-ഉം, ഇൻലൈൻ `+ Add Subcategory`, `Counted`/`Manual` സ്റ്റോക്ക് ട്രാക്കിങ്, അറ്റോമിക് IndexedDB `aparts-prototype` v5 സേവ്, `Save & Add Another`, വേറിട്ട `Set Opening Stock` ഫ്ലോ).
- `/categories` & `/categories/:categoryId` — Phase 08.1–08.3 Category, Subcategory & Custom Field Management (`Subcategories` & `Custom Fields` ടാബുകൾ, 8 ഫീൽഡ് ടൈപ്പുകൾ, 18 സ്റ്റാൻഡേർഡ് യൂണിറ്റുകൾ + കസ്റ്റം യൂണിറ്റ്, ഡ്രോപ്ഡൗൺ ഓപ്ഷൻ മാനേജർ, ഇൻഹെറിറ്റൻസ്, ഡ്രാഗ്-ആൻഡ്-ഡ്രോപ്പ്/Move Up-Down ഓർഡറിങ്, ലൈവ് പ്രിവ്യൂ, ആർക്കൈവ്/റീസ്റ്റോർ, പേരന്റ് ആർക്കൈവ് സംരക്ഷണം, ലൈവ് എണ്ണം, `/inventory?category=&subcategory=` ഫിൽറ്റർ & Add Product തത്സമയ സംയോജനം).
- [Customers](docs/CUSTOMERS.md) തുറക്കാൻ More → Customers (`/customers`) തിരഞ്ഞെടുക്കുക. കുടിശ്ശിക പരിശോധിക്കാൻ `/customers/outstanding` ഉപയോഗിക്കാം. `/customers/collections` അല്ലെങ്കിൽ Home → Payment (`/payments`) വഴി പിരിവുകൾ കാണാം. സാമ്പിൾ അക്കൗണ്ടുകൾ ഈ ബ്രൗസറിൽ മാത്രം സൂക്ഷിക്കുന്നു.
- `/prototype.html` — പഴയ Dexie ഇൻവെന്ററി/ബില്ലിങ് പ്രോട്ടോടൈപ്പ് (സംരക്ഷിച്ചിരിക്കുന്നു; `aparts-prototype` v5-ഉമായി നോൺ-ഡിസ്ട്രക്റ്റീവ് പങ്കിടൽ).
- ഡെവലപ്മെന്റ്-മാത്രമായ പ്രിവ്യൂ റൂട്ടുകൾ (`npm run dev`-ൽ മാത്രം): `/dev/design-system`, `/dev/logo-concepts`, `/dev/logo-final`, `/dev/branding`, `/dev/inventory-perf`.
- സ്റ്റാൻഡ്‌അലോൺ റഫറൻസ് HTML പേജുകൾ: `/design-system.html`, `/logo-concepts.html`, `/logo-final.html`, `/branding.html`, `/layout.html`.

## രേഖകൾ

- [ആവശ്യകതകളും നിർദേശിച്ച രൂപകൽപ്പനയും v3](docs/Requirements.md) · [Word പകർപ്പ്](docs/APARTS_Requirements_v3.docx)
- [സൗകര്യങ്ങൾ](docs/FEATURES.md) · [ബിസിനസ് നിയമങ്ങൾ](docs/BUSINESS_LOGIC.md) · [തീരുമാനങ്ങൾ](docs/DECISIONS.md)
- [സാങ്കേതിക ഘടന](docs/ARCHITECTURE.md) · [പ്രകടനം](docs/PERFORMANCE.md) · [ഡാറ്റ](docs/DATABASE.md) · [API](docs/API.md) · [അനുമതികൾ](docs/PERMISSIONS.md)
- [വിന്യാസം](docs/DEPLOYMENT.md) · [പരിമിതികൾ](docs/KNOWN_ISSUES.md) · [അടുത്ത ഘട്ടങ്ങൾ](docs/ROADMAP.md)
- [വികസന നിർദേശങ്ങൾ](AGENTS.md) · [മാറ്റങ്ങൾ](CHANGELOG.md)

കടയുടമ മൊബൈൽ പ്രവർത്തനക്രമം വിലയിരുത്തിയ ശേഷം മാത്രമേ ബാക്കെൻഡ് വികസിപ്പിക്കൂ.

## Phase 11 — Suppliers & Purchases

More → Suppliers വഴി സപ്ലയറുടെ വിവരങ്ങളും ലെഡ്ജറും കാണാം. Home → New Purchase വഴി ബിൽ തയ്യാറാക്കാം. More → Purchases വഴി ഡ്രാഫ്റ്റുകൾ തുറക്കാനും സാധനം ലഭിച്ചതും പണം നൽകിയതും രേഖപ്പെടുത്താനും കഴിയും. സപ്ലയർ കുടിശ്ശികയും പുറത്തുള്ള വാഹനക്കാരന് നൽകേണ്ട തുകയും പ്രത്യേകം കണക്കാക്കുന്നു.

ഇത് ഉടമയുടെ സാമ്പിൾ അക്കൗണ്ടാണ്. വിവരങ്ങൾ ഈ ബ്രൗസറിൽ മാത്രം സൂക്ഷിക്കുന്നു. സാധനം ലഭിച്ചതായി രേഖപ്പെടുത്തുമ്പോൾ പ്രധാന Inventory മാറില്ല. യഥാർഥ പണമിടപാട് നടക്കില്ല. [വിശദാംശങ്ങൾ](docs/PHASE_11_INTEGRATION.md)

## Phase 09 — Product Details

Inventory-യിലെ സാമ്പിൾ ഉൽപ്പന്നം തുറന്ന് Edit, History, Archive എന്നിവ പരീക്ഷിക്കാം. Archived products തുറന്ന് Restore ചെയ്യാം. പുതിയ ചിത്രങ്ങൾ ഈ സെഷനിൽ മാത്രം ലഭിക്കും. Add Product വഴി ചേർത്ത ഉൽപ്പന്നങ്ങൾക്ക് നിലവിലെ വിവരങ്ങളും Opening Stock സംവിധാനവും തുടരും. അവയ്ക്ക് സാമ്പിൾ എഡിറ്റർ ബാധകമല്ല.

## Phase 10 — Stock Management

More → Stock Adjustments (`/stock-adjustments`), Damaged Stock (`/damaged-stock`), `/stock-movements`, `/stock-reconciliation` എന്നിവ വഴി സ്റ്റോക്ക് ക്രമീകരണങ്ങൾ, കേടായ സാധനങ്ങൾ (quarantine, പരിശോധനയ്ക്ക് ശേഷമുള്ള Restore, Dispose, ഉടമയ്ക്ക് മാത്രം Supplier Return), Movement History, Reconciliation എന്നിവ പരീക്ഷിക്കാം. Inventory ക്വിക്ക് ആക്ഷനുകളിൽ നിന്നും Phase 09 Product Details-ൽ നിന്നും തിരഞ്ഞെടുത്ത SKU-വുമായി നേരിട്ട് തുറക്കാം. സാമ്പിൾ ഡാറ്റ `aparts.stockManagement.preview.v1` എന്ന വേറിട്ട ബ്രൗസർ സ്റ്റോറേജിലാണ്; Dexie v5 ഡാറ്റയെ ഇത് ബാധിക്കില്ല. റോൾ മാറ്റവും ഡെമോ റീസെറ്റും `/stock-management-preview.html`-ൽ മാത്രം ലഭ്യമാണ്. [വിശദാംശങ്ങൾ](docs/PHASE_10_INTEGRATION.md)

## Phase 12 — Billing & POS

Home → New Bill അല്ലെങ്കിൽ താഴത്തെ `Billing` ടാബ് (`/billing`) വഴി Retail/Wholesale ബില്ലിംഗ്, ഡിസ്കൗണ്ട്, Cash/UPI/Credit/Partial/Mixed പേയ്മെന്റുകൾ, Review Bill, `INV-DEMO-*` ഇൻവോയ്സ് പ്രിവ്യൂ (A4 / 80mm / 58mm പ്രിന്റ്), Share എന്നിവ പരീക്ഷിക്കാം. സാമ്പിൾ ഡ്രാഫ്റ്റുകളും ഇൻവോയ്സുകളും വേറിട്ട `aparts.billing.*.v1` ബ്രൗസർ സ്റ്റോറേജിലാണ്; Dexie v5 ഡാറ്റയെ ഇത് ബാധിക്കില്ല. `Owner`/`Staff` റോൾ മാറ്റം `/billing-preview.html`-ൽ മാത്രം ലഭ്യമാണ്. [വിശദാംശങ്ങൾ](docs/PHASE_12_INTEGRATION.md)

## Phase 13 — Sales Management

താഴത്തെ `Sales` ടാബ് (`/sales`) വഴി Sales Summary (`Net Sales | Bills | Received | Due`), Sales History, Invoice Details, Print/PDF/Share, `Cash`/`UPI` കുടിശ്ശിക പിരിവുകൾ (`RCPT-xxxx`), read-only Cancellation Review എന്നിവ പരീക്ഷിക്കാം. സാമ്പിൾ വിൽപ്പനയും പിരിവ് ഓവർലേയും വേറിട്ട `aparts.sales.previewOverlay.v1` ബ്രൗസർ സ്റ്റോറേജിലാണ്; Dexie v5 ഡാറ്റയെ ഇത് ബാധിക്കില്ല. `Owner`/`Staff`/`View` റോൾ മാറ്റം `/sales-preview.html`-ൽ മാത്രം ലഭ്യമാണ്. [വിശദാംശങ്ങൾ](docs/PHASE_13_INTEGRATION.md)




## Phase 16 — Reports

More → Management → Reports (`/reports`) വഴി ഉടമയ്ക്ക് റിപ്പോർട്ടുകൾ കാണാം. ഇവിടെ Today എന്നത് 2026 ഡിസംബർ 28 ആണ്. കണക്കുകളും CSV, പ്രിന്റ് റിപ്പോർട്ടുകളും സാമ്പിൾ ഡാറ്റയിൽ നിന്നുള്ളതാണ്. കടയിലെ ഇടപാടുകളുമായി ബന്ധിപ്പിച്ചിട്ടില്ല.

## Phase 15 — Sales Returns

More → Sales Returns (`/sales-returns`) വഴി സാമ്പിൾ ഇൻവോയ്സുകൾ ഉപയോഗിച്ച് റിട്ടേൺ, റീഫണ്ട്, എക്സ്ചേഞ്ച് എന്നിവ പരീക്ഷിക്കാം. Sales-ൽ നിന്നു തുറന്നാലും ഇവിടെ പ്രത്യേകം ഡെമോ ബില്ലുകളാണ് കാണുക. പ്രധാന സ്റ്റോക്ക്, ഉപഭോക്തൃ അക്കൗണ്ട്, വിൽപ്പന, ബാങ്ക് ഇടപാടുകൾ എന്നിവ മാറില്ല.

## Phase 17 — Staff Management

More → Staff Management (`/staff`) വഴി സാമ്പിൾ ജീവനക്കാരെയും അനുമതികളെയും പരിശോധിക്കാം. മാറ്റങ്ങൾ ഈ ബ്രൗസറിൽ മാത്രമാണ്. യഥാർഥ ജീവനക്കാരുടെ വിവരങ്ങൾ നൽകാതിരിക്കുക. മറ്റ് പേജുകളിലെ പ്രവേശനം ഇതിലൂടെ നിയന്ത്രിക്കില്ല.

## Phase 18 — Activity History

More → Activity History (`/activity-history`) വഴി സാമ്പിൾ രേഖകളും ഈ ബ്രൗസറിൽ Staff Management വഴി മാറ്റിയ അനുമതികളും പരിശോധിക്കാം. മറ്റ് മോഡ്യൂളുകളിലെ യഥാർഥ ഇടപാടുകൾ സ്വയം രേഖപ്പെടുത്തുന്നില്ല. ബ്രൗസറിലെ രേഖകൾ മാറ്റാൻ കഴിയുന്നതിനാൽ ഇവ ഔദ്യോഗിക ഓഡിറ്റിന് ഉപയോഗിക്കരുത്.

### Phase 19 — Settings, Help & About

More → Settings വഴി കടയുടെ വിവരങ്ങൾ മാറ്റാനും 58mm, 80mm, A4 ഫോർമാറ്റുകളിൽ സാമ്പിൾ ഇൻവോയ്സ് പ്രിന്റ് ചെയ്യാനും കഴിയും. Help & Support, About എന്നിവയും ലഭ്യമാണ്. മാറ്റങ്ങൾ ഈ ബ്രൗസറിൽ മാത്രം സൂക്ഷിക്കും. ബില്ലിങ്ങിലും പഴയ ഇൻവോയ്സുകളിലും അവ ബാധകമല്ല.

### Phase 20 — Offline & Sync

More → Sync Center അല്ലെങ്കിൽ Settings → Offline & Sync വഴി `/sync` തുറക്കാം. സാമ്പിൾ ക്യൂ, പരാജയപ്പെട്ട ശ്രമങ്ങൾ, ഡാറ്റയിലെ പൊരുത്തക്കേടുകൾ എന്നിവ ബ്രൗസറിൽ പരീക്ഷിക്കാം. ഇന്റർനെറ്റ് വിച്ഛേദിച്ചാൽ ഡെമോ സിങ്ക് നിർത്തും. വീണ്ടും കണക്റ്റ് ചെയ്ത ശേഷം Sync Now അമർത്താം. യഥാർഥ ബില്ലുകളോ സ്റ്റോക്കോ ക്ലൗഡിലേക്ക് അയയ്ക്കില്ല. ഓഫ്‌ലൈനിൽ ആപ്പ് വീണ്ടും ലോഡ് ചെയ്യാനുള്ള സൗകര്യം ഈ ഘട്ടത്തിൽ ഉൾപ്പെടുന്നില്ല.

### Phase 21 — Backup & Restore

More → Backup & Restore അല്ലെങ്കിൽ Settings → Backup & Restore വഴി `/backup` തുറക്കാം. JSON ഫയലിൽ സാമ്പിൾ ഡാറ്റയും തിരഞ്ഞെടുത്താൽ സിങ്ക് പൂർത്തിയാകാത്ത ഡെമോ റെക്കോർഡുകളും ഉൾപ്പെടും. ഫയൽ എൻക്രിപ്റ്റ് ചെയ്തിട്ടില്ല. Restore, Recovery എന്നിവ ബ്രൗസറിലെ പ്രത്യേക ഡെമോ ഡാറ്റയിൽ മാത്രം പ്രവർത്തിക്കും. യഥാർഥ കടയുടെ ബാക്കപ്പായി ഉപയോഗിക്കരുത്.

### Phase 22 — Demo Login

ആപ്പ് തുറക്കുമ്പോൾ Owner Demo അല്ലെങ്കിൽ Staff Demo തിരഞ്ഞെടുക്കുക. Remember me തിരഞ്ഞെടുത്താൽ ഏഴ് ദിവസത്തേക്കും അല്ലെങ്കിൽ നിലവിലെ ടാബിൽ എട്ട് മണിക്കൂർ വരെയും ഡെമോ സെഷൻ സൂക്ഷിക്കും. പ്രൊഫൈൽ തുറന്ന് Logout ചെയ്യാം. ആദ്യ പ്രവേശനത്തിന് നെറ്റ്‌വർക്ക് വേണം. Forgot Password പരിശീലനത്തിനുള്ളതാണ്. ഇമെയിൽ അയയ്ക്കുകയോ യഥാർഥ പാസ്‌വേഡ് മാറ്റുകയോ ഇല്ല. യഥാർഥ വിവരങ്ങൾ നൽകരുത്.

### Phase 23 — Inventory & Transaction History

Inventory-യിൽ ഉൽപ്പന്നത്തിന്റെ ⋮ മെനുവിൽ Add to Bill, Edit Product, Update Price, Archive Product എന്നിവ ലഭ്യമാണ്. Owner-ന് Archived products തുറന്ന് തിരിച്ചെടുക്കാം. ബ്രൗസറിൽ പുതുതായി സേവ് ചെയ്ത ഉൽപ്പന്നങ്ങളുടെ പേരും വിൽപ്പന വിലകളുമാണ് ഇപ്പോൾ തിരുത്താനാകുന്നത്. പഴയ ഇൻവോയ്സുകൾ മാറ്റില്ല.

Home → Recent Transactions → View All എന്നതിൽ പേര്, റഫറൻസ്, തരം, തീയതി (IST) എന്നിവ ഉപയോഗിച്ച് തിരയാം. സാമ്പിൾ ഇടപാടുകൾക്കൊപ്പം ഇതേ ബ്രൗസറിൽ Billing വഴി പൂർത്തിയാക്കിയ വിൽപ്പനകളും കാണാം. മറ്റു മൊഡ്യൂളുകളിലെ എല്ലാ ഇടപാടുകളും ഇപ്പോൾ ഇവിടെ ഉൾപ്പെടുന്നില്ല.

### Phase 24

വാങ്ങൽ മുതൽ വിൽപ്പനയും റിട്ടേണും വരെയുള്ള ബ്രൗസർ ഡെമോ പരിശോധിക്കാൻ [Phase 24 പരിശോധനാക്രമം](docs/PHASE_24_INTEGRATION.md) കാണുക.

### Phase 25

Stock സ്ക്രീനുകളിൽ തീയതി ഫിൽട്ടറുകളും ചെറിയ സ്ക്രീനിലെ ഫോമുകളും പരിശോധിക്കാൻ [മൊബൈൽ പരിശോധനാക്രമം](docs/PHASE_25_MOBILE.md) കാണുക.

### Phase 26

Production build-ൽ ആദ്യമായി ഓൺലൈനിൽ ആപ്പ് തുറക്കുക. മുകളിലെ ക്ലൗഡ് ഐക്കൺ അമർത്തുമ്പോൾ Offline startup എന്നതിന് സമീപം Ready കാണുന്നുണ്ടെന്ന് ഉറപ്പാക്കുക. [ഇൻസ്റ്റാൾ ചെയ്യാനും ഓഫ്ലൈനിൽ പരീക്ഷിക്കാനുമുള്ള നിർദേശങ്ങൾ](docs/PHASE_26_PWA.md).

### Phase 27

[ഫ്രണ്ട്എൻഡ് പരിശോധനയും കടയിൽ പരീക്ഷിക്കാനുള്ള പട്ടികയും](docs/PHASE_27_QA.md). Transactions-ൽ വാഹനക്കൂലിയും സപ്ലയർ അടവും പ്രത്യേകം കാണാം. റിട്ടേൺ വഴി കുറയുന്ന കടം Return Credit എന്ന പേരിൽ കാണാം.

Supabase കോൺഫിഗറേഷനും കണക്ഷൻ പരിശോധനയ്ക്കും [Phase 28 നിർദേശങ്ങൾ](docs/PHASE_28_SUPABASE.md) കാണുക.

[Phase 29 ഡാറ്റാബേസ് പട്ടികകൾ, അനുമതികൾ, മൈഗ്രേഷൻ](docs/PHASE_29_DATABASE.md)

[Phase 30 — Supabase ലോഗിനും ആദ്യ Owner അക്കൗണ്ടും](docs/PHASE_30_AUTH.md)
