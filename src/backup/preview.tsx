import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import "../design-system/tokens.css";
import { ApartsLogo } from "../brand";
import { BackupCenterPage } from "./BackupCenterPage";

function BackupPreviewShell() {
  return (
    <div className="min-h-[100dvh] bg-canvas text-fg-primary">
      <header className="sticky top-0 z-20 border-b border-edge-subtle bg-surface/95 backdrop-blur">
        <div className="mx-auto flex min-h-[56px] max-w-4xl items-center justify-between gap-2 px-4 py-2 md:px-6">
          <div className="flex items-center gap-2.5">
            <ApartsLogo width={116} />
            <span className="hidden rounded-full border border-edge-default bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-fg-muted sm:inline-flex">
              Backup Preview
            </span>
          </div>
        </div>
      </header>
      <main>
        <BackupCenterPage />
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BackupPreviewShell />
  </StrictMode>,
);
