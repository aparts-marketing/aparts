# പുതിയ പർച്ചേസ് എൻട്രി (Phase 11.3 — Parallel Module)

> **കുറിപ്പ്:** ഈ മൊഡ്യൂൾ മറ്റ് വികസന സെഷനുകളുമായി സമാന്തരമായി നിർമ്മിച്ച ഒറ്റപ്പെട്ട മൊഡ്യൂളാണ് (`src/purchases/`, `src/suppliers/`, `docs/PURCHASES.md`, `tests/purchases*.ts`). **പങ്കിട്ട 347 ബേസ്‌ലൈൻ ഫയലുകളൊന്നും മാറ്റിയിട്ടില്ല.**

## 1. പർച്ചേസ് എൻട്രി വർക്ക്ഫ്ലോ

- **പ്രവേശന പോയിന്റുകൾ (Owner മാത്രം):**
  1. **Supplier Management (`SuppliersPage.tsx`):** `New Purchase` ബട്ടൺ.
  2. **Supplier Details (`SupplierDetailsPage.tsx`):** `New Purchase` (മൊബൈലിൽ `Buy`) — ആ സപ്ലയർ സ്വയമേ തിരഞ്ഞെടുക്കപ്പെടും (`#purchases/new?supplier=:id`).
  3. **Preview Header (`preview.tsx`):** ഡെസ്‌ക്ടോപ്പിൽ `New Purchase` ലിങ്ക് (`#purchases/new`).
- **ഒറ്റ സ്ക്രോൾ ചെയ്യാവുന്ന സ്ക്രീൻ (`NewPurchasePage.tsx`):**
  1. `Supplier & Bill Details` (ആർക്കൈവ് ചെയ്ത സപ്ലയർമാരെ ഒഴിവാക്കുന്ന സെർച്ചബിൾ സെലക്ടർ + ഇൻലൈൻ `+ Add New Supplier`, IST ഇന്നത്തെ തീയതി ഡീഫോൾട്ട്, തനത് `PO-DRAFT-...` റഫറൻസ്).
  2. `Purchased Products` (`+ Add Products` മൾട്ടി-സെലക്ട് സെർച്ചബിൾ ഷീറ്റ്, നിലവിലുള്ള ഉൽപ്പന്നം വീണ്ടും തിരഞ്ഞെടുക്കുമ്പോൾ എണ്ണം കൂട്ടണോ വ്യത്യസ്ത നിരക്കിൽ പുതിയ വരിയായി ചേർക്കണോ എന്ന് ചോദിക്കുന്നു, ഇൻലൈൻ `+ Create New Product`).
  3. `Transportation Charges` (`No Transportation Charge`, `Payable to Supplier`, `Payable to External Carrier`).
  4. `View Cost Breakdown` (വികസിപ്പിക്കാവുന്ന ആനുപാതിക ഫ്രെയിറ്റ്/ലാൻഡഡ് കോസ്റ്റ് പട്ടിക; മൊബൈൽ കാർഡുകൾ + ഡെസ്‌ക്ടോപ്പ് ടേബിൾ).
  5. `Cost Summary` & `Notes` (ഡെസ്‌ക്ടോപ്പിൽ സ്റ്റിക്കി റൈറ്റ് കോളവും താഴെ സ്റ്റിക്കി ആക്ഷൻ ബാറും).
- **റിവ്യൂ സ്ക്രീൻ (`PurchaseReviewView.tsx`):** `Edit` വഴി തിരികെ പോകാം; **`Save for Receipt`** സാധുത പരിശോധിച്ച ബില്ലിനെ റിവ്യൂ-റെഡി ഡ്രാഫ്റ്റായി മാത്രം സംഭരിക്കുന്നു (സ്റ്റോക്കോ സപ്ലയർ അക്കൗണ്ടുകളോ അപ്‌ഡേറ്റ് ചെയ്യുകയില്ല).

## 2. ഡ്രാഫ്റ്റ് ഡാറ്റാ ഘടനയും സംഭരണവും

