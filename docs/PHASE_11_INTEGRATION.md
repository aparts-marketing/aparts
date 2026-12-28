# APARTS Phase 11 — സപ്ലയേഴ്സ് & പർച്ചേസസ് സംയോജന മാർഗ്ഗരേഖ (Phases 11.1–11.4)

> **കുറിപ്പ്:** Phases 11.1 മുതൽ 11.4 വരെയുള്ള മുഴുവൻ ഫ്രണ്ട്എൻഡ് വികസനവും മറ്റ് സമാന്തര സെഷനുകളെ ബാധിക്കാതെ `src/suppliers/`, `src/purchases/`, `suppliers-preview.html`, `docs/`, `tests/` എന്നിവയിൽ മാത്രം നിർമ്മിച്ചതാണ്. **347 ബേസ്‌ലൈൻ ഫയലുകളൊന്നും മാറ്റിയിട്ടില്ല.**

---

## 1. നിലവിലെ പ്രിവ്യൂ പെരുമാറ്റം vs ഭാവി പ്രൊഡക്ഷൻ സംയോജനം

| ഘടകം                                                       | നിലവിലെ പ്രിവ്യൂ (Isolated Preview)                                           | ഭാവി പ്രൊഡക്ഷൻ (Main App + Backend)                           |
| ---------------------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------- |
| സപ്ലയർ കോൺടാക്റ്റുകൾ                                           | `localStorage` കീ `aparts.preview.suppliers.v1`                            | `src/data/apartsDb.ts` → `parties` + `suppliers` പട്ടികകൾ    |
| പർച്ചേസ് ഡ്രാഫ്റ്റുകൾ                                            | `localStorage` കീ `aparts.preview.purchaseDrafts.v1` (`Base64` ചിത്രങ്ങളില്ല) | Dexie `purchaseDrafts` പട്ടിക (ഫോട്ടോകൾ `Blob` ആയി)           |
| പോസ്റ്റ് ചെയ്ത പർച്ചേസ്, GRN, പേയ്മെന്റുകൾ, സ്റ്റോക്ക് മൂവ്‌മെന്റുകൾ, ഓഡിറ്റ് | `localStorage` കീ `aparts.preview.phase11.tx.v1` (`PurchaseLedgerStore`)   | അറ്റോമിക് Dexie ഇടപാടുകൾ + സെർവർ API / സിങ്ക്                    |
| ഇൻലൈൻ പ്രൊഡക്റ്റ് നിർമ്മാണം                                     | `InlineNewProductModal` (മെമ്മറി + `blob:` URL മാത്രം)                       | `src/data/productRepository.ts` → `createProduct` ട്രാൻസാക്ഷൻ |
| RBAC അനുമതികൾ                                               | ക്ലയന്റ്-തല സിമുലേഷൻ (`Owner` / `Employee` ടോഗിൾ)                              | സെർവർ API + സിങ്ക് ലെയർ നിർബന്ധിത പരിശോധന                      |

---

## 2. പ്രധാന മൊഡ്യൂൾ ഘടന

