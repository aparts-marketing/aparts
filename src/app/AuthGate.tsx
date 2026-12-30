import { lazy, useState, type ReactNode } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { LoginPage } from "../auth/LoginPage";
import { ForgotPasswordFlow } from "../auth/ForgotPasswordFlow";
import { AccessDeniedPage, SessionExpiredPage } from "../auth/RouteGuards";
import { UserProfilePage } from "../auth/UserProfilePage";
import { getRouteMeta } from "./routes";

export function AuthGate({ children }: { children: ReactNode }) {
  const { session, isExpired, isOnline, signOut, signInDemo } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState<string | null>(null);
  if (import.meta.env.VITE_AUTH_MODE !== "supabase") {
    if (isExpired)
      return (
        <SessionExpiredPage
          isOnline={isOnline}
          onReturnToLogin={() => {
            setEmail(null);
            signOut();
          }}
        />
      );
    if (email !== null)
      return (
        <ForgotPasswordFlow
          initialEmail={email}
          onBackToLogin={() => {
            setEmail(null);
            if (session) signOut();
          }}
        />
      );
    if (!session)
      return (
        <LoginPage
          onLoginSuccess={(user, remember) => signInDemo(user.role, remember)}
          onForgotPassword={setEmail}
        />
      );
  }
  if (!session) return null;
  if (pathname === "/login") return <Navigate to="/" replace />;
  const meta = getRouteMeta(decodeURIPath(pathname));
  if (
    (meta && !meta.allowedRoles.includes(session.user.role)) ||
    (!meta && !session.user.isDemo && session.user.role === "admin")
  )
    return <AccessDeniedPage onBack={() => navigate("/", { replace: true })} />;
  return children;
}

function decodeURIPath(path: string) {
  try {
    return decodeURI(path).toLowerCase();
  } catch {
    return "/invalid/path";
  }
}

const PasswordForm = lazy(() => import("../auth/PasswordForm"));
export function SessionProfile() {
  const { session, isOnline, signOut } = useAuth();
  const [change, setChange] = useState(false);
  const navigate = useNavigate();
  const logout = () => {
    signOut();
    if (session?.user.isDemo) navigate("/login", { replace: true });
  };
  if (!session) return null;
  if (change && !session.user.isDemo)
    return <PasswordForm onDone={() => setChange(false)} />;
  if (change && import.meta.env.VITE_AUTH_MODE !== "supabase")
    return (
      <ForgotPasswordFlow
        initialEmail={session.user.identifier}
        onBackToLogin={logout}
      />
    );
  return (
    <UserProfilePage
      session={session}
      isOnline={isOnline}
      onChangePassword={() => setChange(true)}
      onLogoutConfirmed={logout}
    />
  );
}
