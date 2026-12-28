import { DatabaseBackup, ShieldAlert } from "lucide-react";
import { StatusBadge } from "../../design-system";
import { formatBackupBytes } from "../backupExportService";
import type { BackupSummarySnapshot } from "../backupTypes";

export interface BackupStatusCardProps {
  summary: BackupSummarySnapshot;
}

export function BackupStatusCard({ summary }: BackupStatusCardProps) {
  const formattedLast = summary.lastBackupAt
    ? new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kolkata",
      }).format(new Date(summary.lastBackupAt))
    : "Never backed up";

  const statusMeta =
    summary.lastBackupStatus === "completed"
      ? { label: "Completed", variant: "success" as const }
      : summary.lastBackupStatus === "failed"
        ? { label: "Failed", variant: "error" as const }
        : { label: "No Backup Yet", variant: "warning" as const };

  return (
    <section
      aria-label="Backup status summary"
      className="rounded-xl border border-edge-subtle bg-surface p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-primary-soft text-fg-brand">
            <DatabaseBackup size={20} strokeWidth={2} />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Last Backup
            </p>
            <p className="text-[14px] font-bold text-fg-primary">
              {formattedLast}
            </p>
          </div>
        </div>
        <StatusBadge variant={statusMeta.variant}>{statusMeta.label}</StatusBadge>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-edge-subtle bg-edge-subtle sm:grid-cols-3">
        <div className="bg-surface-subtle px-3 py-2">
          <dt className="text-[10px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Estimated Size
          </dt>
          <dd className="ds-numeric mt-0.5 text-[15px] font-bold text-fg-primary">
            {formatBackupBytes(summary.totalEstimatedBytes)}
          </dd>
        </div>
        <div className="bg-surface-subtle px-3 py-2">
          <dt className="text-[10px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Available Records
          </dt>
          <dd className="ds-numeric mt-0.5 text-[15px] font-bold text-fg-brand">
            {summary.totalAvailableRecords}
          </dd>
        </div>
        <div className="col-span-2 bg-surface-subtle px-3 py-2 sm:col-span-1">
          <dt className="text-[10px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Unsynced Records
          </dt>
          <dd className="ds-numeric mt-0.5 text-[15px] font-bold text-fg-primary">
            {summary.unsyncedCount === null ? (
              <span className="text-[12px] font-semibold text-fg-muted">
                Not connected
              </span>
            ) : (
              summary.unsyncedCount
            )}
          </dd>
        </div>
      </dl>

      {summary.unsyncedCount !== null && summary.unsyncedCount > 0 && (
        <p className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-warning-border bg-warning-soft px-2.5 py-2 text-[12px] text-warning-text">
          <ShieldAlert size={15} className="mt-0.5 shrink-0" />
          <span>
            {summary.unsyncedCount} unsynced record(s) found. Include{" "}
            <strong>Pending Sync Operations</strong> in your backup before
            clearing browser data.
          </span>
        </p>
      )}
    </section>
  );
}