- **മോഡൽ (`src/purchases/types/purchase.ts`):** `PurchaseDraftRecord` (`id`, `internalRef`, `status: "draft" | "ready_for_receipt"`, `supplierId`, `supplierName`, `billNumber`, `billDate`, `items[]`, `transportation`, `notes`, `createdAt`, `updatedAt`).
- **സംഭരണ കീ:** `aparts.preview.purchaseDrafts.v1` (`MockPurchaseDraftRepository`).
- **സുരക്ഷാ നിയമങ്ങൾ:**
  - `Base64` ഫോട്ടോകൾ ഒരിക്കലും `localStorage`-ൽ എഴുതില്ല; ഇൻലൈൻ സൃഷ്ടിക്കുന്ന പ്രൊഡക്റ്റ് ഫോട്ടോ താൽക്കാലിക `blob:` URL ആയി സെഷൻ മെമ്മറിയിൽ (`registerPreviewProductPhotoUrl`) സൂക്ഷിക്കും.
  - ഡ്രാഫ്റ്റുകൾ ഒരിക്കലും സ്റ്റോക്ക് കൂട്ടുകയോ സപ്ലയർ കുടിശ്ശിക വർദ്ധിപ്പിക്കുകയോ പേയ്മെന്റുകൾ/ലെഡ്ജർ മാറ്റങ്ങൾ ഉണ്ടാക്കുകയോ ചെയ്യില്ല.
  - അൺസേവ്ഡ് മാറ്റങ്ങളുമായി Back അമർത്തിയാൽ `Save Draft & Leave`, `Continue Editing`, `Discard Changes` എന്നീ ഓപ്ഷനുകളുള്ള സംഭാഷണ ജാലകം കാണിക്കും.

## 3. ഫ്രെയിറ്റ് വേർതിരിവും ആനുപാതിക ലാൻഡഡ് കോസ്റ്റും

- **കണക്കുകൂട്ടൽ എൻജിൻ (`src/purchases/utils/purchaseCalculations.ts`):** എല്ലാ തുകകളും പൂർണ്ണസംഖ്യ **INR പൈസയിൽ** (`BigInt` അടിസ്ഥാനത്തിൽ കൃത്യമായ ഫ്ലോർ + ലാർജസ്റ്റ്-റിമൈൻഡർ അലോക്കേഷൻ).
- **3 ട്രാൻസ്പോർട്ടേഷൻ രീതികൾ:**
  - `No Transportation Charge`: `Supplier Payable = Subtotal`, `Carrier Payable = ₹0`, `Acquisition Cost = Subtotal`.
  - `Payable to Supplier`: `Supplier Payable = Subtotal + Freight`, `Carrier Payable = ₹0`, `Acquisition Cost = Subtotal + Freight`.
  - `Payable to External Carrier`: `Supplier Payable = Subtotal`, `Carrier Payable = Freight`, `Acquisition Cost = Subtotal + Freight`. (എക്സ്റ്റേണൽ കാരിയർ ചാർജ് ഒരിക്കലും സപ്ലയർ കുടിശ്ശികയിൽ ചേർക്കില്ല.)
- **ആനുപാതിക വിഭജന ഫോർമുല (ഉടമയുടെ അന്തിമ സ്ഥിരീകരണം ബാക്കി):**
  - `Allocated Freight = (Line Value / Purchase Subtotal) × Total Freight`
  - `Landed Line Cost = Line Value + Allocated Freight`
  - `Landed Unit Cost = Landed Line Cost / Quantity`
- **റൗണ്ടിംഗ് നിയമം:** Hamilton / largest-remainder രീതിയിൽ ശേഷിക്കുന്ന പൈസ വിഭജിക്കുന്നതിനാൽ **എല്ലാ വരികളുടെയും ആകെ ഫ്രെയിറ്റ് === മൊത്തം ഫ്രെയിറ്റ്** ആയിരിക്കും (തുല്യമായ ബാക്കി വരുന്ന കേസുകളിൽ ആദ്യ വരിക്ക് മുൻഗണന). സബ്‌ടോട്ടൽ `0` ആയാൽ സുരക്ഷിതമായി `0` നൽകും (`NaN` ഇല്ല). ഭിന്നസംഖ്യാ യൂണിറ്റ് വിലയ്ക്ക് `~` സൂചന കാണിക്കും.
- **നിർബന്ധിത ഉദാഹരണം:** `10 × ₹65 = ₹650` + എക്സ്റ്റേണൽ ഡ്രൈവർ `₹50` → `Total Acquisition Cost = ₹700`, `Landed Cost / pc = ₹70`, `Supplier Payable = ₹650`, `Carrier Payable = ₹50`.

## 4. വാലിഡേഷൻ നിയമങ്ങൾ

