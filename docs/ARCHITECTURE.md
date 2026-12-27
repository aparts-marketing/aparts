# നിലവിലെ ഘടന

React, TypeScript, Vite, Tailwind CSS എന്നിവയാണ് അടിസ്ഥാനം. ഫോണ്ട്, ഐക്കൺ, സാമ്പിൾ ചിത്രങ്ങൾ എന്നിവ ആപ്പിനൊപ്പം വിതരണം ചെയ്യുന്നു. പുറത്തെ സേവനം ആവശ്യമില്ല.

| ഫയൽ | ചുമതല |
| --- | --- |
| src/main.tsx | ആപ്പ് നാവിഗേഷൻ, Dexie ഇടപാടുകൾ, ഡെമോ പുനഃസ്ഥാപിക്കൽ |
| src/model.ts | സാമ്പിൾ ഉൽപ്പന്നങ്ങൾ, കണക്കുകൾ, സ്റ്റോക്ക് മാറ്റങ്ങൾ, ബിൽ പൂർത്തിയാക്കൽ |
| src/Inventory.tsx, src/Product.tsx | പട്ടിക, ഫോം, ഫോട്ടോ ചുരുക്കൽ, സ്റ്റോക്ക് തിരുത്തൽ |
| src/Billing.tsx | ഡ്രാഫ്റ്റ്, മുന്നറിയിപ്പ്, രസീത്, വിൽപ്പന ചരിത്രം |
| src/ui.tsx, src/style.css | പൊതുവായ ഫോം നിയന്ത്രണങ്ങൾ, ഡയലോഗുകൾ, സ്ക്രീൻ വലുപ്പമനുസരിച്ചുള്ള രൂപകൽപ്പന |
| src/design-system/ | Phase 01 ഡിസൈൻ ടോക്കണുകൾ (`tokens.css`), അടിസ്ഥാന ഘടകങ്ങൾ, `/design-system.html` പ്രിവ്യൂ |
| src/logo-concepts/ | Phase 02.1 റഫറൻസ് SVG ലോഗോ മാതൃകകളും `/logo-concepts.html` താരതമ്യ പേജും |
| src/brand/ | Phase 02.2–02.3 അന്തിമ Option 03 ലോഗോ (`BrandLogo`, `BrandIcon`, `ApartsLogo`), `/logo-final.html`, `/branding.html` |
| public/branding/ | കയറ്റുമതി ചെയ്ത SVG/PNG ലോഗോകൾ, ആപ്പ് ഐക്കണുകൾ (`192`, `512`), `favicon.svg`, `favicon-32.png` |
| src/layout/ | Phase 03.1–03.5 ആപ്പ് ഷെൽ (`AppLayout`, `AppHeader`, `HeaderActions`, `Overlay`, `MainContent`, `BottomNavigation`, `MobileBottomNav`, `DesktopSidebar`, `DesktopSidebarNav`, `PageContainer`), `/layout.html` പ്രിവ്യൂ |
| src/more/ | Phase 03.4 `More` മെനു (`MorePage`, `MenuSection`, `MenuItem`, `FeaturePlaceholder`, റൂട്ട് പാത്തുകൾ ഉള്ള റോൾ-അധിഷ്ഠിത `menuConfig.ts`) |
| src/app/ | Phase 03.6–06.4 React Router ആപ്പ് (`App`, `AppShell` — എല്ലാ പേജുകളിലും ഗ്ലോബൽ സെർച്ച് + `Ctrl+K`/`Cmd+K`, `routes.ts` — പ്രധാന/സെക്കൻഡറി റൂട്ടുകൾ + `/inventory/new`, `/inventory/:sku`, `/purchases/new`, `/transactions`, `useScrollRestoration.ts`, `PrimaryPlaceholderPage`, `ProductDetailPlaceholderPage`, `TransactionHistoryPlaceholderPage`, `MoreRoutePage`, `SecondaryFeaturePage`, `NotFoundPage`) |
| src/home/ | Phase 04.1–04.6 ഹോം സ്ക്രീൻ (`HomePage`, `WelcomeSection`, `HomeSection`, `SectionHeader`, `QuickActions`, `TodaySalesSummary`, `LowStockAlerts`, `RecentTransactions`, `TransactionDetailsSheet`, `HomeSkeletons.tsx`, `SectionErrorState.tsx`, `SectionErrorBoundary.tsx`, `useFinancialPrivacy.ts`, ബിസിനസ് ലോജിക്കുകൾ, ഒറ്റപ്പെട്ട മാതൃകാ ഡാറ്റാ ഫയലുകൾ) |
| src/inventory/ | Phase 05.1–06.4 ഇൻവെന്ററി പേജ്, ലിസ്റ്റ്/ഗ്രിഡ് കാർഡുകൾ, വില ദൃശ്യത, സ്റ്റോക്ക് പ്രദർശനം, ക്വിക്ക് ആക്ഷനുകൾ, സ്ഥിരമായ വ്യൂ സ്വിച്ചിങ്, വെർച്വലൈസേഷൻ, സ്മാർട്ട്/ഫസി തിരയൽ, വിപുലമായ ഫിൽറ്ററുകൾ, സോർട്ടിങ് & ഗ്ലോബൽ സെർച്ച് (`InventoryPage`, `productSortEngine.ts`, `useInventorySort.ts`, `InventorySortControl.tsx`, `ProductSortSheet.tsx`, `GlobalProductSearch.tsx`, `GlobalSearchOverlay.tsx`, `GlobalSearchResultRow.tsx`, `ProductQuickPreview.tsx`, `useGlobalProductSearch.ts`, `productFilterEngine.ts`, `useInventoryFilters.ts`, `InventoryFilterSheet.tsx`, `FilterSection.tsx`, `FilterOption.tsx`, `FilterChip.tsx`, `ActiveFilterChips.tsx`, `SearchableFilterList.tsx`, `DynamicAttributeFilter.tsx`, `StockStatusFilter.tsx`, `productSearch.ts`, `fuzzyProductSearch.ts`, `useProductSearch.ts`, `searchHighlight.tsx`, `SearchSuggestion.tsx`, `SearchEmptyState.tsx`, `recentSearches.ts`, `useRecentSearches.ts`, `RecentSearchPanel.tsx`, `RecentSearchItem.tsx`, `VirtualProductList.tsx`, `VirtualProductGrid.tsx`, `useInventoryVirtualizer.ts`, `OptimizedProductImage.tsx`, `productImageCache.ts`, `InventoryHeader`, `ProductSearchBar`, `InventoryFilterButton`, `CategoryChips`, `ProductListToolbar`, `InventoryViewSwitcher.tsx`, `InventoryPreferences.ts`, `useInventoryViewMode.ts`, `useInventoryScrollRestoration.ts`, `PriceDisplaySelector`, `PriceDisplaySheet`, `PriceVisibilityProvider`, `priceVisibility.ts`, `ProductContentArea`, `ProductListCard`, `ProductGrid`, `ProductGridCard`, `ProductName`, `ProductPriceDisplay`, `ProductCardActions`, `StockStatusFormatter.ts`, `StockStatusIndicator.tsx`, `ProductStockBadge.tsx`, `StockInformationSheet.tsx`, `useStockInfoSheet.ts`, `productQuickActions.ts`, `ProductActionItem.tsx`, `ProductActionSheet.tsx`, `ProductActionMenu.tsx`, `ArchiveProductConfirmation.tsx`, `ProductQuickActions.tsx`, `productDisplay.ts`, `InventoryEmptyState`, `inventoryData.ts`; dev-only: `devLargeDataset.ts`, `InventoryPerfPage.tsx`) |
| src/image-viewer/ | Phase 05.4 ഫുൾ-സ്ക്രീൻ ചിത്ര വ്യൂവർ (`ProductImageViewer`, `ZoomableImage`, `ImageThumbnailStrip`, `ImageViewerToolbar`, `ImageLoadingState`, `useProductImageViewer`, `photoViewer.ts`, `productPhotoFixtures.ts`) |
| public/sample-photos/ | `public/parts.png`-ൽ നിന്നുള്ള ഒരേ സ്പെയർ പാർട്ടിന്റെ മൾട്ടി-വ്യൂ & പോർട്രെയിറ്റ്/ലാൻഡ്‌സ്‌കേപ്പ്/സ്ക്വയർ പ്രിവ്യൂ ചിത്രങ്ങൾ (വ്യൂവർ തുറക്കുമ്പോൾ മാത്രം ലോഡ് ചെയ്യുന്നു) |
| public/_redirects | Cloudflare Pages SPA റൂട്ടിങ് ഫാൾബാക്ക് (`/* /index.html 200`) |
| prototype.html | പഴയ v0.1 Dexie പ്രോട്ടോടൈപ്പിന്റെ (`src/main.tsx`) സംരക്ഷിച്ച എൻട്രി പോയിന്റ് |

ഡ്രാഫ്റ്റ് തിരുത്തലുകൾ ക്രമമായി എഴുതുന്നു. ഉൽപ്പന്നവും വിൽപ്പനയും സംഭരിക്കാൻ കഴിഞ്ഞാൽ മാത്രം വിജയസൂചന നൽകും. ഫയൽ സംഭരണം, സിങ്ക്, സർവർ ഇടപാടുകൾ എന്നിവയ്ക്കുള്ള ഭാവി രൂപരേഖ [ആസൂത്രണ രേഖയിൽ](Requirements.md) ഉണ്ട്.
