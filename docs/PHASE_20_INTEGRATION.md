# Phase 20 Integration Guide

`src/sync/` മറ്റ് മൊഡ്യൂളുകളെ മാറ്റാതെ isolated storage & typed adapter contracts ഉപയോഗിക്കുന്നു.

## Entry Point & Reusable Components
- `SyncCenterPage` (`src/sync/index.ts`)
- `SyncStatusBadge` (`online`, `offline`, `syncing`, `pending`, `synced`, `failed`, `conflict`, `local_only`)
- `OfflineBanner` (real browser status vs server status)
- `StorageUsageCard` (`navigator.storage.estimate()`)

## Future Backend Integration Contracts
1. **`CloudSyncApiAdapter`:** `pushOperation(op)` & `pullChangesSince(cursor)` real REST/RPC API-ലേക്ക് ഘടിപ്പിക്കുക.
   - Server **unique `operationId` constraint** ഉപയോഗിച്ച് duplicate invoices/payments/stock deductions തടയുക.
   - Final invoice numbers & global SKU reservation server-ൽ assign ചെയ്യുക.
2. **IndexedDB Queue:** Production-ൽ `localStorage` keys മാറ്റി Dexie `syncQueue` + `syncHistory` tables ഉപയോഗിക്കുക (existing `aparts-prototype` DB migration വഴി).
3. **Service Worker:** Background sync / reconnect triggers യഥാർഥ SW രജിസ്റ്റർ ചെയ്ത ശേഷം മാത്രം enable ചെയ്യുക.
4. **Phase 21 Backup & Restore:** `SyncBackupHook` (`exportUnsyncedSnapshot`, `getUnsyncedCount`) ഉപയോഗിച്ച് unsynced records ഉൾപ്പെടുത്തുക.
5. **Phase 18 Activity History:** `SyncAuditEmitter` വഴി conflict resolutions & sync failures audit log-ൽ രേഖപ്പെടുത്തുക.

## Main app

More → Sync Center and Settings → Offline & Sync open the lazy-loaded `/sync` route. Browser offline status blocks simulated sync and retry. The header demo indicator remains independent of this queue.
