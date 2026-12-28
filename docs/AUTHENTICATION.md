# Authentication Module (Phase 22.1 – 22.3)

Isolated frontend authentication module in `src/auth/` with standalone preview `/login-preview.html`.

## Summary
- **Phase 22.1 (`LoginPage.tsx`, `demoAuthService.ts`):** Mobile-first sign-in UI with APARTS Option 3 branding (`ApartsLogo`), show/hide password, Remember Me, Forgot Password, loading/error states, offline first-login warning, and Owner/Staff demo access.
- **Phase 22.2 (`ForgotPasswordFlow.tsx`, `recoveryService.ts`):** Pure in-memory recovery flow (`Email → 6-digit Code → Reset Password → Success`) with auto-advance, paste support, 60s resend countdown, demo code `482910`, strength checklist, and non-enumerating responses.
- **Phase 22.3 (`AuthContext.tsx`, `sessionService.ts`, `RouteGuards.tsx`, `UserProfilePage.tsx`):** Reusable `AuthProvider` / `useAuth()`, `ProtectedRoute`, `GuestRoute`, `RoleGuard` (optional Phase 17 `permissionCheck`), `AccessDeniedPage`, `SessionExpiredPage`, safe internal redirect sanitization, and `UserProfilePage` with logout confirmation.

## Security & Prototype Limitations
- **No production security:** Fictional demo accounts and client-side guards only.
- **Zero password/code persistence:** Passwords and verification codes are never written to `localStorage`, `sessionStorage`, or `IndexedDB`.
- **Safe logout:** Clears only `aparts.auth.demoSession.v1`; business data, backups, and pending sync items are untouched.
- **Offline:** Active valid demo session continues offline; first login and expired sessions require reconnection.
- See [PHASE_22_INTEGRATION.md](./PHASE_22_INTEGRATION.md) for backend requirements and integration examples.
