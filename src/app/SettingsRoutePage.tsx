import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { SettingsApp } from "../settings/SettingsApp";
import {
  AboutApartsView,
  HelpSupportView,
} from "../settings/HelpAndAboutViews";
import { createSettingsPreviewRepository } from "../settings/settingsRepository";
import { hasInternalHistory } from "./routes";
const repo = createSettingsPreviewRepository();
export default function SettingsRoutePage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [settings, setSettings] = useState(() => repo.loadSettings());
  const [notice, setNotice] = useState("");
  const back = () =>
    hasInternalHistory() ? navigate(-1) : navigate("/more", { replace: true });
  return (
    <div className="mx-auto max-w-3xl max-lg:[--settings-bottom:calc(69px+env(safe-area-inset-bottom))]">
      {pathname !== "/settings" && (
        <button
          className="min-h-touch font-semibold text-fg-brand"
          onClick={back}
        >
          ← Back
        </button>
      )}
      {notice && (
        <p role="status" className="text-sm text-fg-brand">
          {notice}
        </p>
      )}
      {pathname === "/about" ? (
        <AboutApartsView onCopyNotice={setNotice} />
      ) : pathname === "/help" ? (
        <HelpSupportView />
      ) : (
        <>
          <p className="mb-2 text-xs text-fg-secondary">
            Demo settings · Saved in this browser only. Use sample data.
          </p>
          <SettingsApp
            role="owner"
            settings={settings}
            callbacks={{
              onOpenStaffManagement: () => navigate("/staff"),
              onOpenActivityHistory: () => navigate("/activity-history"),
              onOpenOfflineSync: () => navigate("/sync"),
              onOpenBackupRestore: () => navigate("/backup"),
            }}
            onSaveSection={(key, value) => {
              setSettings(repo.saveSection(key, value).settings);
            }}
            onResetSection={(key) => setSettings(repo.resetSection(key))}
          />
        </>
      )}
    </div>
  );
}
