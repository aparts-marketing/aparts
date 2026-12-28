import "../design-system/tokens.css";
import { RotateCcw } from "lucide-react";
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrandLogo } from "../brand/BrandLogo";
import { parseStockLaunchParams } from "./integration";
import { StockManagementApp } from "./StockManagementApp";
import type { StockPermissionRole } from "./types";

function StockManagementPreview() {
  const [role, setRole] = useState<StockPermissionRole>("owner");
  const [resetSignal, setResetSignal] = useState(0);
  const launch = parseStockLaunchParams(
    typeof window !== "undefined" ? window.location.search : "",
  );

  return (
    <div className="min-h-[100dvh] bg-canvas text-fg-primary">
      <header className="sticky top-0 z-30 border-b border-edge-subtle bg-surface px-4 py-3">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <BrandLogo variant="light" height={26} />
            <span className="hidden rounded-full bg-bg-subtle px-2.5 py-0.5 text-[11px] font-semibold text-fg-muted sm:inline-flex">
              Phase 10 Preview
            </span>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Preview role"
              value={role}
              onChange={(e) => setRole(e.target.value as StockPermissionRole)}
              className="ds-focus-ring min-h-[38px] rounded-md border border-edge-default bg-surface px-2.5 text-[12px] font-semibold text-fg-primary"
            >
              <option value="owner">Owner</option>
              <option value="employee">Employee</option>
              <option value="viewer">Viewer (Read-only)</option>
            </select>
            <button
              type="button"
              aria-label="Reset Demo"
              onClick={() => setResetSignal((n) => n + 1)}
              className="ds-focus-ring inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-edge-default bg-surface px-2.5 text-[12px] font-semibold text-fg-secondary hover:bg-surface-subtle"
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span className="hidden sm:inline">Reset Demo</span>
            </button>
          </div>
        </div>
      </header>

      <main className="px-4 pt-4">
        <StockManagementApp
          role={role}
          resetSignal={resetSignal}
          initialTab={launch.tab}
          initialSku={launch.sku}
          initialAction={launch.action}
        />
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <StockManagementPreview />
  </StrictMode>,
);