```text
suppliers-preview.html                 # ഒറ്റപ്പെട്ട Vite ഡെവ് പ്രിവ്യൂ എൻട്രി
src/suppliers/
  SuppliersPage.tsx                    # Phase 11.1 — സപ്ലയർ ഡയറക്ടറി, തിരച്ചിൽ, ഫിൽറ്റർ, സോർട്ട്
  preview.tsx                          # ഹാഷ് റൂട്ടർ (Suppliers, Details, Purchases, New Purchase)
  index.ts
  types/supplier.ts
  data/
    sampleSuppliers.ts                 # 15 സാങ്കൽപ്പിക സപ്ലയർ കോൺടാക്റ്റുകൾ
    sampleSupplierFinancials.ts        # കണക്കുകൂട്ടൽ ബ്രിഡ്ജ്
    sampleSupplierTransactions.ts      # 26 ബില്ലുകൾ, 18 സപ്ലയർ പേയ്മെന്റുകൾ, 4 കാരിയർ പേയ്മെന്റുകൾ
  services/supplierRepository.ts       # MockSupplierRepository (PurchaseLedgerStore-മായി ബന്ധിപ്പിച്ചത്)
  hooks/useSuppliers.ts
  utils/ (validation, formatting, query, ledger)
  components/ (Card, Table, Form, QuickView, Archive, Details, Tabs, Breakdown, etc.)

src/purchases/
  NewPurchasePage.tsx                  # Phase 11.3 — പുതിയ പർച്ചേസ് എൻട്രി, ഡ്രാഫ്റ്റുകൾ, റിവ്യൂ & കൺഫേം
  index.ts
  types/ (purchase.ts, phase114.ts)
  data/purchaseProductCatalog.ts       # sampleInventoryProducts + ProductSearchEngine ബ്രിഡ്ജ്
  services/
    purchaseDraftRepository.ts         # ഒറ്റപ്പെട്ട ഡ്രാഫ്റ്റ് സ്റ്റോർ
    purchaseLedgerStore.ts             # ഏകീകൃത അറ്റോമിക് മോക്ക് ഇടപാട് സ്റ്റോർ
  utils/
    purchaseCalculations.ts            # BigInt Hamilton ആനുപാതിക ഫ്രെയിറ്റ് വിഭജനം
    purchaseValidation.ts              # ഡ്യൂപ്ലിക്കേറ്റ് ബിൽ, zero-cost, വാലിഡേഷൻ
    weightedAverageCost.ts             # moving weighted average & ഭാഗിക GRN ബാലൻസ്
    paymentAllocation.ts               # oldest-first നിർദ്ദേശം & no-overpayment നിയമം
  components/
    PurchasesPage.tsx                  # Phase 11.4 — പർച്ചേസ് മാനേജ്മെന്റ് (5 ടാബുകൾ)
    PostedPurchaseDetailsModal.tsx     # Sections A–F സമ്പൂർണ്ണ പർച്ചേസ് വിശദാംശങ്ങൾ
    GoodsReceiptSheet.tsx              # ഭാഗിക / പൂർണ്ണ Goods Receipt
    RecordSupplierPaymentSheet.tsx     # സപ്ലയർ പേയ്മെന്റ് & മൾട്ടി-ബിൽ അലോക്കേഷൻ
    RecordCarrierPaymentSheet.tsx      # വേറിട്ട എക്സ്റ്റേണൽ കാരിയർ പേയ്മെന്റ്
    SupplierSelectorSheet.tsx          # ഇൻലൈൻ + Add New Supplier
    ProductPickerSheet.tsx             # മൾട്ടി-സെലക്ട് ഉൽപ്പന്ന തിരച്ചിൽ
    InlineNewProductModal.tsx          # ഇൻലൈൻ + Create New Product
    PurchaseItemCard.tsx, CostBreakdownSection.tsx, PurchaseSummaryCard.tsx,
    PurchaseDraftsSheet.tsx, PurchaseReviewView.tsx

tests/
  suppliers.test.ts, suppliers.spec.ts
  supplier-details.test.ts, supplier-details.spec.ts
  purchases.test.ts, purchases.spec.ts
  phase114.test.ts, phase114.spec.ts

docs/
  SUPPLIERS.md
  PURCHASES.md
  PHASE_11_INTEGRATION.md
```

---

## 3. പ്രധാന ആപ്പിലേക്ക് സംയോജിപ്പിക്കാൻ വേണ്ട മാറ്റങ്ങൾ

### A. റൂട്ടുകളും നാവിഗേഷനും (`src/app/routes.ts`, `src/app/App.tsx`, `src/more/menuConfig.ts`)

- `/suppliers` → `<SuppliersPage />`
- `/suppliers/:supplierId` → `<SupplierDetailsPage />`
- `/purchases` → `<PurchasesPage />`
- `/purchases/new` (`?supplier=` / `?draft=`) → `<NewPurchasePage />`
- `More` മെനുവിൽ `Suppliers`, `Purchases` ഇനങ്ങൾ `allowedRoles: ["owner"]` ആയി ചേർക്കുക.

### B. ഡാറ്റാബേസ് പട്ടികകളും മൈഗ്രേഷനും (`src/data/apartsDb.ts`)

നിലവിലുള്ള `v2` ഡാറ്റാബേസ് ഡാറ്റ നഷ്ടപ്പെടുത്താതെ `v3` നോൺ-ഡിസ്ട്രക്റ്റീവ് മൈഗ്രേഷനിൽ ചേർക്കേണ്ട പട്ടികകൾ:

