import {
  Component,
  lazy,
  Suspense,
  type ReactNode,
  StrictMode,
  useEffect,
  useState,
} from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import "../design-system/tokens.css";
const App = lazy(() =>
  (import.meta.env.VITE_AUTH_MODE === "supabase"
    ? import("./LiveApp")
    : import("./App")
  ).then((m) => ({ default: m.App })),
);

class LoadBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="mx-auto max-w-md p-6">
        <h1 className="text-xl font-bold">This page couldn't load</h1>
        <p className="my-4">
          Check your connection and reload to get the latest version.
        </p>
        <button
          className="min-h-11 rounded-xl bg-teal-700 px-4 text-white"
          onClick={() => location.reload()}
        >
          Reload app
        </button>
      </main>
    );
  }
}

function UpdateNotice() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      sessionStorage.removeItem("aparts.startupRetry");
    } catch {}
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    const workers = navigator.serviceWorker;
    let controlled = Boolean(workers.controller);
    let lastCheck = Date.now();
    const changed = () => {
      if (controlled) setReady(true);
      controlled = Boolean(workers.controller);
    };
    const check = () => {
      if (
        document.hidden ||
        !navigator.onLine ||
        Date.now() - lastCheck < 60000
      )
        return;
      lastCheck = Date.now();
      void workers
        .getRegistration()
        .then((reg) => reg?.update())
        .catch(() => {});
    };
    workers.addEventListener("controllerchange", changed);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    void workers
      .register("/sw.js", { updateViaCache: "none" })
      .catch(() =>
        console.warn("Offline startup unavailable. Reopen online to retry."),
      );
    return () => {
      workers.removeEventListener("controllerchange", changed);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
    };
  }, []);
  if (!ready) return null;
  return (
    <aside
      role="status"
      className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-[100] mx-auto max-w-md rounded-xl bg-slate-900 p-4 text-sm text-white shadow-lg"
    >
      <strong>Update available</strong>
      <p>Save your work before reloading.</p>
      <div className="flex gap-3 mt-2">
        <button
          className="rounded-lg px-4 min-h-11 bg-teal-700 font-semibold"
          onClick={() => location.reload()}
        >
          Reload app
        </button>
        <button className="px-3 min-h-11" onClick={() => setReady(false)}>
          Later
        </button>
      </div>
    </aside>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <LoadBoundary>
      <Suspense
        fallback={
          <p
            role="status"
            style={{
              display: "grid",
              minHeight: "100dvh",
              placeItems: "center",
              font: "600 16px system-ui",
              color: "#08776a",
              background: "#f5f7fa",
            }}
          >
            Loading APARTS…
          </p>
        }
      >
        <App />
      </Suspense>
    </LoadBoundary>
    <UpdateNotice />
  </StrictMode>,
);
