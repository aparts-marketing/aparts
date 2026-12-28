import "../design-system/tokens.css";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { SalesApp } from "./SalesApp";
import type { SalesDataSourceKind, SalesPermissionRole } from "./types";

function SalesPreview() {
  const [role, setRole] = useState<SalesPermissionRole>("owner");
  const [source, setSource] = useState<SalesDataSourceKind>("sample");
  const [refreshSignal, setRefreshSignal] = useState(0);

  return (
    <div className="min-h-[100dvh] bg-canvas text-fg-primary">
      <header className="sticky top-0 z-30 border-b border-edge-subtle bg-surface px-3 md:px-4 print:hidden">
        <div className="mx-auto flex h-[54px] max-w-5xl items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              aria-label="Back"
              onClick={() => {
                if (window.history.length > 1) window.history.back();
              }}
              className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-primary hover:bg-bg-subtle"
            >
              <ArrowLeft size={20} aria-hidden="true" />
            </button>
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate text-[16px] font-bold text-fg-primary">
                  Sales
                </h1>
                <span className="shrink-0 rounded-full bg-info-soft px-2 py-0.5 text-[10px] font-semibold text-info-text">
                  {source === "sample" ? "Sample" : "Phase 12"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <select
              aria-label="Preview role"
              value={role}
              onChange={(e) => setRole(e.target.value as SalesPermissionRole)}
              className="ds-focus-ring min-h-[36px] rounded-md border border-edge-default bg-surface px-2 text-[12px] font-semibold text-fg-primary"
            >
              <option value="owner">Owner</option>
              <option value="employee">Staff</option>
              <option value="viewer">View</option>
            </select>
            <button
              type="button"
              aria-label="Refresh sales"
              title="Refresh sales"
              onClick={() => setRefreshSignal((n) => n + 1)}
              className="ds-focus-ring inline-flex h-[36px] w-[36px] items-center justify-center rounded-md border border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle"
            >
              <RefreshCw size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main className="px-3 pt-2.5 md:px-4 md:pt-3">
        <SalesApp
          role={role}
          onDataSourceChange={setSource}
          refreshSignal={refreshSignal}
        />
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SalesPreview />
  </StrictMode>,
);
