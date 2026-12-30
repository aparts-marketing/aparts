import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { AuthResult, LoginCredentials, UserRole } from "./authTypes";
import { authenticateDemoUser, createDemoSession } from "./demoAuthService";
import {
  clearDemoSession,
  createDemoSessionRecord,
  isSessionExpired,
  loadDemoSession,
  persistDemoSession,
  sanitizeRedirectPath,
  type DemoSessionRecord,
} from "./sessionService";

export interface AuthContextValue {
  session: DemoSessionRecord | null;
  isAuthenticated: boolean;
  isExpired: boolean;
  isOnline: boolean;
  redirectAfterLogin: string;
  setRedirectAfterLogin: (path: string) => void;
  signIn: (credentials: LoginCredentials) => Promise<AuthResult>;
  signInDemo: (role: UserRole, rememberMe?: boolean) => void;
  signOut: () => void;
  simulateSessionExpiry: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  children: ReactNode;

  /** Optional custom session TTL (ms) for testing or configuration. */
  defaultTtlMs?: number;
  /** Optional online override for testing. */
  isOnlineOverride?: boolean;
}

/**
 * Reusable demonstration AuthProvider (Phase 22.3).
 * Provides NO production security — real deployments require server-side auth.
 */
export function AuthProvider({
  children,
  defaultTtlMs,
  isOnlineOverride,
}: AuthProviderProps) {
  const [initial] = useState(() => loadDemoSession());
  const [session, setSession] = useState<DemoSessionRecord | null>(
    initial.session,
  );
  const [isExpired, setIsExpired] = useState<boolean>(initial.expired);
  const [redirectAfterLogin, setRedirectState] = useState<string>("/");
  const browserOnline = useBrowserOnline();
  const isOnline = isOnlineOverride ?? browserOnline;

  // Lightweight periodic expiry check while signed in.
  useEffect(() => {
    if (!session || isExpired) return;
    const timer = window.setInterval(() => {
      if (isSessionExpired(session)) {
        setIsExpired(true);
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [isExpired, session]);

  const setRedirectAfterLogin = useCallback((path: string) => {
    setRedirectState(sanitizeRedirectPath(path, "/"));
  }, []);

  const signIn = useCallback(
    async (credentials: LoginCredentials): Promise<AuthResult> => {
      const res = await authenticateDemoUser(credentials, { isOnline });
      if (!res.ok) return res;
      const record = createDemoSessionRecord(
        res.user,
        credentials.rememberMe,
        defaultTtlMs ? { ttlMs: defaultTtlMs } : undefined,
      );
      persistDemoSession(record);
      setSession(record);
      setIsExpired(false);
      return res;
    },
    [defaultTtlMs, isOnline],
  );

  const signInDemo = useCallback(
    (role: UserRole, rememberMe = false) => {
      if (!isOnline || !navigator.onLine) return;
      const user = createDemoSession(role);
      const record = createDemoSessionRecord(
        user,
        rememberMe,
        defaultTtlMs ? { ttlMs: defaultTtlMs } : undefined,
      );
      persistDemoSession(record);
      setSession(record);
      setIsExpired(false);
    },
    [defaultTtlMs, isOnline],
  );

  const signOut = useCallback(() => {
    clearDemoSession();
    setSession(null);
    setIsExpired(false);
    setRedirectState("/");
  }, []);

  const simulateSessionExpiry = useCallback(() => {
    if (!session) return;
    const expiredRecord: DemoSessionRecord = {
      ...session,
      expiresAtMs: Date.now() - 1000,
    };
    persistDemoSession(expiredRecord);
    setSession(expiredRecord);
    setIsExpired(true);
  }, [session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isAuthenticated: Boolean(session) && !isExpired,
      isExpired,
      isOnline,
      redirectAfterLogin,
      setRedirectAfterLogin,
      signIn,
      signInDemo,
      signOut,
      simulateSessionExpiry,
    }),
    [
      isExpired,
      isOnline,
      redirectAfterLogin,
      session,
      setRedirectAfterLogin,
      signIn,
      signInDemo,
      signOut,
      simulateSessionExpiry,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider.");
  }
  return ctx;
}

function useBrowserOnline() {
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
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

  return browserOnline;
}

function unavailable(): never {
  throw Error("Use Supabase authentication");
}
export function LiveProvider({
  children,
  session,
  signOut,
}: {
  children: ReactNode;
  session: DemoSessionRecord;
  signOut: () => void;
}) {
  const isOnline = useBrowserOnline();
  return (
    <AuthContext.Provider
      value={{
        session,
        signOut,
        isOnline,
        isAuthenticated: true,
        isExpired: false,
        redirectAfterLogin: "/",
        setRedirectAfterLogin: unavailable,
        signIn: unavailable,
        signInDemo: unavailable,
        simulateSessionExpiry: unavailable,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
