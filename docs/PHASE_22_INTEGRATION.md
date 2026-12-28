# Phase 22 Integration Guide — Authentication & Demo Sessions

Isolated module located in `src/auth/` with standalone preview `/login-preview.html`.

## Component Entry Points
- `AuthProvider`, `useAuth()` (`src/auth/index.ts`)
- `LoginPage` — email/username + password, Remember Me, Forgot Password, Demo Access.
- `ForgotPasswordFlow` — Email → 6-digit Code (`482910` demo) → Reset Password → Success.
- `UserProfilePage` — avatar initials, account/session info, Change Password, Logout confirmation.
- `ProtectedRoute`, `GuestRoute`, `RoleGuard`, `AccessDeniedPage`, `SessionExpiredPage`.

## Demo Accounts (Fictional Only)
| Role | Identifier | Demo Passcode |
| --- | --- | --- |
| Owner (`"owner"`) | `owner@aparts.demo` | `DemoOwner#2026` |
| Staff (`"admin"`) | `staff@aparts.demo` | `DemoStaff#2026` |

## Storage Keys
- `aparts.auth.demoSession.v1` — minimal demo session metadata (`sessionStorage` by default; `localStorage` only when **Remember Me** is selected).
- `aparts.auth.rememberedIdentifier.v1` — remembered username/email only (**never** passwords or codes).
- Logout clears ONLY auth session metadata; inventory, invoices, customers, backups, and pending sync items are preserved.

## Route Protection & Phase 17 Integration
```tsx
<ProtectedRoute fallback={<LoginPage />}>
  <RoleGuard allowedRoles={["owner"]} permissionCheck={() => canManageStaff}>
    <StaffSettings />
  </RoleGuard>
</ProtectedRoute>
```
Pass Phase 17 permission checks through `permissionCheck` instead of duplicating permission rules.

## Security Notice & Production Requirements
- Demo sessions and frontend route guards provide **NO production security**.
- Production deployments require: server-side authentication (hashed passwords / OAuth), HTTP-only or short-lived signed tokens, server-enforced RBAC/authorization on every API, rate-limited password recovery, and real email/SMS delivery.
- Shared routing (`App.tsx`), existing business modules, and database schemas were not modified.

## Main application
The router wraps the app in AuthProvider and AuthGate. A signed-out deep link renders login in place. Signing in resumes the requested screen subject to getRouteMeta permissions. /login opens Home after sign-in. AppShell renders SessionProfile inside the existing profile sheet. Staff maps to admin in navigation and employee in Stock Management. This is route-level demo access only. Per-action Phase 17 rules and server enforcement remain separate work.
