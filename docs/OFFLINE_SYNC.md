# Offline Mode & Sync Center (Phase 20.1 – 20.2)

`src/sync/` എന്നത് APARTS Marketing-ന്റെ സ്വതന്ത്ര (isolated) Offline Queue, Conflict Resolution & Sync Center frontend module ആണ്.

## Preview URL
- Vite preview: `/sync-preview.html`
- Role toggle: `Owner` / `Staff` (`"owner" | "admin"`)

## പ്രധാന സവിശേഷതകൾ
- **Queue & Dependency Ordering:** Unique `operationId` (idempotency), `dependsOn` topological sort (`product_create` → `photo_upload`, `purchase_record` → `goods_receipt`). Pending financial/stock operations നേരിട്ട് delete ചെയ്യുന്നത് തടയുന്നു.
- **Retry & Recovery:** Exponential backoff (`30s`, `60s`, `120s`, cap `30m`). Temporary, permanent validation, conflict errors വേർതിരിക്കുന്നു. Interrupted `syncing` items refresh-ൽ `pending` ആയി safely recover ചെയ്യുന്നു.
- **Conflict Resolution Center:** 9 conflict categories (Product info/pricing, Stock qty, Customer/Supplier info, Duplicate transaction, Invoice collision, Payment, Sales return).
  - Non-financial conflicts → `Keep Local`, `Keep Server`, `Merge Fields`, `Resolve Later` + resolution history.
  - Financial & stock conflicts → **Owner-only**; last-write-wins ഒരിക്കലും ഇല്ല; backend reconciliation ആവശ്യമുള്ളവ `pending_owner_review` ആയി നിലനിർത്തുന്നു.
- **Multi-Device Scenarios:** Owner Mobile, Employee Mobile, Shop Computer race conditions (5 demo cases).
- **Storage, Safety Warnings & Diagnostics:** Real `navigator.storage.estimate()`, IndexedDB check, unsynced financial/low storage/stock conflict warnings, privacy-safe Copy Diagnostics (PII/tokens/passwords ഒഴിവാക്കി).

## Isolated Storage Namespaces
- `aparts.sync.demo.v1`
- `aparts.sync.conflicts.v1`
- `aparts.sync.preferences.v1`

## പരിമിതികൾ
- Simulation മാത്രം (`DEMO ONLY`); real cloud sync API, production service worker, closed-browser background sync എന്നിവയില്ല.
