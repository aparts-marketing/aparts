import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import "../design-system/tokens.css";
import "./auditPrint.css";
import { ApartsLogo } from "../brand";
import { ActivityHistoryPage } from "./ActivityHistoryPage";
import type { UserRole } from "./types";

function ActivityHistoryPreviewShell() {
  const [role, setRole] = useState<UserRole>("owner");

  return (
    <div className="min-h-[100dvh] bg-canvas text-fg-primary">
      <header className="no-print sticky top-0 z-20 border-b border-edge-subtle bg-surface/95 backdrop-blur">
        <div className="mx-auto flex min-h-[56px] max-w-5xl items-center justify-between gap-2 px-4 py-2 md:px-6">
          <div className="flex items-center gap-2.5">
            <ApartsLogo width={116} />
            <span className="hidden rounded-full border border-edge-default bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-fg-muted sm:inline-flex">
              Audit Logs Preview
            </span>
          </div>

          <div
            role="group"
            aria-label="Preview role"
            className="inline-flex rounded-lg border border-edge-subtle bg-bg-subtle p-0.5"
          >
            {(["owner", "admin"] as const).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={role === r}
                onClick={() => setRole(r)}
                className={[
                  "ds-focus-ring inline-flex min-h-[34px] items-center rounded-md px-2.5 text-[12px] font-semibold transition-colors",
                  role === r
                    ? "bg-surface text-fg-primary shadow-xs"
                    : "text-fg-secondary hover:text-fg-primary",
                ].join(" ")}
              >
                {r === "admin" ? "Staff" : "Owner"}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main>
        <ActivityHistoryPage role={role} />
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ActivityHistoryPreviewShell />
  </StrictMode>,
);