1. `parties` (`id`, `name`, `phoneKey`, `location`, `createdAt`)
2. `suppliers` (`id`, `partyId`, `archived`, `contactPerson`, `alternativePhone`, `district`, `state`, `pinCode`, `address`, `email`, `notes`)
3. `purchaseDrafts` (`id`, `internalRef`, `status`, `supplierId`, `billNumber`, `billDate`, `updatedAt`)
4. `purchases` (`id`, `operationId`, `supplierId`, `billRef`, `billDate`, `documentStatus`, `postedAt`) — കോമ്പോസിറ്റ് ഡ്യൂപ്ലിക്കേറ്റ് ഇൻഡക്സ് `[supplierId+normalizedBillRef+billDate]`
5. `goodsReceipts` (`id`, `operationId`, `purchaseId`, `receiptDate`)
6. `stockMovements` (`id`, `operationId`, `productSku`, `purchaseId`, `receiptId`, `timestamp`)
7. `productCostHistory` (`id`, `productSku`, `purchaseId`, `receiptId`, `timestamp`)
8. `supplierPayments` (`id`, `operationId`, `supplierId`, `paymentDate`)
9. `carrierPayments` (`id`, `operationId`, `purchaseId`, `paymentDate`)
10. `auditLog` (`id`, `operationId`, `action`, `timestamp`)

### C. ബിസിനസ് / അക്കൗണ്ടിംഗ് നിയമങ്ങൾ

- **അവസ്ഥാ വേർതിരിവ്:** `Document Status`, `Goods Receipt Status`, `Payment Status` എന്നിവ സ്വതന്ത്രമാണ്.
- **ഫ്രെയിറ്റ് വേർതിരിവ്:** സപ്ലയർക്ക് നൽകാനുള്ള ഫ്രെയിറ്റ് മാത്രം `Supplier Payable`-ൽ ചേർക്കും; എക്സ്റ്റേണൽ കാരിയർ ഫ്രെയിറ്റ് വേറിട്ട `Carrier Payable` ആണ് (ഒരിക്കലും സപ്ലയർ കുടിശ്ശികയിൽ ചേർക്കുകയോ കാരിയർ പേയ്മെന്റ് സപ്ലയർ കുടിശ്ശിക കുറയ്ക്കുകയോ ചെയ്യില്ല).
- **ഫ്രെയിറ്റ് ആനുപാതിക വിഭജനം (`allocateFreightProportionally`):** `BigInt` Hamilton largest-remainder രീതി; ഭാഗിക GRN-ൽ അവസാന രസീതിൽ ബാക്കി പൈസ കൃത്യമായി പൊരുത്തപ്പെടുത്തുന്നു.
- **Moving Weighted Average Cost (`computeMovingWeightedAverageCost`):** `10 × ₹60 + 20 × ₹90 = 30 × ₹80`; അറിയാത്ത ചരിത്രച്ചെലവ് (`null`) ഒരിക്കലും `0` ആക്കില്ല; നെഗറ്റീവ് സ്റ്റോക്ക് `needsValuationReview` ഫ്ലാഗ് ചെയ്യും; മാനുവൽ സ്റ്റോക്ക് ഉൽപ്പന്നങ്ങൾക്ക് എണ്ണം അനുമാനിക്കില്ല; വിൽപ്പന വിലകൾ സ്വയമേ മാറ്റില്ല.
- **പേയ്മെന്റ് അലോക്കേഷൻ:** `sum(allocations) === paymentAmount`, ഓവർപേയ്മെന്റുകൾ തടയുന്നു, ആർക്കൈവ് ചെയ്ത സപ്ലയർമാരുടെ കുടിശ്ശിക അടയ്ക്കാൻ അനുവദിക്കുന്നു.
- **ഇരട്ട പോസ്റ്റിംഗ് സുരക്ഷ:** എല്ലാ write പ്രവർത്തനങ്ങൾക്കും `operationId` idempotency നിർബന്ധമാണ്.

---

## 4. അനുമതികൾ (Permissions)

- **Owner മാത്രം:** പർച്ചേസ് സ്ഥിരീകരണം, വാങ്ങൽ വിലകൾ, വെയ്റ്റഡ് ആവറേജ് ചെലവുകൾ, സപ്ലയർ/കാരിയർ പേയ്മെന്റുകൾ, സാമ്പത്തിക ബാലൻസുകൾ, ലെഡ്ജർ, ഇടപാട് ചരിത്രം.
- **Employee:** എല്ലാ സാമ്പത്തിക ടാബുകളും തുകകളും (`₹`) ഡാറ്റാ തലത്തിലും UI തലത്തിലും തടഞ്ഞിരിക്കുന്നു. പ്രൊഡക്ഷനിൽ സെർവർ API / Firestore നിയമങ്ങളിൽ നിർബന്ധമായും നടപ്പാക്കണം.

