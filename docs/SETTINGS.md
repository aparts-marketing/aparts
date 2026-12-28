# Settings, Print, Help & About Module (`src/settings/`)

Isolated, mobile-first **Business Settings & Application Preferences** (Phase 19.1) and **Printer Settings, Invoice Customization, Personal Profile, Help & Support, About & Diagnostics** (Phase 19.2) built against `champspprt/aparts` `main` (`80760a0`).

## 1. Files

- `settings-preview.html` — isolated Vite preview (`/settings-preview.html`)
- `src/settings/types.ts` — typed `AppSettings`, `PrinterSettings`, callbacks
- `src/settings/settingsRules.ts` — defaults, nav catalog, UPI/phone/PIN/GSTIN/prefix validators, changed-field diff helper
- `src/settings/settingsRepository.ts` — isolated `localStorage` repo (`aparts.settings.preview.v1`)
- `src/settings/SettingsControls.tsx` — reusable compact toggle, field, input, select primitives
- `src/settings/SettingsSectionScreens.tsx` — Shop Profile, Billing & Invoice, Inventory, Payments, Appearance, Notifications, Privacy & Security
- `src/settings/PrinterAndInvoiceView.tsx` — Print Settings (58mm/80mm/A4), live switchable sample invoice preview, Test Print (`window.print()`)
- `src/settings/print.css` — browser-compatible `@media print` CSS for thermal 58mm, 80mm, and A4
- `src/settings/helpContent.ts` — 17 offline-friendly English guides + 5 FAQs (zero invented contact info)
- `src/settings/HelpAndAboutViews.tsx` — `PersonalProfileView`, `HelpSupportView`, `AboutApartsView` (safe diagnostics + Copy)
- `src/settings/SettingsApp.tsx` — searchable Settings Home, separate detail views, dirty-only sticky Save bar, discard & reset confirms
- `src/settings/preview.tsx`, `src/settings/index.ts`
- `tests/settings.test.ts` — targeted unit tests

## 2. Storage Key & Defaults

| Key | Scope | Purpose |
| --- | --- | --- |
| `aparts.settings.preview.v1` | Preview only | Isolated JSON settings (never overwrites `aparts.inventory.viewMode`, `aparts.inventory.priceDisplayMode`, or Home privacy keys) |

Default highlights: `businessName: "APARTS Marketing"`, `state: "Kerala"`, `invoicePrefix: "INV"`, `paperSize: "thermal_80mm"`, `defaultViewMode: "list"`, `defaultPriceDisplayMode: "both"`, `defaultLowStockThreshold: 5`, `defaultMethod: "cash"`, `theme: "light"`, `density: "compact"`.

## 3. Unavailable / Pending Features

- **Direct Bluetooth/USB thermal pairing & silent printing:** Browser Print dialog only.
- **Notifications (SMS, email, WhatsApp, push):** UI preferences only.
- **Authentication, screen lock, session timeout:** Backend integration pending.
- **Cloud sync & automated backup:** Integration callbacks prepared for Phases 20–21.
