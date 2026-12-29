import type { UserRole } from "../more/menuConfig.ts";

export type { UserRole };

export interface AuthSessionUser {
  readonly id: string;
  readonly identifier: string;
  readonly displayName: string;
  readonly role: UserRole;
  readonly isDemo: boolean;
  readonly signedInAt: string;
}

export interface LoginCredentials {
  readonly identifier: string;
  readonly password: string;
  readonly rememberMe: boolean;
}

export type AuthFailureCode =
  "INVALID_CREDENTIALS" | "VALIDATION_ERROR" | "OFFLINE_FIRST_LOGIN";

export type AuthResult =
  | { readonly ok: true; readonly user: AuthSessionUser }
  | {
      readonly ok: false;
      readonly code: AuthFailureCode;
      readonly message: string;
    };

export interface AuthServiceCallbacks {
  onLoginSuccess?: (user: AuthSessionUser, rememberMe: boolean) => void;
  onForgotPassword?: (identifier: string) => void;
  onDemoAccess?: (role: UserRole, user: AuthSessionUser) => void;
}
