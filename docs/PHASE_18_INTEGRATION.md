# Phase 18 Integration Guide

`src/activity-history/` മറ്റ് മൊഡ്യൂളുകളെ മാറ്റാതെ read-only adapter contract ഉപയോഗിക്കുന്നു.

## Entry Point
- Component: `ActivityHistoryPage` (`src/activity-history/index.ts`)
- Print CSS: `src/activity-history/auditPrint.css`
- Props: `role`, `events?: AuditEvent[]`, `permissionChangeEvents?: AuditEvent[]`, `referenceToday?`, `onNavigateToRecord?`, `onBack`

## Integration Requirements
1. **All Modules (Phases 07–16):** ഓരോ state-changing operation-ഉം unique `eventKey` ഉള്ള immutable `AuditEvent` ആയി emit ചെയ്യുക. Corrections പുതിയ event ആയി മാത്രം രേഖപ്പെടുത്തുക.
2. **Phase 17 Staff & Permissions:** Staff creation, deactivation, permission changes എന്നിവ `permissionChangeEvents` വഴി pass ചെയ്യുക.
3. **Production Server-side Append-Only Audit:**
   - Client clock-നെ വിശ്വസിക്കാതെ server UTC timestamp സൂക്ഷിക്കുക.
   - Database-ൽ `UPDATE`/`DELETE` വിലക്കിയ append-only audit table ഉപയോഗിക്കുക.
   - Passwords, PINs, OTPs, tokens എന്നിവ ഒരിക്കലും payload-ൽ ഉൾപ്പെടുത്തരുത് (`redactSecretFields` ഉപയോഗിക്കുക).

Shared files (`src/app/`, `src/data/`, `src/billing/`, `src/reports/`, `src/sales-returns/`, `package.json`, `AGENTS.md`) ഒന്നും മാറ്റിയിട്ടില്ല.

## Main app

The /activity-history owner demo reads Phase 17 permission changes on entry. The remaining events are fictional and dated relative to the shop day in Asia/Kolkata. Home and Activity History share the visual privacy preference. The staff role switch is available only in the isolated development preview. The demo is not a server-verified audit log.
