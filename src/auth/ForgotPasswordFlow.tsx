import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  WifiOff,
  X,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { ApartsLogo } from "../brand";
import { Button, StatusBadge } from "../design-system";
import {
  DEMO_RECOVERY_CODE,
  evaluatePasswordStrength,
  RECOVERY_RESEND_SECONDS,
  requestDemoRecoveryCode,
  validateNewPasswordReset,
  validateRecoveryEmail,
  verifyDemoRecoveryCode,
  type InMemoryRecoverySession,
  type RecoveryCallbacks,
  type RecoveryStep,
} from "./recoveryService";

export interface ForgotPasswordFlowProps extends RecoveryCallbacks {
  initialEmail?: string;
  isOnlineOverride?: boolean;
}

export function ForgotPasswordFlow({
  initialEmail = "",
  isOnlineOverride,
  onRequestCode,
  onVerifyCode,
  onResetComplete,
  onBackToLogin,
}: ForgotPasswordFlowProps) {
  const [step, setStep] = useState<RecoveryStep>("email");
  const [email, setEmail] = useState(initialEmail);
  const [session, setSession] = useState<InMemoryRecoverySession | null>(null);
  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [browserOnline, setBrowserOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );

  const digitRefs = useRef<(HTMLInputElement | null)[]>([]);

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

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setResendSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendSeconds]);

  const isOnline = isOnlineOverride ?? browserOnline;
  const strength = evaluatePasswordStrength(newPassword);

  const clearSensitiveState = () => {
    setDigits(["", "", "", "", "", ""]);
    setNewPassword("");
    setConfirmPassword("");
    setShowNew(false);
    setShowConfirm(false);
    setSession(null);
    setError(null);
  };

  const handleSendCode = async (e?: FormEvent) => {
    e?.preventDefault();
    if (isLoading) return;
    setError(null);
    const emailErr = validateRecoveryEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }

    setIsLoading(true);
    const res = await requestDemoRecoveryCode(email, { isOnline });
    setIsLoading(false);

    if (!res.ok) {
      setError(res.message);
      return;
    }

    setSession(res.session);
    setDigits(["", "", "", "", "", ""]);
    setInfoNotice(res.message);
    setResendSeconds(RECOVERY_RESEND_SECONDS);
    setStep("verify");
    onRequestCode?.(email.trim());
    window.setTimeout(() => digitRefs.current[0]?.focus(), 80);
  };

  const handleDigitChange = (index: number, raw: string) => {
    const onlyDigit = raw.replace(/\D/g, "").slice(-1);
    setDigits((prev) => {
      const next = [...prev];
      next[index] = onlyDigit;
      return next;
    });
    setError(null);
    if (onlyDigit && index < 5) {
      digitRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (
    index: number,
    e: KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      digitRefs.current[index - 1]?.focus();
    }
  };

  const handleDigitPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ["", "", "", "", "", ""];
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i]!;
    }
    setDigits(next);
    setError(null);
    const focusIdx = Math.min(5, pasted.length);
    digitRefs.current[focusIdx]?.focus();
  };

  const handleVerifySubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = verifyDemoRecoveryCode(digits.join(""), session);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setError(null);
    setDigits(["", "", "", "", "", ""]);
    setStep("reset");
    onVerifyCode?.(email.trim());
  };

  const handleResetSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = validateNewPasswordReset(newPassword, confirmPassword);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    const targetEmail = email.trim();
    clearSensitiveState();
    setInfoNotice(null);
    setStep("success");
    onResetComplete?.(targetEmail);
  };

  const strengthColor =
    strength.score <= 1
      ? "bg-error-text"
      : strength.score === 2
        ? "bg-warning-text"
        : strength.score === 3
          ? "bg-info-text"
          : "bg-success-text";

  return (
    <div
      data-testid="forgot-password-flow"
      className="flex min-h-[100dvh] flex-col justify-center bg-canvas px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-fg-primary sm:px-6"
    >
      <main className="mx-auto w-full max-w-[420px]">
        <div className="rounded-2xl border border-edge-subtle bg-surface p-5 shadow-xs sm:p-7">
          {/* Header */}
          <div className="flex flex-col items-center text-center">
            <ApartsLogo width={136} />
            <div className="mt-2.5">
              <StatusBadge variant="warning">DEMO RECOVERY</StatusBadge>
            </div>
            <h1 className="mt-3 text-[21px] font-bold leading-7 text-[#142338]">
              {step === "email"
                ? "Forgot Password"
                : step === "verify"
                  ? "Verify Code"
                  : step === "reset"
                    ? "Reset Password"
                    : "Password Reset (Demo)"}
            </h1>
          </div>

          {!isOnline && step !== "success" && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-warning-border bg-warning-soft px-3 py-2.5 text-[12px] text-warning-text"
            >
              <WifiOff size={16} className="mt-0.5 shrink-0" />
              <span>
                You are offline. Account recovery requires an internet
                connection.
              </span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-error-border bg-error-soft px-3 py-2.5 text-[12px] text-error-text"
            >
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: Email */}
          {step === "email" && (
            <form
              onSubmit={(e) => void handleSendCode(e)}
              noValidate
              className="mt-4 flex flex-col gap-3.5"
            >
              <p className="text-center text-[13px] text-fg-secondary">
                Enter your registered email to continue demo account recovery.
              </p>
              <label className="flex flex-col gap-1 text-[13px] font-semibold text-fg-primary">
                Registered email
                <input
                  type="email"
                  autoComplete="email"
                  enterKeyHint="send"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(null);
                  }}
                  placeholder="owner@aparts.demo"
                  className="ds-focus-ring min-h-touch w-full rounded-xl border border-edge-default bg-surface px-3.5 text-[16px] font-normal text-fg-primary"
                />
              </label>

              <Button
                type="submit"
                variant="primary"
                disabled={isLoading}
                className="min-h-touch w-full"
              >
                {isLoading ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 size={17} className="animate-spin" />
                    Preparing code...
                  </span>
                ) : (
                  "Send Recovery Code"
                )}
              </Button>

              <button
                type="button"
                onClick={() => {
                  clearSensitiveState();
                  onBackToLogin();
                }}
                className="ds-focus-ring inline-flex min-h-touch items-center justify-center gap-1.5 rounded-xl text-[13px] font-semibold text-fg-brand hover:bg-surface-subtle"
              >
                <ArrowLeft size={16} /> Back to Login
              </button>
            </form>
          )}

          {/* STEP 2: 6-digit Verification Code */}
          {step === "verify" && (
            <form
              onSubmit={handleVerifySubmit}
              className="mt-4 flex flex-col gap-3.5"
            >
              {infoNotice && (
                <p className="rounded-xl border border-info-border bg-info-soft px-3 py-2 text-[12px] text-info-text">
                  {infoNotice}
                </p>
              )}

              <div className="rounded-lg border border-dashed border-warning-border bg-warning-soft/60 px-3 py-2 text-center text-[12px] text-warning-text">
                Demo verification code:{" "}
                <strong className="ds-numeric tracking-widest">
                  {DEMO_RECOVERY_CODE}
                </strong>
              </div>

              <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
                {digits.map((d, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      digitRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    aria-label={`Verification digit ${idx + 1}`}
                    value={d}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                    onPaste={handleDigitPaste}
                    className="ds-numeric ds-focus-ring h-12 w-full rounded-xl border border-edge-default bg-surface text-center text-[18px] font-bold text-fg-primary"
                  />
                ))}
              </div>

              <Button
                type="submit"
                variant="primary"
                className="min-h-touch w-full"
              >
                Verify Code
              </Button>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <button
                  type="button"
                  disabled={resendSeconds > 0 || isLoading}
                  onClick={() => void handleSendCode()}
                  className="ds-focus-ring min-h-[40px] font-semibold text-fg-brand disabled:text-fg-muted"
                >
                  {resendSeconds > 0
                    ? `Resend code (${resendSeconds}s)`
                    : "Resend code"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep("email");
                  }}
                  className="ds-focus-ring min-h-[40px] font-semibold text-fg-secondary hover:text-fg-primary"
                >
                  Change email
                </button>
              </div>
            </form>
          )}

          {/* STEP 3: Reset Password */}
          {step === "reset" && (
            <form
              onSubmit={handleResetSubmit}
              className="mt-4 flex flex-col gap-3.5"
            >
              <div className="flex flex-col gap-1">
                <label className="text-[13px] font-semibold text-fg-primary">
                  New password
                </label>
                <div className="relative">
                  <input
                    type={showNew ? "text" : "password"}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      setError(null);
                    }}
                    placeholder="Enter new password"
                    className="ds-focus-ring min-h-touch w-full rounded-xl border border-edge-default bg-surface pl-3.5 pr-12 text-[16px] text-fg-primary"
                  />
                  <button
                    type="button"
                    aria-label={
                      showNew ? "Hide new password" : "Show new password"
                    }
                    onClick={() => setShowNew((s) => !s)}
                    className="ds-focus-ring absolute right-0 top-0 inline-flex h-touch w-touch items-center justify-center text-fg-muted"
                  >
                    {showNew ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>

                {/* Strength Bar */}
                {newPassword.length > 0 && (
                  <div className="mt-1">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-subtle">
                      <div
                        className={`h-full transition-all ${strengthColor}`}
                        style={{ width: `${(strength.score / 4) * 100}%` }}
                      />
                    </div>
                    <p className="mt-0.5 text-[11px] font-semibold text-fg-secondary">
                      Strength: {strength.label}
                    </p>
                  </div>
                )}
              </div>

              {/* Requirements Checklist */}
              <ul className="grid grid-cols-1 gap-1 rounded-xl bg-surface-subtle p-3 text-[12px]">
                {(
                  [
                    {
                      ok: strength.checks.minLength,
                      label: "At least 8 characters",
                    },
                    {
                      ok: strength.checks.hasUppercase,
                      label: "One uppercase letter",
                    },
                    {
                      ok: strength.checks.hasLowercase,
                      label: "One lowercase letter",
                    },
                    { ok: strength.checks.hasNumber, label: "One number" },
                    {
                      ok: strength.checks.hasSymbol,
                      label: "One symbol (recommended)",
                    },
                  ] as const
                ).map((req) => (
                  <li
                    key={req.label}
                    className={`flex items-center gap-1.5 ${req.ok ? "text-success-text" : "text-fg-muted"}`}
                  >
                    {req.ok ? <Check size={13} /> : <X size={13} />}
                    <span>{req.label}</span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-col gap-1">
                <label className="text-[13px] font-semibold text-fg-primary">
                  Confirm password
                </label>
                <div className="relative">
                  <input
                    type={showConfirm ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setError(null);
                    }}
                    placeholder="Re-enter new password"
                    className="ds-focus-ring min-h-touch w-full rounded-xl border border-edge-default bg-surface pl-3.5 pr-12 text-[16px] text-fg-primary"
                  />
                  <button
                    type="button"
                    aria-label={
                      showConfirm
                        ? "Hide confirm password"
                        : "Show confirm password"
                    }
                    onClick={() => setShowConfirm((s) => !s)}
                    className="ds-focus-ring absolute right-0 top-0 inline-flex h-touch w-touch items-center justify-center text-fg-muted"
                  >
                    {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                className="min-h-touch w-full"
              >
                Reset Password
              </Button>
            </form>
          )}

          {/* STEP 4: Success */}
          {step === "success" && (
            <div className="mt-4 flex flex-col items-center text-center">
              <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success-text">
                <CheckCircle2 size={32} />
              </span>
              <p className="mt-3 text-[13px] leading-5 text-fg-secondary">
                Demo password recovery completed. No real account credentials
                were changed, and all sensitive form data has been cleared.
              </p>
              <Button
                type="button"
                variant="primary"
                onClick={onBackToLogin}
                className="mt-5 min-h-touch w-full"
              >
                Return to Login
              </Button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
