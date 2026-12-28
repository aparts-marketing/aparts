# Phase 21 Integration Guide — Backup & Restore

Isolated module located in `src/backup/` with standalone preview `/backup-preview.html`.

## Component Entry Points
- `BackupCenterPage` (`src/backup/index.ts`) — main tabbed UI (`Backup`, `History`, `Recovery`, `Settings`).
- `RestoreBackupFlow` — standalone 5-step import, validation & safe restore wizard.
- `BackupStatusCard`, `BackupModuleSelector`, `BackupHistoryPanel`, `RecoveryCenterPanel`, `BackupRemindersAndStorage`.

## Required Integration Callbacks / Adapters
- `pendingSyncAdapter?: BackupPendingSyncAdapter` — optional Phase 20 adapter (`getPendingCount()`, `getPendingRecords()`).
- `onBack?: () => void` — shell navigation callback.

## Backup JSON Schema (`schemaVersion: "1.0.0"`)
- `backupId` (`BKP-...`)
- `appVersion` (`0.1.0-prototype`)
- `schemaVersion` (`1.0.0`)
- `createdAt` (ISO timestamp)
- `mode` (`"full" | "custom"`)
- `selectedModules` (`BackupModuleId[]`)
- `recordCounts` (per-module declared count)
- `totalRecords`, `excludedSensitiveKeys`, `warning`
- `records` (sanitized per-module arrays)

## Isolated Storage Keys
- `aparts.backup.history.v1` — backup/restore/recovery metadata log.
- `aparts.backup.snapshots.v1` — pre-restore recovery snapshots (capped at 10).
- `aparts.backup.localPayloads.v1` — local re-download cache (capped at 3 recent exports).
- `aparts.backup.reminders.v1` — in-app reminder preferences.
- `aparts.backup.restoredDemo.v1` — isolated demo restore target.
- `aparts.backup.preRestoreSnapshot.v1` — latest pre-restore snapshot pointer.

## Supported Modules
`products_categories`, `inventory_stock`, `customers_payments`, `suppliers_purchases`, `sales_returns`, `damaged_stock`, `shop_settings`, `activity_history`, `pending_sync` (optional adapter).

## Prototype Limitations & Production Requirements
- Exported JSON files are **not encrypted**.
- Restore & rollback write only to isolated demo storage; live Dexie DB restoration must run inside an atomic Dexie transaction with server-side validation and authentication.
- Reminders are **in-app only** (no background/scheduled/cloud backups).
- The main app mounts /backup from More and Settings. BackupRoutePage reads unsynced Phase 20 demo operations. Restore never writes to the sync queue.
