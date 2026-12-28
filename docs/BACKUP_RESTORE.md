# Backup & Restore Module (Phase 21.1)

Isolated frontend module located in `src/backup/` with standalone preview `/backup-preview.html`.

## Implemented in Phase 21.1
- **Backup Center (`BackupCenterPage.tsx`):** Shows last backup timestamp, status, estimated size, total available records, optional unsynced records count, `Create Backup`, disabled `Restore Backup (Phase 21.2)`, and local backup metadata history (`aparts.backup.history.v1`).
- **Backup Selection (`BackupModuleSelector.tsx`):** Supports **Full Backup** and **Custom Backup** across:
  - Products & Categories
  - Inventory & Stock Movements
  - Customers & Credit Payments
  - Suppliers & Purchases
  - Sales & Returns
  - Damaged Stock
  - Shop Settings (non-sensitive metadata only)
  - Activity History
  - Pending Sync Operations (optional `BackupPendingSyncAdapter` — marked `Unavailable` when not connected)
- **JSON Export (`backupExportService.ts`):**
  - Generates real downloadable files named `APARTS_Backup_YYYY-MM-DD_HH-mm-ss.json`.
  - Includes `backupId`, `appVersion`, `schemaVersion`, `createdAt`, `selectedModules`, `recordCounts`, `totalRecords`, `warning`, and `records`.
  - Recursively strips sensitive keys (`password`, `pin`, `token`, `secret`, `api_key`, `session`, `credential`, `cookie`, `authorization`).
  - Displays export progress, success, and error states without mutating any business data.

## Implemented in Phase 21.2
- **Import Backup (`RestoreBackupFlow.tsx`):** Enabled `Restore Backup` button with step-by-step mobile-first flow (`Select → Validate → Preview → Confirm → Result`), supporting mobile file picker and desktop drag-and-drop.
- **Validation (`backupRestoreService.ts`):** Enforces 10 MB file cap, valid JSON, APARTS `backupId` & schema version (`1.0.0`), required fields, record count matching, duplicate ID checks, unsafe key rejection (`__proto__`, `constructor`, `prototype`), unsupported module warnings, and cross-module SKU reference warnings.
- **Restore Preview & Options:** Shows backup date, app version, new/conflicting records per module, and enforces dependency warnings (`inventory_stock` / `damaged_stock` → `products_categories`). Supports **Merge** (default) / **Replace Selected**, and conflict handling (**Keep Existing** default / **Use Backup Data** / **Skip**).
- **Safe Isolated Restore:** Saves a pre-restore recovery snapshot (`aparts.backup.preRestoreSnapshot.v1`) and commits atomically into isolated demo storage (`aparts.backup.restoredDemo.v1`). Live business repositories and Dexie DB are never mutated.

## Implemented in Phase 21.3
- **Backup History (`BackupHistoryPanel`):** Persistent metadata log supporting filtering by operation (`Export` / `Import` / `Restore` / `Recovery`) and status (`Success` / `Failed`), View Details dialog, and re-download **only** when the actual JSON payload exists locally.
- **Recovery Center (`RecoveryCenterPanel`):** Lists pre-restore snapshots with date, size, and record count; supports preview, confirmed atomic rollback inside isolated demo storage, and confirmed individual snapshot deletion (never clears unrelated storage).
- **Backup Reminders (`BackupRemindersAndStorage`):** In-app only reminder preferences (Enable/Disable, Daily/Weekly/Monthly, last successful, next recommended, overdue warning). No automatic background, scheduled, or cloud backups.
- **Storage Management:** Real `navigator.storage.estimate()` usage/availability, local snapshot byte size, and low-storage warnings.

## Limitations & Security Notice
- Exported JSON files are **not encrypted** and may contain sensitive business data.
- Restore & rollback write only to isolated demo storage; live Dexie DB restore and cloud backup require future backend/integration work.
- Shared routing, `App.tsx`, navigation, and database schemas were not modified.
