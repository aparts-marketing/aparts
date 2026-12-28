import { StatusBadge } from "../../design-system";
import { formatBackupBytes } from "../backupExportService";
import type {
  BackupMode,
  BackupModuleDescriptor,
  BackupModuleId,
} from "../backupTypes";

export interface BackupModuleSelectorProps {
  mode: BackupMode;
  modules: readonly BackupModuleDescriptor[];
  selectedIds: readonly BackupModuleId[];
  onChangeMode: (mode: BackupMode) => void;
  onToggleModule: (id: BackupModuleId) => void;
}

export function BackupModuleSelector({
  mode,
  modules,
  selectedIds,
  onChangeMode,
  onToggleModule,
}: BackupModuleSelectorProps) {
  const selectedSet = new Set(selectedIds);

  return (
    <section className="rounded-xl border border-edge-subtle bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[14px] font-bold text-fg-primary">
          Backup Selection
        </h2>

        <div
          role="group"
          aria-label="Backup mode"
          className="inline-flex rounded-lg border border-edge-subtle bg-bg-subtle p-0.5"
        >
          {(
            [
              { id: "full", label: "Full Backup" },
              { id: "custom", label: "Custom" },
            ] as const
          ).map((opt) => {
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                data-testid={`backup-mode-${opt.id}`}
                onClick={() => onChangeMode(opt.id)}
                className={[
                  "ds-focus-ring inline-flex min-h-[36px] items-center rounded-md px-3 text-[12px] font-semibold transition-colors",
                  active
                    ? "bg-brand-primary text-fg-on-brand shadow-xs"
                    : "text-fg-secondary hover:text-fg-primary",
                ].join(" ")}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <ul className="mt-3 divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle">
        {modules.map((mod) => {
          const checked = mod.available && (mode === "full" || selectedSet.has(mod.id));
          const disabled = !mod.available || mode === "full";
          return (
            <li key={mod.id}>
              <label
                className={[
                  "flex min-h-[56px] items-start gap-3 px-3 py-2.5 text-[13px]",
                  !mod.available
                    ? "cursor-not-allowed bg-bg-subtle/60 opacity-75"
                    : disabled
                      ? "bg-surface"
                      : "cursor-pointer bg-surface hover:bg-surface-subtle",
                ].join(" ")}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => onToggleModule(mod.id)}
                  className="mt-1 h-5 w-5 shrink-0 accent-[var(--brand-primary)]"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-fg-primary">
                      {mod.label}
                    </span>
                    {!mod.available && (
                      <StatusBadge variant="neutral">Unavailable</StatusBadge>
                    )}
                  </span>
                  <span className="block text-[11px] text-fg-secondary">
                    {mod.available
                      ? mod.description
                      : mod.unavailableReason ?? "Module data not available."}
                  </span>
                </span>
                {mod.available && (
                  <span className="ds-numeric shrink-0 text-right text-[11px] text-fg-muted">
                    <span className="block font-bold text-fg-primary">
                      {mod.recordCount}
                    </span>
                    <span>{formatBackupBytes(mod.estimatedBytes)}</span>
                  </span>
                )}
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
