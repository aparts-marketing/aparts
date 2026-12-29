import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import "../design-system/tokens.css";
import { App } from "./App";

function UpdateNotice() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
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
    <App />
    <UpdateNotice />
  </StrictMode>,
);
