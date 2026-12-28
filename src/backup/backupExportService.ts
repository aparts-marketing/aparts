import type {
  BackupExportProgress,
  BackupFilePayload,
  BackupHistoryEntry,
  BackupMode,
  BackupModuleId,
} from "./backupTypes.ts";
import type { CollectedBackupDataset } from "./backupRepository.ts";
import { saveLocalBackupPayload } from "./backupPhase213Service.ts";

export const BACKUP_APP_VERSION = "0.1.0-prototype";
export const BACKUP_SCHEMA_VERSION = "1.0.0";

const SENSITIVE_KEY_PATTERN =
  /(password|passwd|pin|token|secret|api[_-]?key|session|credential|cookie|authorization)/i;

const EXCLUDED_SENSITIVE_CATEGORIES = [
  "passwords",
  "authentication tokens",
  "secrets",
  "session credentials",
  "unrelated browser storage",
] as const;

/** Recursively removes sensitive credential/secret fields before exporting JSON. */
export function sanitizeBackupValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sanitizeBackupValue);
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        continue;
      }
      out[k] = sanitizeBackupValue(v);
    }
    return out;
  }
  return value;
}

/** Formats backup filename as `APARTS_Backup_YYYY-MM-DD_HH-mm-ss.json`. */
export function formatBackupFilename(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  return `APARTS_Backup_${y}-${m}-${d}_${hh}-${mm}-${ss}.json`;
}

export function formatBackupBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function buildBackupPayload(params: {
  dataset: CollectedBackupDataset;
  mode: BackupMode;
  selectedModules: readonly BackupModuleId[];
  now?: Date;
  isDemoData?: boolean;
}): { payload: BackupFilePayload; jsonString: string; filename: string; sizeBytes: number } {
  const {
    dataset,
    mode,
    selectedModules,
    now = new Date(),
    isDemoData = true,
  } = params;

  const availableIds = new Set(
    dataset.modules.filter((m) => m.available).map((m) => m.id),
  );
  const effectiveModules = selectedModules.filter((id) => availableIds.has(id));
  if (effectiveModules.length === 0) {
    throw new Error("Select at least one available module to export.");
  }

  const recordCounts: Partial<Record<BackupModuleId, number>> = {};
  const records: Partial<Record<BackupModuleId, readonly Record<string, unknown>[]>> = {};
  let totalRecords = 0;

  for (const modId of effectiveModules) {
    const raw = dataset.recordsByModule[modId] ?? [];
    const cleaned = sanitizeBackupValue(raw) as readonly Record<string, unknown>[];
    records[modId] = cleaned;
    recordCounts[modId] = cleaned.length;
    totalRecords += cleaned.length;
  }

  const backupId = `BKP-${now.getTime().toString(36).toUpperCase()}`;
  const payload: BackupFilePayload = {
    backupId,
    appVersion: BACKUP_APP_VERSION,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    createdAt: now.toISOString(),
    mode,
    isDemoData,
    selectedModules: effectiveModules,
    recordCounts,
    totalRecords,
    excludedSensitiveKeys: EXCLUDED_SENSITIVE_CATEGORIES,
    warning:
      "This backup file is NOT encrypted and may contain sensitive business information. Store it securely.",
    records,
  };

  const jsonString = JSON.stringify(payload, null, 2);
  const filename = formatBackupFilename(now);
  const sizeBytes = new Blob([jsonString]).size;

  return { payload, jsonString, filename, sizeBytes };
}

export async function runBackupExport(params: {
  dataset: CollectedBackupDataset;
  mode: BackupMode;
  selectedModules: readonly BackupModuleId[];
  onProgress?: (progress: BackupExportProgress) => void;
}): Promise<
  | { ok: true; entry: BackupHistoryEntry }
  | { ok: false; error: string }
> {
  const { dataset, mode, selectedModules, onProgress } = params;
  try {
    onProgress?.({ phase: "collecting", percent: 25, message: "Collecting selected records..." });
    await new Promise((r) => window.setTimeout(r, 120));

    onProgress?.({ phase: "sanitizing", percent: 55, message: "Stripping secrets and credentials..." });
    const built = buildBackupPayload({ dataset, mode, selectedModules });
    await new Promise((r) => window.setTimeout(r, 120));

    onProgress?.({ phase: "building", percent: 80, message: "Preparing downloadable JSON file..." });
    const blob = new Blob([built.jsonString], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    onProgress?.({ phase: "downloading", percent: 95, message: "Starting download..." });
    const link = document.createElement("a");
    link.href = url;
    link.download = built.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    const hasLocalSnapshot = saveLocalBackupPayload(
      built.payload.backupId,
      built.jsonString,
    );

    const entry: BackupHistoryEntry = {
      backupId: built.payload.backupId,
      filename: built.filename,
      createdAt: built.payload.createdAt,
      mode,
      operationType: "export",
      selectedModules: built.payload.selectedModules,
      totalRecords: built.payload.totalRecords,
      sizeBytes: built.sizeBytes,
      status: "completed",
      hasLocalSnapshot,
    };

    onProgress?.({
      phase: "success",
      percent: 100,
      message: `Backup downloaded (${built.filename}).`,
    });
    return { ok: true, entry };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to export backup file.";
    onProgress?.({ phase: "error", percent: 0, message: msg });
    return { ok: false, error: msg };
  }
}
