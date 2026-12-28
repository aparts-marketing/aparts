import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileJson,
  ShieldAlert,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { useMemo, useState, type DragEvent } from "react";
import { Button, StatusBadge } from "../../design-system";
import { formatBackupBytes } from "../backupExportService";
import {
  buildRestorePlan,
  executeSafeRestore,
  validateBackupJson,
} from "../backupRestoreService";
import type {
  RestoreConflictStrategy,
  RestoreExecutionResult,
  RestoreMode,
  RestoreStep,
  RestoreValidationReport,
} from "../backupRestoreTypes";
import type { BackupModuleId } from "../backupTypes";

export interface RestoreBackupFlowProps {
  existingByModule: Partial<
    Record<BackupModuleId, readonly Record<string, unknown>[]>
  >;
  onCancel: () => void;
}

const STEPS: { id: RestoreStep; label: string }[] = [
  { id: "select", label: "Select" },
  { id: "validate", label: "Validate" },
  { id: "preview", label: "Preview" },
  { id: "confirm", label: "Confirm" },
  { id: "result", label: "Result" },
];

export function RestoreBackupFlow({
  existingByModule,
  onCancel,
}: RestoreBackupFlowProps) {
  const [step, setStep] = useState<RestoreStep>("select");
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState<number>(0);
  const [report, setReport] = useState<RestoreValidationReport | null>(null);
  const [selectedModules, setSelectedModules] = useState<BackupModuleId[]>([]);
  const [mode, setMode] = useState<RestoreMode>("merge");
  const [conflictStrategy, setConflictStrategy] =
    useState<RestoreConflictStrategy>("keep_existing");
  const [confirmedCheck, setConfirmedCheck] = useState(false);
  const [result, setResult] = useState<RestoreExecutionResult | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const plan = useMemo(() => {
    if (!report?.payload) return null;
    return buildRestorePlan({
      payload: report.payload,
      selectedModules,
      existingByModule,
    });
  }, [existingByModule, report?.payload, selectedModules]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    setFileSize(file.size);
    const text = await file.text();
    const validation = validateBackupJson(text, file.size);
    setReport(validation);
    setSelectedModules([...validation.availableModules]);
    setConfirmedCheck(false);
    setStep("validate");
  };

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  const handleRemoveFile = () => {
    setFileName(null);
    setFileSize(0);
    setReport(null);
    setSelectedModules([]);
    setConfirmedCheck(false);
    setResult(null);
    setStep("select");
  };

  const toggleModule = (modId: BackupModuleId) => {
    setSelectedModules((prev) =>
      prev.includes(modId) ? prev.filter((m) => m !== modId) : [...prev, modId],
    );
  };

  const handleRunRestore = () => {
    if (!report?.payload || !confirmedCheck) return;
    const exec = executeSafeRestore({
      payload: report.payload,
      selectedModules,
      mode,
      conflictStrategy,
      existingByModule,
    });
    setResult(exec);
    setStep("result");
  };

  return (
    <div
      data-testid="restore-backup-flow"
      className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-3 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-6"
    >
      {/* Header */}
      <header className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Back to Backup Center"
          onClick={onCancel}
          className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md border border-edge-subtle bg-surface text-fg-primary"
        >
          <ArrowLeft size={20} strokeWidth={2} />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-[19px] font-bold text-fg-primary">
              Restore Backup
            </h1>
            <StatusBadge variant="warning">DEMO</StatusBadge>
          </div>
          <p className="text-[11px] text-fg-secondary">
            Isolated demo restore — live business data is never modified
          </p>
        </div>
      </header>

      {/* Compact Stepper */}
      <ol
        aria-label="Restore progress"
        className="grid grid-cols-5 gap-1 rounded-xl border border-edge-subtle bg-surface p-1.5 text-center text-[10px] font-semibold"
      >
        {STEPS.map((s, idx) => {
          const activeIdx = STEPS.findIndex((x) => x.id === step);
          const done = idx < activeIdx;
          const active = s.id === step;
          return (
            <li
              key={s.id}
              className={[
                "rounded-lg py-1.5",
                active
                  ? "bg-brand-primary text-fg-on-brand"
                  : done
                    ? "bg-success-soft text-success-text"
                    : "text-fg-muted",
              ].join(" ")}
            >
              {s.label}
            </li>
          );
        })}
      </ol>

      {/* STEP 1: Select File */}
      {step === "select" && (
        <section className="rounded-xl border border-edge-subtle bg-surface p-4">
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={[
              "flex min-h-[168px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition-colors",
              isDragging
                ? "border-brand-primary bg-brand-primary-soft/50"
                : "border-edge-default bg-surface-subtle hover:border-brand-primary/60",
            ].join(" ")}
          >
            <Upload size={28} className="text-fg-brand" />
            <p className="mt-2 text-[14px] font-bold text-fg-primary">
              Select APARTS Backup JSON
            </p>
            <p className="mt-1 text-[12px] text-fg-secondary">
              Tap to choose a file or drag and drop on desktop (max 10 MB)
            </p>
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              data-testid="restore-file-input"
              onChange={(e) => {
                void handleFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        </section>
      )}

      {/* Selected File Strip */}
      {fileName && step !== "select" && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-edge-subtle bg-surface px-3.5 py-2.5 text-[12px]">
          <div className="flex min-w-0 items-center gap-2">
            <FileJson size={18} className="shrink-0 text-fg-brand" />
            <div className="min-w-0">
              <p className="truncate font-bold text-fg-primary">{fileName}</p>
              <p className="text-[11px] text-fg-secondary">
                {formatBackupBytes(fileSize)}
              </p>
            </div>
          </div>
          {step !== "result" && (
            <button
              type="button"
              aria-label="Remove selected file"
              onClick={handleRemoveFile}
              className="ds-focus-ring inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-md border border-edge-default px-2.5 font-semibold text-error-text"
            >
              <Trash2 size={13} /> Change
            </button>
          )}
        </div>
      )}

      {/* STEP 2: Validation */}
      {step === "validate" && report && (
        <section className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-4">
          <div className="flex items-center gap-2">
            {report.valid ? (
              <CheckCircle2 size={20} className="text-success-text" />
            ) : (
              <XCircle size={20} className="text-error-text" />
            )}
            <h2 className="text-[15px] font-bold text-fg-primary">
              {report.valid
                ? "Backup Validation Passed"
                : "Backup Validation Failed"}
            </h2>
          </div>

          {report.issues.length > 0 && (
            <ul className="flex flex-col gap-1.5 text-[12px]">
              {report.issues.map((iss, i) => (
                <li
                  key={`${iss.code}-${i}`}
                  className={[
                    "rounded-lg border px-3 py-2",
                    iss.severity === "error"
                      ? "border-error-border bg-error-soft text-error-text"
                      : "border-warning-border bg-warning-soft text-warning-text",
                  ].join(" ")}
                >
                  {iss.message}
                </li>
              ))}
            </ul>
          )}

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleRemoveFile}
              className="min-h-touch flex-1"
            >
              Choose Another File
            </Button>
            {report.valid && (
              <Button
                type="button"
                variant="primary"
                onClick={() => setStep("preview")}
                className="min-h-touch flex-1"
              >
                Continue to Preview
              </Button>
            )}
          </div>
        </section>
      )}

      {/* STEP 3: Restore Preview & Options */}
      {step === "preview" && report?.payload && plan && (
        <div className="flex flex-col gap-3">
          <section className="rounded-xl border border-edge-subtle bg-surface p-4 text-[12px]">
            <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div>
                <dt className="text-fg-muted">Created</dt>
                <dd className="font-bold text-fg-primary">
                  {report.payload.createdAt.slice(0, 10)}
                </dd>
              </div>
              <div>
                <dt className="text-fg-muted">App Version</dt>
                <dd className="font-bold text-fg-primary">
                  {report.payload.appVersion}
                </dd>
              </div>
              <div>
                <dt className="text-fg-muted">New Records</dt>
                <dd className="ds-numeric font-bold text-success-text">
                  {plan.totalNewRecords}
                </dd>
              </div>
              <div>
                <dt className="text-fg-muted">Conflicts</dt>
                <dd className="ds-numeric font-bold text-warning-text">
                  {plan.totalConflicts}
                </dd>
              </div>
            </dl>
          </section>

          {/* Module checkboxes */}
          <section className="rounded-xl border border-edge-subtle bg-surface p-4">
            <h2 className="mb-2 text-[14px] font-bold text-fg-primary">
              Select Modules to Restore
            </h2>
            <ul className="divide-y divide-edge-subtle rounded-lg border border-edge-subtle">
              {report.availableModules.map((modId) => {
                const modPlan = plan.modules.find((m) => m.moduleId === modId);
                const checked = selectedModules.includes(modId);
                const backupCount = report.payload?.records[modId]?.length ?? 0;
                return (
                  <li key={modId}>
                    <label className="flex min-h-[52px] cursor-pointer items-center gap-3 px-3 py-2 text-[12px] hover:bg-surface-subtle">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleModule(modId)}
                        className="h-5 w-5 accent-[var(--brand-primary)]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-fg-primary">
                          {modPlan?.label ?? modId.replace(/_/g, " ")}
                        </span>
                        <span className="text-[11px] text-fg-secondary">
                          {backupCount} in backup
                          {modPlan
                            ? ` · ${modPlan.newCount} new · ${modPlan.conflictCount} conflicts`
                            : ""}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>

            {plan.relationshipWarnings.length > 0 && (
              <ul className="mt-2.5 flex flex-col gap-1 text-[12px]">
                {plan.relationshipWarnings.map((w) => (
                  <li
                    key={w}
                    className="flex items-start gap-1.5 rounded-lg border border-error-border bg-error-soft px-3 py-2 text-error-text"
                  >
                    <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                    <span>{w}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Restore Mode & Conflict Policy */}
          <section className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-4 text-[13px]">
            <div>
              <p className="mb-1.5 font-bold text-fg-primary">Restore Mode</p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "merge", label: "Merge with Existing" },
                    { id: "replace", label: "Replace Selected" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={mode === opt.id}
                    onClick={() => setMode(opt.id)}
                    className={[
                      "ds-focus-ring min-h-touch rounded-xl border px-2 text-[12px] font-semibold",
                      mode === opt.id
                        ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                        : "border-edge-default bg-surface text-fg-primary",
                    ].join(" ")}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {mode === "merge" && (
              <div>
                <p className="mb-1.5 font-bold text-fg-primary">
                  Conflict Handling
                </p>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                  {(
                    [
                      { id: "keep_existing", label: "Keep Existing" },
                      { id: "use_backup", label: "Use Backup Data" },
                      { id: "skip", label: "Skip Conflicts" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={conflictStrategy === opt.id}
                      onClick={() => setConflictStrategy(opt.id)}
                      className={[
                        "ds-focus-ring min-h-[40px] rounded-lg border px-2 text-[12px] font-semibold",
                        conflictStrategy === opt.id
                          ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                          : "border-edge-default bg-surface text-fg-primary",
                      ].join(" ")}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep("validate")}
              className="min-h-touch flex-1"
            >
              Back
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={!plan.canProceed}
              onClick={() => setStep("confirm")}
              className="min-h-touch flex-1"
            >
              Review &amp; Confirm
            </Button>
          </div>
        </div>
      )}

      {/* STEP 4: Explicit Confirmation */}
      {step === "confirm" && plan && (
        <section className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-4 text-[13px]">
          <div className="flex items-start gap-2 rounded-xl border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[12px] text-warning-text">
            <ShieldAlert size={16} className="mt-0.5 shrink-0" />
            <span>
              A <strong>pre-restore recovery snapshot</strong> will be saved
              before writing into isolated demo storage. Live business
              repositories are never modified.
            </span>
          </div>

          <dl className="flex flex-col gap-1.5 rounded-lg bg-surface-subtle p-3 text-[12px]">
            <div className="flex justify-between">
              <dt className="text-fg-secondary">Mode</dt>
              <dd className="font-bold capitalize">{mode}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-fg-secondary">Conflict Strategy</dt>
              <dd className="font-bold">{conflictStrategy.replace("_", " ")}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-fg-secondary">Modules Selected</dt>
              <dd className="font-bold">{selectedModules.length}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-fg-secondary">Total Backup Records</dt>
              <dd className="ds-numeric font-bold">{plan.totalBackupRecords}</dd>
            </div>
          </dl>

          <label className="flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-fg-primary">
            <input
              type="checkbox"
              checked={confirmedCheck}
              onChange={(e) => setConfirmedCheck(e.target.checked)}
              className="h-5 w-5 accent-[var(--brand-primary)]"
            />
            <span>I reviewed the restore preview and confirm proceeding.</span>
          </label>

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep("preview")}
              className="min-h-touch flex-1"
            >
              Back
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={!confirmedCheck}
              data-testid="confirm-restore-button"
              onClick={handleRunRestore}
              className="min-h-touch flex-1"
            >
              Confirm Safe Restore
            </Button>
          </div>
        </section>
      )}

      {/* STEP 5: Result */}
      {step === "result" && result && (
        <section className="flex flex-col items-center gap-3 rounded-xl border border-edge-subtle bg-surface p-5 text-center">
          <span
            className={[
              "inline-flex h-14 w-14 items-center justify-center rounded-full",
              result.ok
                ? "bg-success-soft text-success-text"
                : "bg-error-soft text-error-text",
            ].join(" ")}
          >
            {result.ok ? <CheckCircle2 size={32} /> : <XCircle size={32} />}
          </span>
          <h2 className="text-[20px] font-bold text-fg-primary">
            {result.ok ? "Restore Completed" : "Restore Failed"}
          </h2>
          <p className="text-[12px] text-fg-secondary">{result.message}</p>

          <dl className="grid w-full grid-cols-2 gap-2 text-left text-[12px] sm:grid-cols-4">
            <div className="rounded-lg bg-surface-subtle p-2.5">
              <dt className="text-fg-muted">Restored</dt>
              <dd className="ds-numeric text-[16px] font-bold text-success-text">
                {result.restoredCount}
              </dd>
            </div>
            <div className="rounded-lg bg-surface-subtle p-2.5">
              <dt className="text-fg-muted">Skipped</dt>
              <dd className="ds-numeric text-[16px] font-bold text-fg-primary">
                {result.skippedCount}
              </dd>
            </div>
            <div className="rounded-lg bg-surface-subtle p-2.5">
              <dt className="text-fg-muted">Resolved</dt>
              <dd className="ds-numeric text-[16px] font-bold text-info-text">
                {result.conflictsResolvedCount}
              </dd>
            </div>
            <div className="rounded-lg bg-surface-subtle p-2.5">
              <dt className="text-fg-muted">Failed</dt>
              <dd className="ds-numeric text-[16px] font-bold text-error-text">
                {result.failedCount}
              </dd>
            </div>
          </dl>

          <p className="text-[11px] text-fg-muted">
            Completed: {result.completedAt}
            {result.snapshotId ? ` · Snapshot: ${result.snapshotId}` : ""}
          </p>

          <Button
            type="button"
            variant="primary"
            onClick={onCancel}
            className="min-h-touch w-full"
          >
            Back to Backup Center
          </Button>
        </section>
      )}
    </div>
  );
}