- **ഡ്യൂപ്ലിക്കേറ്റ് ബിൽ തടയൽ (`purchaseValidation.ts`):** `Supplier ID + Normalized Bill Number + Bill Date` — ഒരേ സപ്ലയറിൽ ഒരേ ബിൽ നമ്പറും തീയതിയും തടയും; വ്യത്യസ്ത സപ്ലയറുകളിൽ ഒരേ ബിൽ നമ്പർ അനുവദിക്കും.
- **ക്വാണ്ടിറ്റിയും വിലയും:** പോസിറ്റീവ് പൂർണ്ണസംഖ്യാ എണ്ണം മാത്രം; ശൂന്യമായ നിരക്ക് `null` (`0` ആക്കില്ല); `₹0` നിരക്കിന് വ്യക്തമായ സ്ഥിരീകരണ ചെക്ക്ബോക്സ് (`zeroCostConfirmed`) നിർബന്ധം; നെഗറ്റീവ് തുകകളും എണ്ണവും തടയും.
- **എക്സ്റ്റേണൽ കാരിയർ:** തിരഞ്ഞെടുക്കുമ്പോൾ `Carrier / Driver Name` നിർബന്ധം; ഫോൺ നൽകിയാൽ ഇന്ത്യൻ നമ്പർ വാലിഡേഷൻ.
- **GST / ബിൽ ഫോട്ടോ അപ്‌ലോഡ്:** നിർദ്ദേശപ്രകാരം ഈ ഘട്ടത്തിൽ ഉൾപ്പെടുത്തിയിട്ടില്ല.

## 5. നിലവിലുള്ള ഉൽപ്പന്ന & സപ്ലയർ ഘടകങ്ങളുടെ സംയോജനം

- **റീഡ്-ഓൺലി പുനരുപയോഗം (പങ്കിട്ട ഫയലുകൾ മാറ്റാതെ):**
  - ഉൽപ്പന്ന തിരച്ചിൽ: `src/inventory/productSearch.ts` (`buildProductSearchIndex`, `rankSearchResults`), `src/inventory/inventoryData.ts`.
  - ഇൻലൈൻ ഉൽപ്പന്നം ചേർക്കൽ (`InlineNewProductModal.tsx`): `ProductPhotoSection`, `useProductPhotos`, `CategorySelector`, `SubcategorySelector`, `DuplicateProductDetector`, `allocateNextSku`.
  - ഇൻലൈൻ സപ്ലയർ ചേർക്കൽ (`SupplierSelectorSheet.tsx`): `SupplierFormModal`.
- **പ്രധാന ആപ്പിലേക്ക് മെർജ് ചെയ്യുമ്പോൾ വേണ്ട കാര്യങ്ങൾ:**
  - `InlineNewProductModal`-ന് പകരം `src/data/productRepository.ts`-ലെ യഥാർഥ Dexie `createProduct` ട്രാൻസാക്ഷൻ ബന്ധിപ്പിക്കുക (ഓപ്പണിങ് സ്റ്റോക്ക് `Stock not set` ആയി നിലനിർത്തണം).
  - `MockPurchaseDraftRepository`-ന് പകരം `src/data/apartsDb.ts`-ലെ Dexie `purchaseDrafts` പട്ടികയും ഫോട്ടോ ബ്ലോബ് സ്റ്റോറേജും ബന്ധിപ്പിക്കുക.
- **ഭാവി ഘട്ടങ്ങൾ (Phase 11.4):** Goods Receipt (യഥാർഥ സ്റ്റോക്ക് വർദ്ധനവ് & വാങ്ങൽ ചെലവ് അപ്‌ഡേറ്റ്), സപ്ലയർ/കാരിയർ പേയ്മെന്റ് പോസ്റ്റിംഗ്, ലെഡ്ജർ ഇടപാടുകൾ.

## 6. പരിശോധനാ ഫലങ്ങൾ

- **ബേസ്‌ലൈൻ സമഗ്രത:** `sha256sum -c baseline_sha256.txt --quiet` — **347 ഫയലുകളിൽ ഒന്നും മാറ്റിയിട്ടില്ല**.
- **യൂണിറ്റ് ടെസ്റ്റുകൾ (`npm test`):** **`167/167`** വിജയിച്ചു (`41` സ്യൂട്ടുകൾ; `tests/purchases.test.ts` **`10/10`** — നിർബന്ധിത `₹650`/`₹50` കേസ്, 3 ഫ്രെയിറ്റ് മോഡുകൾ, `5000/2500/2500 + 1000` ആനുപാതിക ഉദാഹരണം, `3334/3333/3333` റൗണ്ടിംഗ്, 50-വരി ബിൽ, ഡ്യൂപ്ലിക്കേറ്റ് ബിൽ, zero-cost സ്ഥിരീകരണം, ഡ്രാഫ്റ്റ് CRUD, തിരച്ചിൽ/RBAC).
- **ടൈപ്പ്‌ചെക്കും പ്രൊഡക്ഷൻ ബിൽഡും (`npm run build`):** വിജയിച്ചു (`main-BqMZYc49.js`: `492.11 kB` raw / `126.27 kB` gzip).
- **Playwright E2E (`tests/suppliers.spec.ts`, `tests/supplier-details.spec.ts`, `tests/purchases.spec.ts`):** **`10/10`** വിജയിച്ചു (`23.8s`). `320`, `360`, `390`, `430`, `768`, `1440px` എന്നീ 6 വ്യൂപോയിന്റുകളിലും `0px` ഓവർഫ്ലോ, Supplier Details-ൽ നിന്നുള്ള പ്രീ-സെലക്ടഡ് എൻട്രി, `₹700`/`₹650`/`₹50` റിവ്യൂ, ലെഡ്ജർ മാറ്റമില്ലായ്മ, ഡ്യൂപ്ലിക്കേറ്റ് ബിൽ തടയൽ, ഡ്രാഫ്റ്റ് സംഭരണം (`data:image` ഇല്ലാതെ), അൺസേവ്ഡ് ഗാർഡ്, Employee നിയന്ത്രണം എന്നിവ സ്ഥിരീകരിച്ചു.

