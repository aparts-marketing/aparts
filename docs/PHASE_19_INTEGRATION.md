# Codex Integration Guide — Phase 19 (Settings, Print, Help & About)

## 1. Reusable Entry Components

Import directly from `src/settings`:

- **`/settings`:** `<SettingsApp role={role} settings={settings} onSaveSection={...} onResetSection={...} callbacks={...} />`
- **`/help`:** `<HelpSupportView />`
- **`/about`:** `<AboutApartsView onCopyNotice={...} />`
- **Profile hook:** `<PersonalProfileView role={role} />`
- **Print preview hook:** `<PrinterSettingsEditor value={...} shopProfile={...} billing={...} onChange={...} />`

## 2. Callbacks to Connect

```ts
callbacks={{
  onOpenBilling: () => navigate("/billing"),           // Phase 12
  onOpenStaffManagement: () => navigate("/staff"),     // Phase 17
  onOpenActivityHistory: () => navigate("/activity"),  // Phase 18
  onOpenOfflineSync: () => navigate("/sync"),          // Phase 20
  onOpenBackupRestore: () => navigate("/backup"),      // Phase 21
}}
```

## 3. Storage & Business Safety

- When migrating off `aparts.settings.preview.v1`, map Inventory defaults cleanly to `aparts.inventory.viewMode` and `aparts.inventory.priceDisplayMode` without overwriting existing product-specific thresholds.
- Never allow billing setting updates to renumber or modify historical invoice snapshots.
- Never store UPI PINs, banking passwords, auth tokens, or secrets inside settings storage.
- Do **not** link `settings-preview.html` or `src/settings/preview.tsx` (demo role switcher) into normal app navigation.
- Hardware printing (Bluetooth/USB/ESC-POS silent print) requires native/WebBluetooth/backend work; keep standard `window.print()` with `src/settings/print.css` until then.
