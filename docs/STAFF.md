# Staff Management & Permissions (`src/staff/`)

Isolated, mobile-first **Staff Management** (Phase 17.1) and **Permissions & Access Control** (Phase 17.2) module built against `champspprt/aparts` `main` (`0711575`).

> **Scope & Safety:** Pure frontend preview using fictional sample data (`staff-preview.html`). No real passwords, PINs, tokens, or authentication sessions are stored. Shared routes, database schema, and existing modules are **untouched**.

---

## 1. Files

- `staff-preview.html` — isolated Vite dev preview (`/staff-preview.html`)
- `src/staff/types.ts` — domain models, permission history & session stub types
- `src/staff/staffRules.ts` — Indian phone normalization, duplicate checks (incl. inactive), `STF-XXXX` ref generation, owner-lockout guard, search/filter
- `src/staff/permissions.ts` — centralized permission engine, 6 configurable groups (33 permissions), 8 permanently owner-only locks, 3 presets + `custom`, dependency graph
- `src/staff/sampleStaffData.ts` — fictional Owner, Active Employees, Pending Invite, Inactive Employees
- `src/staff/staffRepository.ts` — isolated `localStorage` repository (`aparts.staff.preview.v1` & `aparts.staff.permissionsHistory.v1`)
- `src/staff/StaffDashboard.tsx` — compact owner-only dashboard, 4-stat summary, search+filter row, mobile rows, desktop table
- `src/staff/StaffProfileView.tsx` — profile details, demo activity summary, permission summary, security section, actions
- `src/staff/StaffFormModal.tsx` — Add/Edit Staff with local photo, validation, role-change confirm, unsaved guard
- `src/staff/StaffDeactivateModal.tsx` — deactivate confirm with last-owner lockout guard & honest session-revocation note
- `src/staff/ManagePermissionsView.tsx` — collapsible sections, search, presets, Reset to Default, dependency notes, review diff dialog, sticky Save bar
- `src/staff/AccessPreviewView.tsx` — simulated **Preview as Employee** screen
- `src/staff/AccountSecuritySection.tsx` — owner-only Security UI (`Backend Pending`)
- `src/staff/StaffAvatar.tsx`, `src/staff/preview.tsx`, `src/staff/index.ts`
- `tests/staff-permissions.test.ts` — targeted unit tests

---

## 2. Roles & Default Presets

Preserves existing `UserRole = "owner" | "admin"` (`owner` → **Owner**, `admin` → **Employee**).

| Preset Template | Default Enabled Permissions |
| --- | --- |
| `basic_employee` | `inventory.view_products`, `sales.view_own_sales`, `customers.view_customers` |
| `billing_staff` | Basic + `inventory.view_wholesale_price`, `billing.create_bill`, `billing.reprint_invoice`, `customers.add_customers`, `reports.view_permitted_sales_reports` |
| `inventory_staff` | `inventory.view_products`, `inventory.add_products`, `inventory.edit_products`, `inventory.adjust_stock`, `inventory.manage_damaged_stock`, `suppliers.view_suppliers`, `suppliers.receive_goods`, `reports.view_stock_reports` |
| `custom` | Detected automatically when toggles differ from preset templates |

## 3. Permanently Owner-Only Restrictions

Locked across UI and `permissions.ts` (`canPerformAction` / `canViewFinancialField`):
- Purchase Cost
- Profit & Margin Information
- Sensitive Financial Reports
- Staff Management
- Permission Management
- Business Settings
- Backup & Restore
- Security Settings

## 4. Storage Keys (Preview Only)

| Key | Contents |
| --- | --- |
| `aparts.staff.preview.v1` | Fictional staff records & granular `permissionMap` |
| `aparts.staff.permissionsHistory.v1` | Demo permission-change audit entries (actor, timestamp, granted/revoked labels) |