## 7. പരിഹരിക്കാനുള്ള ബിസിനസ് തീരുമാനങ്ങൾ

- ഫ്രെയിറ്റ് ആനുപാതിക വിഭജന നയം (വില അടിസ്ഥാനമാക്കിയ വിഭജനം vs തൂക്കം/എണ്ണം) ഉടമയുടെ അന്തിമ സ്ഥിരീകരണം ബാക്കി.
- ഫ്രീ/₹0 ഉൽപ്പന്നങ്ങളുടെ ലാൻഡഡ് കോസ്റ്റ് കൈകാര്യം ചെയ്യൽ നയം.
- യഥാർഥ Android ഉപകരണത്തിലെ കീബോർഡ്/ക്യാമറ പരിശോധനയും `npm run test:ui` ഹോസ്റ്റ് പരിശോധനയും പ്രധാന മെർജ് സമയത്ത് നടത്തണം.

---

## 8. Phase 11.4 — Goods Receipt, പേയ്മെന്റുകൾ & പർച്ചേസ് മാനേജ്മെന്റ്

- **പുതിയ ഘടകങ്ങൾ:** `PurchasesPage.tsx` (5 ടാബുകൾ, ഫിൽറ്ററുകൾ, മൊബൈൽ കാർഡുകൾ, ഡെസ്ക്ടോപ്പ് ടേബിൾ), `PostedPurchaseDetailsModal.tsx` (Sections A–F), `GoodsReceiptSheet.tsx` (ഭാഗിക/പൂർണ്ണ GRN, shortage മുന്നറിയിപ്പ്, manual സ്റ്റാറ്റസ് സംരക്ഷണം), `RecordSupplierPaymentSheet.tsx` (no-overpayment + oldest-first / manual അലോക്കേഷൻ), `RecordCarrierPaymentSheet.tsx` (വേറിട്ട എക്സ്റ്റേണൽ കാരിയർ പേയ്മെന്റ്).
- **കണക്കുകൂട്ടൽ & സ്റ്റോർ:** `weightedAverageCost.ts` (`10×60 + 20×90 = 30×80`, `null` അറിയാത്ത ചെലവ് `0` ആക്കില്ല, നെഗറ്റീവ് സ്റ്റോക്ക് റിവ്യൂ ഫ്ലാഗ്), `paymentAllocation.ts`, `purchaseLedgerStore.ts` (`aparts.preview.phase11.tx.v1`, `operationId` idempotency, അറ്റോമിക് commit, ഓഡിറ്റ് ലോഗ്).
- **പരിശോധനാ ഫലങ്ങൾ:**
  - `npm test`: **`175/175`** വിജയിച്ചു (`tests/phase114.test.ts` **`8/8`** — 8 നിർബന്ധിത ടെസ്റ്റ് കേസുകളും ഉൾപ്പെടെ).
  - `npm run build`: വിജയിച്ചു (`main-CC0EXJ-F.js`: `492.11 kB` raw / `126.27 kB` gzip).
  - Playwright E2E (`suppliers`, `supplier-details`, `purchases`, `phase114`): **`12/12`** വിജയിച്ചു (`24.0s`); 6 വ്യൂപോയിന്റുകളിലും (`320`–`1440px`) `0px` ഓവർഫ്ലോ.
  - `sha256sum -c`: **347 ബേസ്‌ലൈൻ ഫയലുകളിൽ ഒന്നും മാറ്റിയിട്ടില്ല**.
  - സമ്പൂർണ്ണ സംയോജന ഗൈഡ്: [`docs/PHASE_11_INTEGRATION.md`](PHASE_11_INTEGRATION.md).
