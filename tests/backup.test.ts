import assert from "node:assert/strict";
import test from "node:test";
import {
  buildBackupPayload,
  formatBackupFilename,
  sanitizeBackupValue,
} from "../src/backup/backupExportService.ts";
import {
  computeReminderStatus,
  filterBackupHistory,
  rollbackToRecoverySnapshot,
  saveRecoverySnapshot,
} from "../src/backup/backupPhase213Service.ts";
import { collectAvailableBackupData } from "../src/backup/backupRepository.ts";
import {
  buildRestorePlan,
  executeSafeRestore,
  validateBackupJson,
} from "../src/backup/backupRestoreService.ts";

test("1. JSON export builds valid schema with filename and sanitizes secrets", () => {
  const ds = collectAvailableBackupData();
  const built = buildBackupPayload({
    dataset: ds,
    mode: "full",
    selectedModules: ds.modules.filter((m) => m.available).map((m) => m.id),
    now: new Date("2026-12-28T10:30:45Z"),
  });
  assert.match(built.filename, /^APARTS_Backup_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.json$/);
  assert.equal(built.payload.schemaVersion, "1.0.0");
  assert.ok(built.payload.totalRecords > 50);

  const cleaned = sanitizeBackupValue({
    name: "OK",
    password: "secret",
    authToken: "t1",
    sessionId: "s1",
  }) as Record<string, unknown>;
  assert.equal("password" in cleaned, false);
  assert.equal("authToken" in cleaned, false);
  assert.equal("sessionId" in cleaned, false);
  assert.equal(cleaned.name, "OK");
  assert.ok(formatBackupFilename(new Date("2026-12-28T10:30:45Z")).endsWith(".json"));
});

test("2. Valid backup import passes validation", () => {
  const ds = collectAvailableBackupData();
  const built = buildBackupPayload({
    dataset: ds,
    mode: "full",
    selectedModules: ds.modules.filter((m) => m.available).map((m) => m.id),
  });
  const report = validateBackupJson(built.jsonString, built.sizeBytes);
  assert.equal(report.valid, true);
  assert.equal(report.availableModules.length, 8);
});

test("3. Invalid JSON and unsafe __proto__ keys are rejected", () => {
  assert.equal(validateBackupJson("{not-json", 20).valid, false);
  const unsafe = validateBackupJson(`{"__proto__":{"polluted":true},"backupId":"BKP-1"}`, 60);
  assert.equal(unsafe.valid, false);
  assert.equal(unsafe.issues[0]?.code, "UNSAFE_KEY");
});

test("4. Unsupported schema version is rejected", () => {
  const ds = collectAvailableBackupData();
  const built = buildBackupPayload({
    dataset: ds,
    mode: "full",
    selectedModules: ["products_categories"],
  });
  const bad = { ...built.payload, schemaVersion: "9.0.0" };
  const report = validateBackupJson(JSON.stringify(bad), 2000);
  assert.equal(report.valid, false);
  assert.ok(report.issues.some((i) => i.code === "UNSUPPORTED_SCHEMA"));
});

test("5. Duplicate record IDs are rejected", () => {
  const ds = collectAvailableBackupData();
  const built = buildBackupPayload({
    dataset: ds,
    mode: "custom",
    selectedModules: ["products_categories"],
  });
  const dup = {
    ...built.payload,
    recordCounts: { products_categories: 2 },
    records: {
      products_categories: [
        { sku: "AP-1001", name: "One" },
        { sku: "AP-1001", name: "Two" },
      ],
    },
  };
  const report = validateBackupJson(JSON.stringify(dup), 1000);
  assert.equal(report.valid, false);
  assert.ok(report.issues.some((i) => i.code === "DUPLICATE_ID"));
});

test("6. Merge skips duplicates and Replace restores full selected module set", () => {
  const ds = collectAvailableBackupData();
  const built = buildBackupPayload({
    dataset: ds,
    mode: "custom",
    selectedModules: ["products_categories", "inventory_stock"],
  });
  const mergeRes = executeSafeRestore({
    payload: built.payload,
    selectedModules: ["products_categories", "inventory_stock"],
    mode: "merge",
    conflictStrategy: "keep_existing",
    existingByModule: ds.recordsByModule,
    persist: false,
  });
  assert.equal(mergeRes.ok, true);
  assert.equal(mergeRes.restoredCount, 0);
  assert.ok(mergeRes.skippedCount > 0);

  const replaceRes = executeSafeRestore({
    payload: built.payload,
    selectedModules: ["products_categories", "inventory_stock"],
    mode: "replace",
    conflictStrategy: "keep_existing",
    existingByModule: ds.recordsByModule,
    persist: false,
  });
  assert.equal(replaceRes.ok, true);
  assert.equal(replaceRes.restoredCount, built.payload.totalRecords);
});

test("7. Relationship guard blocks broken module selection", () => {
  const ds = collectAvailableBackupData();
  const built = buildBackupPayload({
    dataset: ds,
    mode: "full",
    selectedModules: ["products_categories", "inventory_stock"],
  });
  const broken = buildRestorePlan({
    payload: built.payload,
    selectedModules: ["inventory_stock"],
    existingByModule: ds.recordsByModule,
  });
  assert.equal(broken.canProceed, false);
  assert.ok(broken.relationshipWarnings.length > 0);
});

test("8. Recovery snapshot creation & rollback work cleanly", () => {
  const ds = collectAvailableBackupData();
  const snapRes = saveRecoverySnapshot(
    {
      snapshotId: "SNAP-TEST-1",
      createdAt: "2026-12-28T10:00:00Z",
      store: { products_categories: ds.recordsByModule.products_categories ?? [] },
    },
    false,
  );
  assert.equal(snapRes.ok, true);
  const rb = rollbackToRecoverySnapshot(snapRes.snapshots[0]!, false);
  assert.equal(rb.ok, true);
  assert.equal(rb.modulesRestored, 1);

  const badRb = rollbackToRecoverySnapshot(
    { snapshotId: "SNAP-EMPTY", createdAt: "2026-12-28T10:00:00Z", store: {} },
    false,
  );
  assert.equal(badRb.ok, false);
});

test("9. Backup history filter & overdue reminder calculations work", () => {
  const sampleHistory = [
    {
      backupId: "B1",
      filename: "f1.json",
      createdAt: "2026-12-20T00:00:00Z",
      mode: "full" as const,
      operationType: "export" as const,
      selectedModules: ["products_categories" as const],
      totalRecords: 10,
      sizeBytes: 1000,
      status: "completed" as const,
    },
    {
      backupId: "B2",
      filename: "f2.json",
      createdAt: "2026-12-27T00:00:00Z",
      mode: "custom" as const,
      operationType: "recovery" as const,
      selectedModules: ["products_categories" as const],
      totalRecords: 10,
      sizeBytes: 1000,
      status: "failed" as const,
    },
  ];
  assert.equal(filterBackupHistory(sampleHistory, "export", "all").length, 1);
  assert.equal(filterBackupHistory(sampleHistory, "all", "failed").length, 1);

  const overdue = computeReminderStatus(
    { enabled: true, frequency: "daily" },
    "2026-12-20T00:00:00Z",
    Date.parse("2026-12-28T00:00:00Z"),
  );
  assert.equal(overdue.isOverdue, true);
});
