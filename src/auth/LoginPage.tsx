import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { ApartsLogo } from "../brand";
import { Button, StatusBadge } from "../design-system";
import type { AuthServiceCallbacks, UserRole } from "./authTypes";
import {
  APP_VERSION_LABEL,
  authenticateDemoUser,
  createDemoSession,
  loadRememberedIdentifier,
  validateLoginForm,
} from "./demoAuthService";

export interface LoginPageProps extends AuthServiceCallbacks {
  appVersion?: string;
  /** Optional override for previewing offline state. */
  isOnlineOverride?: boolean;
}

export function LoginPage({
  appVersion = APP_VERSION_LABEL,
  isOnlineOverride,
  onLoginSuccess,
  onForgotPassword,
  onDemoAccess,
}: LoginPageProps) {
  const [identifier, setIdentifier] = useState(() =>
    loadRememberedIdentifier(),
  );
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() =>
    Boolean(loadRememberedIdentifier()),
  );
  const [touched, setTouched] = useState<{
    identifier: boolean;
    password: boolean;
  }>({ identifier: false, password: false });
  const [formError, setFormError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [browserOnline, setBrowserOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const isOnline = isOnlineOverride ?? browserOnline;
  const fieldErrors = validateLoginForm(identifier, password);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isLoading || !isOnline) return;
    setTouched({ identifier: true, password: true });
    setFormError(null);

    if (fieldErrors.identifier || fieldErrors.password) {
      return;
    }

    setIsLoading(true);
    const result = await authenticateDemoUser(
      { identifier, password, rememberMe },
      { isOnline },
    );
    setIsLoading(false);

    if (!result.ok) {
      setFormError(result.message);
      return;
    }

    setPassword("");
    onLoginSuccess?.(result.user, rememberMe);
  };

  const handleDemoLogin = (role: UserRole) => {
    if (isLoading || !isOnline) return;
    setFormError(null);
    const user = createDemoSession(role);
    onDemoAccess?.(role, user);
    onLoginSuccess?.(user, rememberMe);
  };

  return (
    <div
      data-testid="login-page"
      className="flex min-h-[100dvh] flex-col justify-between bg-canvas px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-fg-primary sm:px-6"
    >
      <main className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center">
        <div className="rounded-2xl border border-edge-subtle bg-surface p-5 shadow-xs sm:p-7">
          {/* Logo & Heading */}
          <div className="flex flex-col items-center text-center">
            <ApartsLogo width={148} />
            <div className="mt-3 flex items-center gap-2">
              <StatusBadge variant="warning">DEMO AUTH</StatusBadge>
            </div>
            <h1 className="mt-3 text-[22px] font-bold leading-7 text-[#142338]">
              Welcome back
            </h1>
            <p className="mt-1 text-[13px] text-fg-secondary">
              Sign in to manage APARTS inventory &amp; billing
            </p>
          </div>

          {/* Offline First-Login Warning */}
          {!isOnline && (
            <div
              role="alert"
              data-testid="offline-login-warning"
              className="mt-4 flex items-start gap-2 rounded-xl border border-warning-border bg-warning-soft px-3 py-2.5 text-[12px] leading-5 text-warning-text"
            >
              <WifiOff size={16} className="mt-0.5 shrink-0" />
              <span>
                You are offline. First-time login requires an internet
                connection.
              </span>
            </div>
          )}

          {/* Form Error */}
          {formError && (
            <div
              role="alert"
              data-testid="login-form-error"
              className="mt-4 flex items-start gap-2 rounded-xl border border-error-border bg-error-soft px-3 py-2.5 text-[12px] leading-5 text-error-text"
            >
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <form
            onSubmit={(e) => void handleSubmit(e)}
            noValidate
            className="mt-5 flex flex-col gap-3.5"
          >
            {/* Username or Email */}
            <div className="flex flex-col gap-1">
              <label
                htmlFor="aparts-login-identifier"
                className="text-[13px] font-semibold text-fg-primary"
              >
                Username or email
              </label>
              <input
                id="aparts-login-identifier"
                name="username"
                type="text"
                autoComplete="username"
                enterKeyHint="next"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  setFormError(null);
                }}
                onBlur={() =>
                  setTouched((prev) => ({ ...prev, identifier: true }))
                }
                placeholder="owner@aparts.demo"
                className={[
                  "ds-focus-ring min-h-touch w-full rounded-xl border bg-surface px-3.5 text-[16px] text-fg-primary placeholder:text-fg-muted",
                  touched.identifier && fieldErrors.identifier
                    ? "border-error-border"
                    : "border-edge-default",
                ].join(" ")}
              />
              {touched.identifier && fieldErrors.identifier && (
                <p className="text-[12px] font-medium text-error-text">
                  {fieldErrors.identifier}
                </p>
              )}
            </div>

            {/* Password */}
            <div className="flex flex-col gap-1">
              <label
                htmlFor="aparts-login-password"
                className="text-[13px] font-semibold text-fg-primary"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="aparts-login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  enterKeyHint="go"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setFormError(null);
                  }}
                  onBlur={() =>
                    setTouched((prev) => ({ ...prev, password: true }))
                  }
                  placeholder="Enter password"
                  className={[
                    "ds-focus-ring min-h-touch w-full rounded-xl border bg-surface pl-3.5 pr-12 text-[16px] text-fg-primary placeholder:text-fg-muted",
                    touched.password && fieldErrors.password
                      ? "border-error-border"
                      : "border-edge-default",
                  ].join(" ")}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="ds-focus-ring absolute right-0 top-0 inline-flex h-touch w-touch items-center justify-center rounded-r-xl text-fg-muted hover:text-fg-primary"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {touched.password && fieldErrors.password && (
                <p className="text-[12px] font-medium text-error-text">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            {/* Remember me & Forgot password */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-fg-secondary">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 accent-[var(--brand-primary)]"
                />
                <span>Remember me</span>
              </label>

              <button
                type="button"
                data-testid="forgot-password-link"
                onClick={() => onForgotPassword?.(identifier.trim())}
                className="ds-focus-ring inline-flex min-h-[44px] items-center rounded px-1 font-semibold text-fg-brand hover:underline"
              >
                Forgot password?
              </button>
            </div>

            {/* Sign In Button */}
            <Button
              type="submit"
              variant="primary"
              disabled={isLoading || !isOnline}
              data-testid="sign-in-button"
              className="min-h-touch w-full text-[15px]"
            >
              {isLoading ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 size={17} className="animate-spin" />
                  Signing in...
                </span>
              ) : (
                "Sign In"
              )}
            </Button>
          </form>

          {/* Demo Access Section */}
          <div className="mt-5 border-t border-edge-subtle pt-4">
            <div className="mb-2.5 flex items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              <ShieldCheck size={13} className="text-fg-brand" />
              <span>Demo Access (No password stored)</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isLoading || !isOnline}
                data-testid="demo-owner-button"
                onClick={() => handleDemoLogin("owner")}
                className="min-h-touch w-full text-[13px]"
              >
                Owner Demo
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isLoading || !isOnline}
                data-testid="demo-staff-button"
                onClick={() => handleDemoLogin("admin")}
                className="min-h-touch w-full text-[13px]"
              >
                Staff Demo
              </Button>
            </div>
          </div>
        </div>
      </main>

      {/* Application Version Footer */}
      <footer className="mt-6 text-center text-[11px] text-fg-muted">
        <p>APARTS Marketing · {appVersion}</p>
        <p className="mt-0.5">
          Prototype preview using fictional demo authentication.
        </p>
      </footer>
    </div>
  );
}
