import { Clock, Lock, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import { ApartsLogo } from "../brand";
import { Button, StatusBadge } from "../design-system";
import { useAuth } from "./AuthContext";
import type { UserRole } from "./authTypes";
import { evaluateRouteAccess } from "./sessionService";

export function AccessDeniedPage({
  message = "You do not have permission to view this screen.",
  onBack,
}: {
  message?: string;
  onBack?: () => void;
}) {
  return (
    <div
      data-testid="access-denied-page"
      className="mx-auto flex min-h-[60dvh] w-full max-w-md flex-col items-center justify-center px-4 py-10 text-center"
    >
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-error-soft text-error-text">
        <Lock size={28} />
      </span>
      <h1 className="mt-4 text-[20px] font-bold text-fg-primary">
        Access Denied
      </h1>
      <p className="mt-1.5 text-[13px] leading-5 text-fg-secondary">
        {message}
      </p>
      <p className="mt-2 text-[11px] text-fg-muted">
        {import.meta.env.VITE_AUTH_MODE === "supabase"
          ? "Contact the shop owner if you need access."
          : "Demo frontend guard only — production requires server authorization."}
      </p>
      {onBack && (
        <Button
          type="button"
          variant="primary"
          onClick={onBack}
          className="mt-5 min-h-touch px-6"
        >
          Go Back
        </Button>
      )}
    </div>
  );
}

export function SessionExpiredPage({
  isOnline,
  onReturnToLogin,
}: {
  isOnline: boolean;
  onReturnToLogin: () => void;
}) {
  return (
    <div
      data-testid="session-expired-page"
      className="flex min-h-[100dvh] items-center justify-center bg-canvas px-4 py-6 text-fg-primary"
    >
      <div className="w-full max-w-sm rounded-2xl border border-edge-subtle bg-surface p-6 text-center shadow-xs">
        <div className="flex flex-col items-center">
          <ApartsLogo width={128} />
          <span className="mt-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-warning-soft text-warning-text">
            {isOnline ? <Clock size={28} /> : <WifiOff size={28} />}
          </span>
        </div>

        <div className="mt-3">
          <StatusBadge variant="warning">Session Expired</StatusBadge>
        </div>

        <h1 className="mt-3 text-[20px] font-bold text-fg-primary">
          Please Sign In Again
        </h1>
        <p className="mt-1.5 text-[13px] leading-5 text-fg-secondary">
          {isOnline
            ? "Your demo session has expired. Sign in again to continue."
            : "Your session expired while offline. Reconnect to the internet and sign in again. Your local business data is safe."}
        </p>

        <Button
          type="button"
          variant="primary"
          onClick={onReturnToLogin}
          className="mt-5 min-h-touch w-full"
        >
          Return to Login
        </Button>
      </div>
    </div>
  );
}

export function ProtectedRoute({
  children,
  fallback,
  onReturnToLogin,
}: {
  children: ReactNode;
  fallback: ReactNode;
  onReturnToLogin?: () => void;
}) {
  const { session, isOnline, signOut } = useAuth();
  const decision = evaluateRouteAccess({ session, isOnline });

  if (decision === "expired" || decision === "expired_offline") {
    return (
      <SessionExpiredPage
        isOnline={isOnline}
        onReturnToLogin={() => {
          signOut();
          onReturnToLogin?.();
        }}
      />
    );
  }

  if (decision === "unauthenticated") {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}

export function GuestRoute({
  children,
  authenticatedFallback,
}: {
  children: ReactNode;
  authenticatedFallback: ReactNode;
}) {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) {
    return <>{authenticatedFallback}</>;
  }
  return <>{children}</>;
}

export function RoleGuard({
  allowedRoles,
  permissionCheck,
  fallback,
  children,
}: {
  allowedRoles?: readonly UserRole[];
  /** Optional Phase 17 permission check hook (avoids duplicating Phase 17). */
  permissionCheck?: () => boolean;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const { session, isOnline } = useAuth();
  const decision = evaluateRouteAccess({
    session,
    allowedRoles,
    permissionCheck,
    isOnline,
  });

  if (decision !== "allow") {
    return (
      <>
        {fallback ?? (
          <AccessDeniedPage message="This area requires additional permissions or Owner access." />
        )}
      </>
    );
  }

  return <>{children}</>;
}
