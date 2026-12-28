# Codex Integration Guide — Phase 17 (Staff & Permissions)

This guide explains how Codex can integrate the isolated **`src/staff/`** module into the main APARTS app without modifying existing behavior prematurely.

## 1. Reuse Permission Engine Across Modules

Import pure helpers from `src/staff`:

```ts
import {
  canAccessModule,
  canPerformAction,
  canViewFinancialField,
  getEffectivePermissions,
  getPermissionChanges,
} from "../staff";
```

- **Unknown keys:** denied by default.
- **Inactive accounts:** denied all modules and actions.
- **Owner-only keys & fields:** `purchase_cost`, `profit_margin`, `sensitive_financial_report`, `staff`, `permissions`, `settings`, `backup`, `security` remain permanently restricted to `role === "owner"`.

## 2. Routing & Callbacks

- Wire `/staff` in `src/app/routes.ts` to render `<StaffDashboard />` gated by `role === "owner"`.
- Connect `callbacks.onViewActivityHistory(member)` to the Phase 18 Activity History module.
- Connect `callbacks.onOpenSettings()` to Phase 19 Settings.
- Do **not** include `src/staff/preview.tsx` or `staff-preview.html` role switchers / `Reset Demo` controls in normal app navigation.

## 3. Mandatory Backend Authorization Requirements

Frontend permission checks and **Preview as Employee** are demonstration guards only. Before real multi-user deployment:

1. Enforce `canPerformAction` / `canViewFinancialField` server-side on every API endpoint.
2. Exclude `productCosts`, margins, sensitive reports, and other staff records from Employee offline sync payloads.
3. Implement real auth tokens, password resets, and session revocation behind `StaffSessionRevocationPort` (replacing `unavailableSessionRevocation`).
4. Store staff records and append-only permission audit logs on the server with atomic last-owner lockout checks.
5. Never store plaintext passwords, PINs, or session tokens in `localStorage` or IndexedDB.

## 4. Known Limitations

- Isolated `localStorage` demo storage (`aparts.staff.preview.v1`, `aparts.staff.permissionsHistory.v1`).
- Profile photo upload stores local Data URL in preview memory/storage; Codex should migrate to compressed Blob storage when wiring Dexie/cloud storage.
- Account Security buttons (`Revoke`, `Password Reset Request`, `Sign Out All Devices`) are honest `"Backend Pending"` stubs.
