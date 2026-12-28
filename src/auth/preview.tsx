import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import "../design-system/tokens.css";
import { ApartsLogo } from "../brand";
import { Button } from "../design-system";
import { AuthProvider, useAuth } from "./AuthContext";
import { ForgotPasswordFlow } from "./ForgotPasswordFlow";
import { LoginPage } from "./LoginPage";
import { GuestRoute, ProtectedRoute, RoleGuard } from "./RouteGuards";
import { UserProfilePage } from "./UserProfilePage";

function AuthPreviewInner() {
  const { session, isOnline, signInDemo, signOut, simulateSessionExpiry } =
    useAuth();
  const [recoveryEmail, setRecoveryEmail] = useState<string | null>(null);
  const [tab, setTab] = useState<"profile" | "owner_area">("profile");

  const guestView =
    recoveryEmail !== null ? (
      <ForgotPasswordFlow
        initialEmail={recoveryEmail}
        onBackToLogin={() => setRecoveryEmail(null)}
      />
    ) : (
      <LoginPage
        onLoginSuccess={(user, remember) => signInDemo(user.role, remember)}
        onForgotPassword={(id) => setRecoveryEmail(id)}
      />
    );

  const authenticatedView = (
    <div className="min-h-[100dvh] bg-canvas text-fg-primary">
      <header className="sticky top-0 z-20 border-b border-edge-subtle bg-surface/95 backdrop-blur">
        <div className="mx-auto flex min-h-[56px] max-w-2xl items-center justify-between gap-2 px-4 py-2">
          <ApartsLogo width={112} />
          <div className="flex gap-1 rounded-lg border border-edge-subtle bg-bg-subtle p-0.5 text-[12px] font-semibold">
            <button
              type="button"
              aria-pressed={tab === "profile"}
              onClick={() => setTab("profile")}
              className={`min-h-[34px] rounded-md px-3 ${tab === "profile" ? "bg-surface text-fg-primary shadow-xs" : "text-fg-secondary"}`}
            >
              Profile
            </button>
            <button
              type="button"
              aria-pressed={tab === "owner_area"}
              onClick={() => setTab("owner_area")}
              className={`min-h-[34px] rounded-md px-3 ${tab === "owner_area" ? "bg-surface text-fg-primary shadow-xs" : "text-fg-secondary"}`}
            >
              Owner Area
            </button>
          </div>
        </div>
      </header>

      <main>
        {recoveryEmail !== null ? (
          <ForgotPasswordFlow
            initialEmail={recoveryEmail}
            onBackToLogin={() => setRecoveryEmail(null)}
          />
        ) : tab === "profile" && session ? (
          <UserProfilePage
            session={session}
            isOnline={isOnline}
            onChangePassword={() => setRecoveryEmail(session.user.identifier)}
            onSimulateExpiry={simulateSessionExpiry}
            onLogoutConfirmed={() => {
              setRecoveryEmail(null);
              signOut();
            }}
          />
        ) : (
          <RoleGuard allowedRoles={["owner"]}>
            <div className="mx-auto max-w-md px-4 py-10 text-center">
              <h2 className="text-[19px] font-bold text-fg-primary">
                Owner-Only Preview Area
              </h2>
              <p className="mt-2 text-[13px] text-fg-secondary">
                Visible only when signed in with the Owner role. Switch to Staff
                Demo to verify AccessDeniedPage.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => setTab("profile")}
                className="mt-5 min-h-touch"
              >
                Back to Profile
              </Button>
            </div>
          </RoleGuard>
        )}
      </main>
    </div>
  );

  return (
    <GuestRoute
      authenticatedFallback={
        <ProtectedRoute
          fallback={guestView}
          onReturnToLogin={() => setRecoveryEmail(null)}
        >
          {authenticatedView}
        </ProtectedRoute>
      }
    >
      {guestView}
    </GuestRoute>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <AuthPreviewInner />
    </AuthProvider>
  </StrictMode>,
);