---

## 5. പരിഹരിക്കാനുള്ള ബിസിനസ് തീരുമാനങ്ങൾ

1. സപ്ലയർ ഫോമിലെ കുറഞ്ഞ നിർബന്ധിത ഫീൽഡുകളുടെ (`Name`, `Phone`, `Location`) അന്തിമ സ്ഥിരീകരണം.
2. ഫ്രെയിറ്റ് വിഭജന നയം (വില അനുപാതം vs തൂക്കം/എണ്ണം).
3. അമിതമായി എത്തുന്ന സാധനങ്ങളുടെ (excess goods) നയം.
4. സ്ഥിരമായ ഷോർട്ടേജ് സെറ്റിൽമെന്റ് / ക്രെഡിറ്റ് നോട്ട് നയം.
5. സപ്ലയർ അഡ്വാൻസ് / ഓവർപേയ്മെന്റ്, പോസ്റ്റ് ചെയ്ത ബില്ലുകളുടെ തിരുത്തൽ / റിവേഴ്സൽ നയങ്ങൾ.
6. GST ബില്ലിംഗ്, ബിൽ ഫോട്ടോ അപ്‌ലോഡ്, Employee-യുടെ വായിക്കാനുള്ള അനുമതികൾ.

---

## 6. അറിയപ്പെടുന്ന പരിമിതികളും പരിശോധനാ ഫലങ്ങളും

- പ്രിവ്യൂ `localStorage`-ൽ ആണ്; ബ്രൗസർ ക്ലിയർ ചെയ്താൽ സാമ്പിൾ ഡാറ്റ വീണ്ടും സീഡ് ചെയ്യും.
- `Copy Phone Number` ബ്രൗസർ ക്ലിപ്പ്ബോർഡ് അനുമതിയെ ആശ്രയിക്കും.
- യഥാർഥ Android ഉപകരണത്തിലെ സോഫ്റ്റ് കീബോർഡ്/ക്യാമറ പരിശോധന മെർജ് സമയത്ത് നടത്തണം.
- **ZIP പാക്കേജ്:** `aparts-phase-11-suppliers-purchases.zip` (പുതുതായി സൃഷ്ടിച്ചതും മാറ്റിയതുമായ മൊഡ്യൂൾ ഫയലുകൾ, ടെസ്റ്റുകൾ, പ്രിവ്യൂ, ഡോക്യുമെന്റേഷൻ മാത്രം; `node_modules`, `dist`, `.git`, താൽക്കാലിക ടെസ്റ്റ് ഫയലുകൾ ഒഴിവാക്കി).

## പ്രധാന ആപ്പിൽ ചേർത്ത മാറ്റങ്ങൾ

Phase 14 ഉൾപ്പെട്ട പതിപ്പിൽ `/suppliers`, `/purchases`, `/purchases/new` തുറക്കാം. സപ്ലയർ വിവരങ്ങൾക്ക് `/suppliers?supplier=sup-010&tab=overview` മാതൃകയിൽ ലിങ്ക് ഉപയോഗിക്കുന്നു. ഈ പേജുകളും പ്രത്യേക പ്രിവ്യൂവും ഒരേ സൈറ്റിൽ തുറന്നാൽ ഒരേ സാമ്പിൾ സ്റ്റോറേജ് ഉപയോഗിക്കും. പ്രധാന ആപ്പിൽ ഉടമയുടെ കാഴ്ചയും Home-ലെ തുക മറയ്ക്കാനുള്ള ക്രമീകരണവും ഉപയോഗിക്കുന്നു.

`npm run test:ui -- tests/supplier-details.spec.ts tests/phase114.spec.ts` പ്രധാന ആപ്പിലെ നാവിഗേഷൻ, സാധനങ്ങൾ സ്വീകരിക്കൽ, കടത്തുകൂലി, സപ്ലയർ ബാലൻസ് എന്നിവ പരിശോധിക്കുന്നു. പ്രത്യേക പ്രിവ്യൂവിന് ടെസ്റ്റ് സെർവർ 5194 ഉപയോഗിക്കുന്നു.
