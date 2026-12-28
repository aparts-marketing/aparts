import assert from "node:assert/strict";
import test from "node:test";
import {
  authenticateDemoUser,
  createDemoSession,
  validateLoginForm,
} from "../src/auth/demoAuthService.ts";
import {
  DEMO_RECOVERY_CODE,
  evaluatePasswordStrength,
  requestDemoRecoveryCode,
  validateNewPasswordReset,
  verifyDemoRecoveryCode,
} from "../src/auth/recoveryService.ts";
import {
  createDemoSessionRecord,
  DEFAULT_SESSION_TTL_MS,
  evaluateRouteAccess,
  isSessionExpired,
  REMEMBER_ME_SESSION_TTL_MS,
  sanitizeRedirectPath,
} from "../src/auth/sessionService.ts";

test("1. Valid Owner & Staff demo login succeed", async () => {
  const owner = await authenticateDemoUser(
    {
      identifier: "owner@aparts.demo",
      password: "DemoOwner#2026",
      rememberMe: false,
    },
    { isOnline: true, latencyMs: 0 },
  );
  assert.equal(owner.ok, true);
  if (owner.ok) assert.equal(owner.user.role, "owner");

  const staff = await authenticateDemoUser(
    {
      identifier: "staff@aparts.demo",
      password: "DemoStaff#2026",
      rememberMe: false,
    },
    { isOnline: true, latencyMs: 0 },
  );
  assert.equal(staff.ok, true);
  if (staff.ok) assert.equal(staff.user.role, "admin");
});

test("2. Invalid credentials & form validation errors", async () => {
  assert.ok(validateLoginForm("", "").identifier);
  assert.ok(validateLoginForm("owner", "12").password);

  const bad = await authenticateDemoUser(
    {
      identifier: "owner@aparts.demo",
      password: "WrongPassword1",
      rememberMe: false,
    },
    { isOnline: true, latencyMs: 0 },
  );
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.code, "INVALID_CREDENTIALS");
});

test("3. Offline first-login restriction", async () => {
  const off = await authenticateDemoUser(
    {
      identifier: "owner@aparts.demo",
      password: "DemoOwner#2026",
      rememberMe: false,
    },
    { isOnline: false, latencyMs: 0 },
  );
  assert.equal(off.ok, false);
  if (!off.ok) assert.equal(off.code, "OFFLINE_FIRST_LOGIN");
});

test("4. Remember Me extends session TTL vs default session TTL", () => {
  const user = createDemoSession("owner");
  const now = 1_700_000_000_000;
  const standard = createDemoSessionRecord(user, false, { nowMs: now });
  const remembered = createDemoSessionRecord(user, true, { nowMs: now });

  assert.equal(standard.expiresAtMs - now, DEFAULT_SESSION_TTL_MS);
  assert.equal(remembered.expiresAtMs - now, REMEMBER_ME_SESSION_TTL_MS);
  assert.equal(standard.rememberMe, false);
  assert.equal(remembered.rememberMe, true);
});

test("5. Session expiry & offline expired guidance", () => {
  const user = createDemoSession("owner");
  const now = 1_700_000_000_000;
  const rec = createDemoSessionRecord(user, false, { nowMs: now, ttlMs: 1000 });

  assert.equal(isSessionExpired(rec, now + 500), false);
  assert.equal(isSessionExpired(rec, now + 1000), true);

  // Active valid session continues offline
  assert.equal(
    evaluateRouteAccess({ session: rec, isOnline: false, nowMs: now + 500 }),
    "allow",
  );
  // Expired session requires reconnection when offline
  assert.equal(
    evaluateRouteAccess({ session: rec, isOnline: false, nowMs: now + 2000 }),
    "expired_offline",
  );
  assert.equal(
    evaluateRouteAccess({ session: rec, isOnline: true, nowMs: now + 2000 }),
    "expired",
  );
});

test("6. Protected route & role guard behaviour", () => {
  const now = 1_700_000_000_000;
  const ownerRec = createDemoSessionRecord(createDemoSession("owner"), false, {
    nowMs: now,
  });
  const staffRec = createDemoSessionRecord(createDemoSession("admin"), false, {
    nowMs: now,
  });

  assert.equal(
    evaluateRouteAccess({ session: null, nowMs: now }),
    "unauthenticated",
  );
  assert.equal(
    evaluateRouteAccess({
      session: staffRec,
      allowedRoles: ["owner"],
      nowMs: now,
    }),
    "forbidden",
  );
  assert.equal(
    evaluateRouteAccess({
      session: ownerRec,
      allowedRoles: ["owner"],
      nowMs: now,
    }),
    "allow",
  );
  // Optional Phase 17 permission hook
  assert.equal(
    evaluateRouteAccess({
      session: ownerRec,
      permissionCheck: () => false,
      nowMs: now,
    }),
    "forbidden",
  );
});

test("7. Safe internal redirect sanitizer blocks external/unsafe URLs", () => {
  assert.equal(sanitizeRedirectPath("/inventory"), "/inventory");
  assert.equal(sanitizeRedirectPath("https://evil.example"), "/");
  assert.equal(sanitizeRedirectPath("//evil.example"), "/");
  assert.equal(sanitizeRedirectPath("javascript:alert(1)"), "/");
});

test("8. Recovery validation, offline block, invalid/expired code & reset strength", async () => {
  const off = await requestDemoRecoveryCode("owner@aparts.demo", {
    isOnline: false,
    latencyMs: 0,
  });
  assert.equal(off.ok, false);

  const req = await requestDemoRecoveryCode("owner@aparts.demo", {
    isOnline: true,
    latencyMs: 0,
    nowMs: 1000,
  });
  assert.equal(req.ok, true);
  if (!req.ok) return;

  assert.equal(verifyDemoRecoveryCode("000000", req.session, 2000).ok, false);
  assert.equal(
    verifyDemoRecoveryCode(
      DEMO_RECOVERY_CODE,
      req.session,
      req.session.expiresAtMs + 1,
    ).ok,
    false,
  );
  assert.equal(
    verifyDemoRecoveryCode(DEMO_RECOVERY_CODE, req.session, 2000).ok,
    true,
  );

  assert.equal(evaluatePasswordStrength("weak").isAcceptable, false);
  assert.equal(
    validateNewPasswordReset("StrongPass1!", "Mismatch1!").ok,
    false,
  );
  assert.equal(
    validateNewPasswordReset("StrongPass1!", "StrongPass1!").ok,
    true,
  );
});
