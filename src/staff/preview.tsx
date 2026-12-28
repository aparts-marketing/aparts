import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import "../design-system/tokens.css";
import { RotateCcw } from "lucide-react";
import { BrandLogo } from "../brand";
import StaffApp from "./StaffApp";
import type { StaffRole } from "./types";
import { createStaffPreviewRepository } from "./staffRepository";
function StaffPreviewApp() {
  const [role, setRole] = useState<StaffRole>("owner");
  const [version, setVersion] = useState(0);
  function handleReset() {
    createStaffPreviewRepository().resetDemoData();
    setVersion((v) => v + 1);
  }
  return (
    <div className="flex min-h-[100dvh] w-full flex-col overflow-x-clip bg-canvas text-fg-primary">
      <header className="border-b border-edge-subtle bg-surface pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex min-h-[58px] w-full max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-2">
          <div className="flex items-center gap-2.5">
            <BrandLogo variant="light" width={112} />
            <span className="hidden rounded-full border border-edge-subtle bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-fg-secondary sm:inline-flex">
              Staff Preview (Demo)
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <div
              role="group"
              aria-label="Preview role"
              className="inline-flex rounded-md border border-edge-default bg-surface-subtle p-0.5"
            >
              {(
                [
                  ["owner", "Owner"],
                  ["admin", "Employee"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={role === val}
                  data-testid={`staff-preview-role-${val}`}
                  onClick={() => setRole(val)}
                  className={[
                    "ds-focus-ring inline-flex min-h-[36px] items-center rounded px-2.5 text-[12px] font-semibold",
                    role === val
                      ? "bg-brand-primary text-fg-inverse shadow-xs"
                      : "text-fg-secondary hover:text-fg-primary",
                  ].join(" ")}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              aria-label="Reset sample staff"
              onClick={handleReset}
              className="ds-focus-ring inline-flex h-[40px] w-[40px] items-center justify-center rounded-md border border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle"
            >
              <RotateCcw size={17} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-3.5 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <StaffApp key={version} role={role} />
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <StaffPreviewApp />
  </StrictMode>,
);
