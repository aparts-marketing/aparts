import { read, scope } from "../offline/store";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseClient } from "../supabase/client";
import { AuthProvider } from "./AuthContext";
import type { DemoSessionRecord } from "./sessionService";
import PasswordForm from "./PasswordForm";
import { ApartsLogo } from "../brand";
import { Button } from "../design-system";

export default function LiveAuth({ children }: { children: ReactNode }) {
  let client;
  try {
    if (import.meta.env.VITE_AUTH_MODE === "supabase")
      client = getSupabaseClient();
  } catch {
    client = undefined;
  }
  if (!client)
    return (
      <p role="alert">
        Sign-in configuration is unavailable. Contact the shop owner.
      </p>
    );
  return <SessionGate client={client}>{children}</SessionGate>;
}

const marker = "aparts.validated." + import.meta.env.VITE_SUPABASE_URL;
function clearMarker() {
  try {
    localStorage.removeItem(marker);
  } catch {}
}
async function profile(
  client: SupabaseClient,
  session: Session,
  signal: AbortSignal,
) {
  const online = navigator.onLine;
  const fingerprint = Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(session.access_token),
      ),
    ),
  ).join(".");
  const id = session.user.id;
  if (!online) {
    const saved = JSON.parse(localStorage.getItem(marker) ?? "null");
    if (
      saved?.id === id &&
      saved.fingerprint === fingerprint &&
      (await read(scope(saved)))
    )
      return {
        data: {
          id,
          role: saved.role,
          display_name: "Offline user",
          active: true,
        },
        error: null,
        fingerprint,
        online,
      };
    throw Error();
  }
  const result = await client
    .from("profiles")
    .select("id,display_name,role,active")
    .eq("id", id)
    .eq("active", true)
    .abortSignal(signal)
    .maybeSingle();
  return { ...result, fingerprint, online };
}
function SessionGate({
  client,
  children,
}: {
  client: SupabaseClient;
  children: ReactNode;
}) {
  const [account, setAccount] = useState<DemoSessionRecord | null>(null);
  const [state, setState] = useState<
    "loading" | "login" | "reset" | "blocked" | "ready"
  >("loading");
  const [message, setMessage] = useState("");
  const [forgot, setForgot] = useState(false);
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const recovery = useRef(location.pathname === "/reset-password");
  const signingOut = useRef(false);

  async function logout() {
    if (
      account &&
      (await read(scope(account.user)).catch(() => ({ count: 1 })))?.count &&
      !confirm(
        "Pending changes may still be on this device. Sign out and keep them encrypted?",
      )
    )
      return;
    clearMarker();
    signingOut.current = true;
    ++generation.current;
    setAccount(null);
    setState("loading");
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
      location.replace("/login");
    } catch {
      setMessage("Sign-out could not finish. Reconnect and retry.");
      setState("blocked");
    } finally {
      signingOut.current = false;
    }
  }

  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    let current: Session | null = null;
    let pending: AbortController | undefined;
    function block() {
      setAccount(null);
      setState("blocked");
      setMessage(
        "Could not verify an active shop profile. Check your connection or contact the owner.",
      );
    }
    async function validate(session: Session, version: number) {
      try {
        pending = new AbortController();
        const { data, error, fingerprint, online } = await profile(
          client,
          session,
          pending.signal,
        );
        if (version !== generation.current) return;
        if (
          error ||
          !data?.active ||
          data.id !== session.user.id ||
          !["owner", "admin"].includes(data.role) ||
          (session.expires_at ?? 0) * 1000 <= Date.now()
        ) {
          if (online && !error) clearMarker();
          return block();
        }
        // Only the most recent validated session may authorize an offline restart.
        if (online && !recovery.current)
          try {
            localStorage.setItem(
              marker,
              JSON.stringify({ id: data.id, role: data.role, fingerprint }),
            );
          } catch {}

        const signedInAt =
          session.user.last_sign_in_at ?? session.user.created_at;
        setAccount({
          user: {
            id: data.id,
            displayName: data.display_name,
            role: data.role,
            identifier: session.user.email ?? "",
            isDemo: false,
            signedInAt,
          },
          status: "active",
          rememberMe: true,
          lastLoginAt: signedInAt,
          expiresAtMs: (session.expires_at ?? 0) * 1000,
        });
        setState(recovery.current ? "reset" : "ready");
      } catch {
        if (version === generation.current) block();
      }
    }
    function update(session: Session | null) {
      if (!active || signingOut.current) return;
      const version = ++generation.current;
      pending?.abort();
      window.clearTimeout(timer);
      if (current?.user.id !== session?.user.id) {
        setAccount(null);
        setState("loading");
      }
      current = session;
      if (!session) {
        setAccount(null);
        setState("login");
        return;
      }
      const remaining = (session.expires_at ?? 0) * 1000 - Date.now();
      if (remaining <= 0) {
        block();
        return;
      }
      timer = window.setTimeout(() => {
        ++generation.current;
        block();
      }, remaining);
      // Defer database access until the auth callback releases its lock.
      window.setTimeout(() => {
        if (active && generation.current === version)
          void validate(session, version);
      }, 0);
    }
    const { data } = client.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") recovery.current = true;
      if (event === "SIGNED_OUT") {
        clearMarker();
        recovery.current = false;
      }
      update(session);
    });
    const refresh = () => {
      if (
        current &&
        (navigator.onLine || (current.expires_at ?? 0) * 1000 <= Date.now())
      )
        update(current);
    };
    const interval = window.setInterval(refresh, 60000);
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      pending?.abort();
      ++generation.current;
      data.subscription.unsubscribe();
      window.clearInterval(interval);
      window.clearTimeout(timer);
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [client]);

  if (state === "loading")
    return (
      <p role="status" className="p-6">
        Checking your session…
      </p>
    );
  if (state === "reset" && account) return <PasswordForm onDone={logout} />;
  if (state === "ready" && account)
    return (
      <AuthProvider
        key={account.user.id + account.user.role}
        live={{ session: account, signOut: logout }}
      >
        {children}
      </AuthProvider>
    );
  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg-subtle p-4">
      <form
        className="flex w-full max-w-sm flex-col gap-4 rounded-2xl border border-edge-subtle bg-surface p-5 shadow-sm"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || state === "blocked") return;
          const fields = new FormData(e.currentTarget);
          const email = String(fields.get("email")).trim();
          setMessage("");
          setBusy(true);
          try {
            if (forgot) {
              const { error } = await client.auth.resetPasswordForEmail(email, {
                redirectTo: location.origin + "/reset-password",
              });
              if (error) throw error;
              setMessage(
                "If the account exists, check your email for a reset link.",
              );
            } else {
              recovery.current = false;
              const { error } = await client.auth.signInWithPassword({
                email,
                password: String(fields.get("password")),
              });
              if (error) throw error;
            }
          } catch {
            setMessage(
              forgot
                ? "Unable to request a reset. Please try again."
                : "Sign-in failed. Check your email, password and connection.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <ApartsLogo width={144} />
        <h1 className="text-xl font-bold">
          {state === "blocked"
            ? "Access unavailable"
            : forgot
              ? "Reset password"
              : "Sign in"}
        </h1>
        {message && (
          <p role="status" className="text-sm">
            {message}
          </p>
        )}
        {state === "blocked" ? (
          <>
            <Button type="button" onClick={() => location.reload()}>
              Retry
            </Button>
            <Button type="button" variant="outline" onClick={logout}>
              Sign out
            </Button>
          </>
        ) : (
          <>
            <label>
              Email
              <input
                className="mt-1 w-full rounded-lg border border-edge-default p-3"
                name="email"
                type="email"
                required
                autoComplete="username"
              />
            </label>
            {!forgot && (
              <label>
                Password
                <input
                  className="mt-1 w-full rounded-lg border border-edge-default p-3"
                  type="password"
                  name="password"
                  required
                  autoComplete="current-password"
                />
              </label>
            )}
            <Button type="submit" disabled={busy}>
              {busy ? "Please wait…" : forgot ? "Send reset link" : "Sign in"}
            </Button>
            <button
              type="button"
              disabled={busy}
              className="min-h-11 font-semibold text-fg-brand"
              onClick={() => {
                setMessage("");
                setForgot(!forgot);
              }}
            >
              {forgot ? "Back to sign in" : "Forgot password?"}
            </button>
          </>
        )}
      </form>
    </main>
  );
}
