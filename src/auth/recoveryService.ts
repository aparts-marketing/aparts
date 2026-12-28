/**
 * In-memory demonstration password recovery service (Phase 22.2).
 * Security guarantees:
 * - Never writes passwords or verification codes to localStorage, sessionStorage, or IndexedDB.
 * - Never logs sensitive inputs.
 * - Never reveals whether an email/account exists.
 * - Never sends real emails or SMS.
 */

export const DEMO_RECOVERY_CODE = "482910";
export const RECOVERY_RESEND_SECONDS = 60;
export const RECOVERY_CODE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export type RecoveryStep = "email" | "verify" | "reset" | "success";

export interface InMemoryRecoverySession {
  readonly email: string;
  readonly expectedCode: string;
  readonly expiresAtMs: number;
}

export interface PasswordRequirementsCheck {
  readonly minLength: boolean;
  readonly hasUppercase: boolean;
  readonly hasLowercase: boolean;
  readonly hasNumber: boolean;
  readonly hasSymbol: boolean;
}

export interface PasswordStrengthResult {
  readonly score: 0 | 1 | 2 | 3 | 4;
  readonly label: "Too short" | "Weak" | "Fair" | "Good" | "Strong";
  readonly checks: PasswordRequirementsCheck;
  readonly isAcceptable: boolean;
}

export interface RecoveryCallbacks {
  onRequestCode?: (email: string) => void;
  onVerifyCode?: (email: string) => void;
  onResetComplete?: (email: string) => void;
  onBackToLogin: () => void;
}

export function validateRecoveryEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return "Enter your registered email address.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return "Enter a valid email address.";
  }
  return null;
}

export function evaluatePasswordStrength(
  password: string,
): PasswordStrengthResult {
  const checks: PasswordRequirementsCheck = {
    minLength: password.length >= 8,
    hasUppercase: /[A-Z]/.test(password),
    hasLowercase: /[a-z]/.test(password),
    hasNumber: /\d/.test(password),
    hasSymbol: /[^A-Za-z0-9]/.test(password),
  };

  if (password.length === 0) {
    return { score: 0, label: "Too short", checks, isAcceptable: false };
  }

  const passed = [
    checks.minLength,
    checks.hasUppercase,
    checks.hasLowercase,
    checks.hasNumber,
    checks.hasSymbol,
  ].filter(Boolean).length;

  const score: 0 | 1 | 2 | 3 | 4 =
    passed <= 1 ? 1 : passed === 2 ? 2 : passed <= 4 ? 3 : 4;
  const label =
    score === 1
      ? "Weak"
      : score === 2
        ? "Fair"
        : score === 3
          ? "Good"
          : "Strong";

  const isAcceptable =
    checks.minLength &&
    checks.hasUppercase &&
    checks.hasLowercase &&
    checks.hasNumber;

  return { score, label, checks, isAcceptable };
}

export async function requestDemoRecoveryCode(
  email: string,
  options: { isOnline?: boolean; latencyMs?: number; nowMs?: number } = {},
): Promise<
  | {
      ok: true;
      session: InMemoryRecoverySession;
      message: string;
    }
  | { ok: false; code: "VALIDATION_ERROR" | "OFFLINE"; message: string }
> {
  const { isOnline = true, latencyMs = 300, nowMs = Date.now() } = options;

  const err = validateRecoveryEmail(email);
  if (err) {
    return { ok: false, code: "VALIDATION_ERROR", message: err };
  }

  if (latencyMs > 0) {
    await new Promise((r) => setTimeout(r, latencyMs));
  }

  if (!isOnline) {
    return {
      ok: false,
      code: "OFFLINE",
      message:
        "You are offline. Account recovery requires an internet connection.",
    };
  }

  // Generic non-enumerating message; never claims a real email was sent.
  return {
    ok: true,
    session: {
      email: email.trim().toLowerCase(),
      expectedCode: DEMO_RECOVERY_CODE,
      expiresAtMs: nowMs + RECOVERY_CODE_TTL_MS,
    },
    message:
      "If an account matches this email, recovery can proceed. (DEMO: no real email or SMS was sent.)",
  };
}

export function verifyDemoRecoveryCode(
  codeInput: string,
  session: InMemoryRecoverySession | null,
  nowMs: number = Date.now(),
):
  { ok: true } | { ok: false; reason: "invalid" | "expired"; message: string } {
  if (!session) {
    return {
      ok: false,
      reason: "expired",
      message: "Recovery session expired. Request a new code.",
    };
  }
  if (nowMs > session.expiresAtMs) {
    return {
      ok: false,
      reason: "expired",
      message: "This verification code has expired. Tap Resend code.",
    };
  }
  const clean = codeInput.replace(/\D/g, "");
  if (clean.length !== 6) {
    return {
      ok: false,
      reason: "invalid",
      message: "Enter the complete 6-digit verification code.",
    };
  }
  if (clean !== session.expectedCode) {
    return {
      ok: false,
      reason: "invalid",
      message: "Invalid verification code. Please check and try again.",
    };
  }
  return { ok: true };
}

export function validateNewPasswordReset(
  newPassword: string,
  confirmPassword: string,
): { ok: true } | { ok: false; message: string } {
  const strength = evaluatePasswordStrength(newPassword);
  if (!strength.isAcceptable) {
    return {
      ok: false,
      message:
        "Password must be at least 8 characters with uppercase, lowercase, and a number.",
    };
  }
  if (newPassword !== confirmPassword) {
    return { ok: false, message: "Passwords do not match." };
  }
  return { ok: true };
}
