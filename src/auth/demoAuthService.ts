import type {
  AuthResult,
  AuthSessionUser,
  LoginCredentials,
  UserRole,
} from "./authTypes.ts";

/**
 * Isolated key for remembering ONLY the username/email (NEVER passwords!).
 */
export const REMEMBERED_IDENTIFIER_KEY = "aparts.auth.rememberedIdentifier.v1";

export const APP_VERSION_LABEL = "v0.1.0-prototype";

interface DemoAccount {
  readonly id: string;
  readonly username: string;
  readonly email: string;
  readonly demoPasscode: string;
  readonly displayName: string;
  readonly role: UserRole;
}

/**
 * Fictional demonstration accounts only.
 * Passwords are NEVER persisted to browser storage.
 */
const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    id: "demo-owner-1",
    username: "owner",
    email: "owner@aparts.demo",
    demoPasscode: "DemoOwner#2026",
    displayName: "Shop Owner",
    role: "owner",
  },
  {
    id: "demo-staff-1",
    username: "staff",
    email: "staff@aparts.demo",
    demoPasscode: "DemoStaff#2026",
    displayName: "Demo Staff",
    role: "admin",
  },
];

export const DEMO_LOGIN_HINTS = {
  owner: { identifier: "owner@aparts.demo", role: "owner" as const },
  staff: { identifier: "staff@aparts.demo", role: "admin" as const },
};

export function loadRememberedIdentifier(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(REMEMBERED_IDENTIFIER_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveRememberedIdentifier(
  identifier: string,
  remember: boolean,
): void {
  if (typeof window === "undefined") return;
  try {
    if (remember && identifier.trim()) {
      window.localStorage.setItem(REMEMBERED_IDENTIFIER_KEY, identifier.trim());
    } else {
      window.localStorage.removeItem(REMEMBERED_IDENTIFIER_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function validateLoginForm(
  identifier: string,
  password: string,
): { identifier?: string; password?: string } {
  const errors: { identifier?: string; password?: string } = {};
  const trimmedId = identifier.trim();
  if (!trimmedId) {
    errors.identifier = "Enter your username or email.";
  } else if (trimmedId.length < 3) {
    errors.identifier = "Username or email must be at least 3 characters.";
  }
  if (!password) {
    errors.password = "Enter your password.";
  } else if (password.length < 6) {
    errors.password = "Password must be at least 6 characters.";
  }
  return errors;
}

export function createDemoSession(role: UserRole): AuthSessionUser {
  const account =
    DEMO_ACCOUNTS.find((a) => a.role === role) ?? DEMO_ACCOUNTS[0]!;
  return {
    id: account.id,
    identifier: account.email,
    displayName: account.displayName,
    role: account.role,
    isDemo: true,
    signedInAt: new Date().toISOString(),
  };
}

/**
 * Simulated client-side login for Phase 22.1 prototype preview only.
 * Never performs real authentication or stores passwords.
 */
export async function authenticateDemoUser(
  credentials: LoginCredentials,
  options: { isOnline?: boolean; latencyMs?: number } = {},
): Promise<AuthResult> {
  const { isOnline = true, latencyMs = 350 } = options;

  const fieldErrors = validateLoginForm(
    credentials.identifier,
    credentials.password,
  );
  if (fieldErrors.identifier || fieldErrors.password) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message:
        fieldErrors.identifier ??
        fieldErrors.password ??
        "Check your login details.",
    };
  }

  if (latencyMs > 0) {
    await new Promise((r) => setTimeout(r, latencyMs));
  }

  if (!isOnline) {
    return {
      ok: false,
      code: "OFFLINE_FIRST_LOGIN",
      message:
        "You are offline. First-time sign in requires an internet connection.",
    };
  }

  const normalized = credentials.identifier.trim().toLowerCase();
  const matched = DEMO_ACCOUNTS.find(
    (acc) =>
      (acc.email.toLowerCase() === normalized ||
        acc.username.toLowerCase() === normalized) &&
      acc.demoPasscode === credentials.password,
  );

  if (!matched) {
    return {
      ok: false,
      code: "INVALID_CREDENTIALS",
      message:
        "Invalid username/email or password. Use Demo Access below to preview.",
    };
  }

  // Persist ONLY the identifier when Remember me is checked — NEVER the password.
  saveRememberedIdentifier(credentials.identifier, credentials.rememberMe);

  return {
    ok: true,
    user: {
      id: matched.id,
      identifier: matched.email,
      displayName: matched.displayName,
      role: matched.role,
      isDemo: true,
      signedInAt: new Date().toISOString(),
    },
  };
}
