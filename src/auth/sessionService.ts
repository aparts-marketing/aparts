import type { AuthSessionUser, UserRole } from "./authTypes.ts";

/**
 * Isolated storage key for minimal fictional DEMO session metadata ONLY.
 * Never stores passwords, verification codes, real tokens, or credentials.
 */
export const DEMO_SESSION_STORAGE_KEY = "aparts.auth.demoSession.v1";

/** Default session TTL: 8 hours (sessionStorage). */
export const DEFAULT_SESSION_TTL_MS = 8 * 60 * 60 * 1000;

/** Remember Me session TTL: 7 days (localStorage). */
export const REMEMBER_ME_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface DemoSessionRecord {
  readonly user: AuthSessionUser;
  readonly rememberMe: boolean;
  readonly expiresAtMs: number;
  readonly lastLoginAt: string;
  readonly status: "active";
}

export type SessionAccessDecision =
  "allow" | "unauthenticated" | "expired" | "expired_offline" | "forbidden";

/**
 * Allows ONLY safe internal relative paths for post-login redirect.
 * Rejects external URLs, protocol-relative URLs, and javascript: URIs.
 */
export function sanitizeRedirectPath(
  candidate: string | null | undefined,
  fallback = "/",
): string {
  if (!candidate || typeof candidate !== "string") return fallback;
  const trimmed = candidate.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//") || trimmed.includes("\\")) return fallback;
  if (/^[a-zA-Z]+:/.test(trimmed)) return fallback;
  return trimmed;
}

export function createDemoSessionRecord(
  user: AuthSessionUser,
  rememberMe: boolean,
  options: { ttlMs?: number; nowMs?: number } = {},
): DemoSessionRecord {
  const nowMs = options.nowMs ?? Date.now();
  const ttlMs =
    options.ttlMs ??
    (rememberMe ? REMEMBER_ME_SESSION_TTL_MS : DEFAULT_SESSION_TTL_MS);
  return {
    user,
    rememberMe,
    expiresAtMs: nowMs + ttlMs,
    lastLoginAt: user.signedInAt,
    status: "active",
  };
}

export function isSessionExpired(
  session: DemoSessionRecord | null,
  nowMs: number = Date.now(),
): boolean {
  if (!session) return false;
  return nowMs >= session.expiresAtMs;
}

export function evaluateRouteAccess(params: {
  session: DemoSessionRecord | null;
  allowedRoles?: readonly UserRole[];
  permissionCheck?: () => boolean;
  isOnline?: boolean;
  nowMs?: number;
}): SessionAccessDecision {
  const {
    session,
    allowedRoles,
    permissionCheck,
    isOnline = true,
    nowMs = Date.now(),
  } = params;

  if (!session) return "unauthenticated";
  if (isSessionExpired(session, nowMs)) {
    return isOnline ? "expired" : "expired_offline";
  }
  if (allowedRoles && !allowedRoles.includes(session.user.role)) {
    return "forbidden";
  }
  if (permissionCheck && !permissionCheck()) {
    return "forbidden";
  }
  return "allow";
}

export function persistDemoSession(record: DemoSessionRecord): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(record);
    // Store in sessionStorage by default; localStorage only when Remember Me is selected.
    if (record.rememberMe) {
      window.localStorage.setItem(DEMO_SESSION_STORAGE_KEY, serialized);
      window.sessionStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(DEMO_SESSION_STORAGE_KEY, serialized);
      window.localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function clearDemoSession(): void {
  if (typeof window === "undefined") return;
  try {
    // Clears ONLY authentication session metadata — never deletes business data!
    window.sessionStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
    window.localStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function loadDemoSession(nowMs: number = Date.now()): {
  session: DemoSessionRecord | null;
  expired: boolean;
} {
  if (typeof window === "undefined") return { session: null, expired: false };
  try {
    const raw =
      window.sessionStorage.getItem(DEMO_SESSION_STORAGE_KEY) ??
      window.localStorage.getItem(DEMO_SESSION_STORAGE_KEY);
    if (!raw) return { session: null, expired: false };
    const parsed = JSON.parse(raw) as Partial<DemoSessionRecord>;
    if (
      !parsed ||
      !parsed.user ||
      typeof parsed.expiresAtMs !== "number" ||
      parsed.status !== "active" ||
      parsed.user.isDemo !== true ||
      typeof parsed.user.displayName !== "string" ||
      typeof parsed.user.identifier !== "string" ||
      (parsed.user.role !== "owner" && parsed.user.role !== "admin")
    ) {
      clearDemoSession();
      return { session: null, expired: false };
    }
    const record = parsed as DemoSessionRecord;
    if (isSessionExpired(record, nowMs)) {
      return { session: record, expired: true };
    }
    return { session: record, expired: false };
  } catch {
    clearDemoSession();
    return { session: null, expired: false };
  }
}
