import { AlertTriangle, HardDrive } from "lucide-react";
import { StatusBadge } from "../../design-system";
import { formatBytesCompact } from "../SyncService";
import type { StorageEstimateInfo } from "../types";

export interface StorageUsageCardProps {
  storage: StorageEstimateInfo;
  pendingImageUploads: number;
}

/**
 * Displays REAL browser storage estimates via navigator.storage.estimate()
 * clearly separated from simulated queue image upload counts.
 */
export function StorageUsageCard({
  storage,
  pendingImageUploads,
}: StorageUsageCardProps) {
  const availableBytes =
    storage.quotaBytes !== null && storage.usageBytes !== null
      ? Math.max(0, storage.quotaBytes - storage.usageBytes)
      : null;

  return (
    <section className="rounded-xl border border-edge-subtle bg-surface p-4 text-[13px]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <HardDrive size={17} className="text-fg-brand" />
          <h2 className="text-[14px] font-bold text-fg-primary">
            Local Device Storage
          </h2>
        </div>
        <StatusBadge
          variant={storage.indexedDbAvailable ? "success" : "error"}
        >
          {storage.indexedDbAvailable ? "IndexedDB OK" : "No IndexedDB"}
        </StatusBadge>
      </div>

      {storage.warningLevel !== "ok" && storage.warningLevel !== "unknown" && (
        <p className="mt-2 flex items-center gap-1.5 rounded-lg border border-warning-border bg-warning-soft px-2.5 py-1.5 text-[12px] text-warning-text">
          <AlertTriangle size={14} className="shrink-0" />
          <span>
            Storage usage is {storage.warningLevel}. Local data is never deleted
            automatically.
          </span>
        </p>
      )}

      <dl className="mt-3 grid grid-cols-2 gap-2.5 text-[12px] sm:grid-cols-4">
        <div>
          <dt className="text-fg-muted">Used (Real est.)</dt>
          <dd className="ds-numeric font-bold text-fg-primary">
            {formatBytesCompact(storage.usageBytes)}
          </dd>
        </div>
        <div>
          <dt className="text-fg-muted">Available (Real est.)</dt>
          <dd className="ds-numeric font-bold text-fg-primary">
            {formatBytesCompact(availableBytes)}
          </dd>
        </div>
        <div>
          <dt className="text-fg-muted">Persistent Storage</dt>
          <dd className="font-bold text-fg-primary">
            {storage.isPersisted === null
              ? "Unknown"
              : storage.isPersisted
                ? "Granted"
                : "Not granted"}
          </dd>
        </div>
        <div>
          <dt className="text-fg-muted">Pending Photos (DEMO)</dt>
          <dd className="ds-numeric font-bold text-fg-brand">
            {pendingImageUploads}
          </dd>
        </div>
      </dl>

      {storage.usagePercent !== null && (
        <div className="mt-3">
          <div className="h-2 w-full overflow-hidden rounded-full bg-bg-subtle">
            <div
              className={[
                "h-full rounded-full",
                storage.warningLevel === "critical"
                  ? "bg-error-text"
                  : storage.warningLevel === "high"
                    ? "bg-warning-text"
                    : "bg-brand-primary",
              ].join(" ")}
              style={{ width: `${Math.min(100, Math.max(2, storage.usagePercent))}%` }}
            />
          </div>
          <p className="mt-1 text-[11px] text-fg-muted">
            {storage.usagePercent}% of estimated browser quota used.
          </p>
        </div>
      )}
    </section>
  );
}
