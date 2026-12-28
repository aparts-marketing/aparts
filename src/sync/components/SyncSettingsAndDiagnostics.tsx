import { Check, Copy, Smartphone } from "lucide-react";
import { useState } from "react";
import { Button, StatusBadge } from "../../design-system";
import { MULTI_DEVICE_SCENARIOS } from "../conflictData";
import { buildSanitizedDiagnosticsText } from "../conflictLogic";
import type { SyncConflictRecord, SyncPreferences } from "../conflictTypes";
import type {
  SimulatedNetworkState,
  StorageEstimateInfo,
  SyncStateSnapshot,
} from "../types";

export function MultiDeviceScenariosView({
  onOpenConflicts,
}: {
  onOpenConflicts: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-xl border border-info-border bg-info-soft px-3.5 py-2.5 text-[12px] text-info-text">
        Simulated scenarios across <strong>Owner Mobile</strong>,{" "}
        <strong>Employee Mobile</strong>, and <strong>Shop Computer</strong>.
        DEMO data only.
      </p>

      <ul className="flex flex-col gap-2">
        {MULTI_DEVICE_SCENARIOS.map((sc) => (
          <li
            key={sc.id}
            className="rounded-xl border border-edge-subtle bg-surface p-3.5 text-[13px]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-fg-primary">{sc.title}</p>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-fg-muted">
                <Smartphone size={12} /> {sc.devices.join(" · ")}
              </span>
            </div>
            <p className="mt-1 text-[12px] text-fg-secondary">
              {sc.description}
            </p>
            <p className="mt-1.5 text-[11px] font-medium text-fg-brand">
              Rule: {sc.outcomeRule}
            </p>
          </li>
        ))}
      </ul>

      <Button
        type="button"
        variant="primary"
        onClick={onOpenConflicts}
        className="min-h-touch w-full"
      >
        Open Conflict Resolution Center
      </Button>
    </div>
  );
}

export function SyncSettingsView({
  preferences,
  onChange,
}: {
  preferences: SyncPreferences;
  onChange: (next: SyncPreferences) => void;
}) {
  const rows: {
    key: keyof SyncPreferences;
    label: string;
    note: string;
    futureBackend?: boolean;
  }[] = [
    {
      key: "manualSyncOnly",
      label: "Manual Sync Only",
      note: "Only sync when you tap Sync Now.",
    },
    {
      key: "autoSync",
      label: "Automatic Sync (while app is open)",
      note: "Requires future backend API; does not run when closed.",
      futureBackend: true,
    },
    {
      key: "syncOnReconnect",
      label: "Sync When Connection Returns",
      note: "Triggers when browser comes back online (future service worker).",
      futureBackend: true,
    },
    {
      key: "wifiOnlyPhotos",
      label: "Wi-Fi Preferred Photo Uploads",
      note: "Saves mobile data when uploading compressed product photos.",
      futureBackend: true,
    },
    {
      key: "notifyOnFailure",
      label: "Sync Failure Notifications",
      note: "Show in-app alert if queued items fail.",
    },
    {
      key: "pendingReminders",
      label: "Pending Operation Reminders",
      note: "Warn before clearing browser data with unsynced records.",
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <ul className="divide-y divide-edge-subtle overflow-hidden rounded-xl border border-edge-subtle bg-surface">
        {rows.map((r) => (
          <li
            key={r.key}
            className="flex items-start justify-between gap-3 px-4 py-3 text-[13px]"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-fg-primary">{r.label}</span>
                {r.futureBackend && (
                  <StatusBadge variant="neutral">Future SW/API</StatusBadge>
                )}
              </div>
              <p className="text-[12px] text-fg-secondary">{r.note}</p>
            </div>
            <input
              type="checkbox"
              aria-label={r.label}
              checked={preferences[r.key]}
              onChange={(e) =>
                onChange({ ...preferences, [r.key]: e.target.checked })
              }
              className="mt-1 h-5 w-5 shrink-0 accent-[var(--brand-primary)]"
            />
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-fg-muted">
        Background sync when the browser is closed is NOT guaranteed and
        requires future service worker &amp; server integration.
      </p>
    </div>
  );
}

export function SyncDiagnosticsView({
  browserOnline,
  simulatedNetwork,
  storage,
  state,
  conflicts,
}: {
  browserOnline: boolean;
  simulatedNetwork: SimulatedNetworkState;
  storage: StorageEstimateInfo;
  state: SyncStateSnapshot;
  conflicts: readonly SyncConflictRecord[];
}) {
  const [copied, setCopied] = useState(false);

  const text = buildSanitizedDiagnosticsText({
    browserOnline,
    simulatedNetwork,
    storage,
    state,
    conflicts,
  });

  const handleCopy = async () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      } catch {
        // Ignore
      }
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <pre className="overflow-x-auto rounded-xl border border-edge-subtle bg-surface p-4 text-[12px] leading-5 text-fg-primary whitespace-pre-wrap">
        {text}
      </pre>
      <Button
        type="button"
        variant="primary"
        leadingIcon={copied ? <Check /> : <Copy />}
        onClick={() => void handleCopy()}
        className="min-h-touch w-full"
      >
        {copied ? "Diagnostics Copied" : "Copy Diagnostics"}
      </Button>
      <p className="text-center text-[11px] text-fg-muted">
        Personal info, transaction payloads, passwords, API keys, and tokens are
        strictly excluded.
      </p>
    </div>
  );
}
