import { StrictMode, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import "../design-system/tokens.css";
import { X } from "lucide-react";
import { BrandLogo } from "../brand";
import type { UserRole } from "../more/menuConfig";
import { SettingsApp } from "./SettingsApp";
import { createSettingsPreviewRepository } from "./settingsRepository";
import type { AppSettings, EditableSettingsSectionKey } from "./types";

const repo = createSettingsPreviewRepository();

function SettingsPreviewApp() {
  const [role, setRole] = useState<UserRole>("owner");
  const [settings, setSettings] = useState<AppSettings>(() =>
    repo.loadSettings(),
  );
  const [toast, setToast] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setToast(null);
      timerRef.current = null;
    }, 2800);
  };

  const handleSave = <K extends EditableSettingsSectionKey>(
    section: K,
    nextValue: AppSettings[K],
  ) => {
    const res = repo.saveSection(section, nextValue);
    setSettings(res.settings);
    showToast(
      res.changedKeys.length > 0
        ? `Saved ${res.changedKeys.length} changed setting(s).`
        : "No changes to save.",
    );
  };

  const handleReset = (section: EditableSettingsSectionKey) => {
    const updated = repo.resetSection(section);
    setSettings(updated);
    showToast("Section reset to defaults.");
  };

  return (
    <div className="flex min-h-[100dvh] w-full flex-col overflow-x-clip bg-canvas text-fg-primary">
      <header className="border-b border-edge-subtle bg-surface pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex min-h-[58px] w-full max-w-3xl items-center justify-between gap-2 px-4 py-2">
          <div className="flex items-center gap-2.5">
            <BrandLogo variant="light" width={112} />
            <span className="hidden rounded-full border border-edge-subtle bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-fg-secondary sm:inline-flex">
              Settings Preview
            </span>
          </div>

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
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-3.5 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <SettingsApp
          role={role}
          settings={settings}
          onSaveSection={handleSave}
          onResetSection={handleReset}
        />
      </main>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center justify-between gap-2 rounded-lg bg-secondary px-4 py-2.5 text-[13px] font-medium text-fg-inverse shadow-md"
        >
          <span className="truncate">{toast}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setToast(null)}
            className="inline-flex h-8 w-8 items-center justify-center rounded text-white/80"
          >
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SettingsPreviewApp />
  </StrictMode>,
);
