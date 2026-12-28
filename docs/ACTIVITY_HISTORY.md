# Activity History & Audit Logs (Phase 18)

`src/activity-history/` എന്നത് APARTS Marketing-ന്റെ സ്വതന്ത്ര (isolated) Activity History & Audit Logs frontend module ആണ്.

## Preview URL
- Vite preview: `/activity-history-preview.html`
- Role toggle: `Owner` / `Staff` (`"owner" | "admin"`)

## പ്രധാന സവിശേഷതകൾ
- **Owner-only access:** `canViewAuditLogs(role)` search/filter/export തലങ്ങളിൽ കർശനമായി നടപ്പാക്കുന്നു.
- **Dashboard Summary:** Today's Activities, Active Staff, Stock Changes, Sensitive Review (tap ചെയ്ത് filter toggle ചെയ്യാം).
- **Date-grouped Timeline & Desktop Table:** `Today`, `Yesterday`, earlier dates; 6 modules (`Inventory`, `Billing & Sales`, `Customers & Payments`, `Suppliers & Purchases`, `Staff & Security`, `System`).
- **Read-only Activity Details:** Activity ID, staff/role, timestamp, highlighted before/after diffs, reason, device/sync status, related record callback. **Edit/Delete buttons ഇല്ല.**
- **Bottom-sheet Filters:** Staff, Module, Sensitive only, Date presets (`Today`, `Yesterday`, `Last 7 Days`, `This Month`, `Custom Range`), Newest/Oldest sorting.
- **Sensitive Review:** Manual price overrides, discounts, stock reductions, invoice cancellations, refunds, permission changes, account deactivation, backup restore.
- **Audit Integrity & Security:** Unique `id` + `eventKey` deduplication; `redactSecretFields()` വഴി password/PIN/token/secret ഒരിക്കലും log ചെയ്യുന്നില്ല; financial privacy toggle (`Hide Financial Details`).
- **Export:** Formula-safe UTF-8 BOM CSV + Print / Save as PDF (`auditPrint.css`).

## പരിമിതികൾ
- Browser storage / demo data tamper-proof അല്ല. Production-ൽ server-side **append-only audit log** (immutability constraints, server timestamps, authenticated actor IDs) നിർബന്ധമാണ്.
