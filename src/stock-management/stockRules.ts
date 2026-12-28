import type { ManualStockLevel, TrackedStock } from "../home/stockAlerts.ts";
import { MANUAL_STOCK_LEVELS } from "../home/stockAlerts.ts";
import type {
  AdjustmentType,
  ApplyReconciliationInput,
  DamagedStockRecord,
  DamagedStockStatus,
  DamageResolutionAction,
  DamageResolutionEntry,
  ReconciliationDraftItem,
  ReconciliationPreviewRow,
  RecordDamageInput,
  ResolveDamageInput,
  StockAdjustmentInput,
  StockAdjustmentRecord,
  StockManagedProduct,
  StockManagementState,
  StockMovementRecord,
  StockMovementType,
  StockPermissionRole,
} from "./types.ts";

export function canPerformStockAdjustment(role: StockPermissionRole): boolean {
  return role === "owner" || role === "employee";
}

export function canRecordDamage(role: StockPermissionRole): boolean {
  return role === "owner" || role === "employee";
}

export function canResolveDamage(
  role: StockPermissionRole,
  action: DamageResolutionAction,
): boolean {
  if (role === "owner") return true;
  if (role === "employee") {
    return action === "repair" || action === "scrap";
  }
  return false;
}

export function formatReference(
  prefix: "ADJ" | "DMG" | "MOV" | "REC",
  seq: number,
): string {
  return `${prefix}-${String(Math.max(1, Math.trunc(seq))).padStart(4, "0")}`;
}

export function isWholeNumberString(raw: string): boolean {
  return /^\d+$/.test(raw.trim());
}

export function parseNonNegativeInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!isWholeNumberString(trimmed)) return null;
  const n = Number(trimmed);
  if (!Number.isSafeInteger(n) || n < 0) return null;
  return n;
}

export interface AdjustmentPreviewResult {
  ok: boolean;
  error?: string;
  beforeStock: TrackedStock;
  afterStock?: TrackedStock;
  quantityDelta: number | null;
  requiresNegativeConfirm: boolean;
}

export function computeAdjustmentPreview(
  product: StockManagedProduct,
  type: AdjustmentType,
  quantityInput: string,
  manualLevel?: ManualStockLevel,
): AdjustmentPreviewResult {
  const beforeStock = product.stock;

  if (product.archived) {
    return {
      ok: false,
      error: "Archived products cannot be adjusted.",
      beforeStock,
      quantityDelta: null,
      requiresNegativeConfirm: false,
    };
  }

  // Manual stock mode — never invent piece quantities.
  if (beforeStock.mode === "manual") {
    if (type !== "set_manual") {
      return {
        ok: false,
        error: "Use status update for manually tracked products.",
        beforeStock,
        quantityDelta: null,
        requiresNegativeConfirm: false,
      };
    }
    if (!manualLevel || !MANUAL_STOCK_LEVELS.includes(manualLevel)) {
      return {
        ok: false,
        error: "Select a manual stock level.",
        beforeStock,
        quantityDelta: null,
        requiresNegativeConfirm: false,
      };
    }
    if (beforeStock.level === manualLevel) {
      return {
        ok: false,
        error: "New status is the same as the current status.",
        beforeStock,
        quantityDelta: null,
        requiresNegativeConfirm: false,
      };
    }
    return {
      ok: true,
      beforeStock,
      afterStock: { mode: "manual", level: manualLevel },
      quantityDelta: null,
      requiresNegativeConfirm: false,
    };
  }

  // Counted stock mode.
  if (type === "set_manual") {
    return {
      ok: false,
      error: "Use Add, Remove, or Set Physical Count for counted products.",
      beforeStock,
      quantityDelta: null,
      requiresNegativeConfirm: false,
    };
  }

  const parsed = parseNonNegativeInt(quantityInput);
  if (parsed === null) {
    return {
      ok: false,
      error: "Enter a valid whole number.",
      beforeStock,
      quantityDelta: null,
      requiresNegativeConfirm: false,
    };
  }

  if ((type === "add" || type === "remove") && parsed <= 0) {
    return {
      ok: false,
      error: "Quantity must be greater than zero.",
      beforeStock,
      quantityDelta: null,
      requiresNegativeConfirm: false,
    };
  }

  const currentQty =
    typeof beforeStock.qty === "number" && Number.isFinite(beforeStock.qty)
      ? Math.trunc(beforeStock.qty)
      : null;

  let nextQty: number;
  if (type === "set_count") {
    nextQty = parsed;
  } else if (currentQty === null) {
    return {
      ok: false,
      error: "Set physical count first because opening stock is not set.",
      beforeStock,
      quantityDelta: null,
      requiresNegativeConfirm: false,
    };
  } else if (type === "add") {
    nextQty = currentQty + parsed;
  } else {
    nextQty = currentQty - parsed;
  }

  const delta = currentQty === null ? nextQty : nextQty - currentQty;
  if (currentQty !== null && delta === 0) {
    return {
      ok: false,
      error: "Physical count matches the current stock.",
      beforeStock,
      quantityDelta: 0,
      requiresNegativeConfirm: false,
    };
  }

  return {
    ok: true,
    beforeStock,
    afterStock: {
      mode: "counted",
      qty: nextQty,
      lowStockThreshold: beforeStock.lowStockThreshold,
    },
    quantityDelta: delta,
    requiresNegativeConfirm: nextQty < 0,
  };
}

export type AtomicMutationResult<T> =
  | { ok: true; state: StockManagementState; record: T; duplicate?: boolean }
  | { ok: false; error: string };

export function adjustmentTypeToMovementType(
  type: AdjustmentType,
): StockMovementType {
  switch (type) {
    case "add":
      return "stock_added";
    case "remove":
      return "stock_removed";
    case "set_count":
      return "physical_count_correction";
    case "set_manual":
      return "manual_status_change";
  }
}

export function buildMovementFromAdjustment(
  adj: StockAdjustmentRecord,
  movSeq: number,
  source: "stock_adjustment" | "reconciliation" = "stock_adjustment",
): StockMovementRecord {
  const delta = adj.quantityDelta;
  const stockIn = delta !== null && delta > 0 ? delta : null;
  const stockOut = delta !== null && delta < 0 ? Math.abs(delta) : null;
  return {
    id: `mov-adj-${adj.id}`,
    reference: formatReference("MOV", movSeq),
    sourceReference: adj.reference,
    operationId: adj.operationId,
    type: adjustmentTypeToMovementType(adj.type),
    source,
    sku: adj.sku,
    productName: adj.productName,
    category: adj.category,
    photo: adj.photo,
    unit: adj.unit,
    previousStock: adj.beforeStock,
    stockIn,
    stockOut,
    updatedStock: adj.afterStock,
    affectsSellableStock: adj.type !== "set_manual",
    reason: adj.reason,
    notes: adj.notes,
    actor: adj.actor,
    actorRole: adj.actorRole,
    timestamp: adj.timestamp,
  };
}

export function applyStockAdjustmentAtomic(
  state: StockManagementState,
  input: StockAdjustmentInput,
): AtomicMutationResult<StockAdjustmentRecord> {
  if (!canPerformStockAdjustment(input.actorRole)) {
    return {
      ok: false,
      error: "You do not have permission to adjust stock.",
    };
  }

  if (state.processedOperationIds.includes(input.operationId)) {
    const existing = state.adjustments.find(
      (a) => a.operationId === input.operationId,
    );
    if (existing) {
      return { ok: true, state, record: existing, duplicate: true };
    }
    return { ok: false, error: "Duplicate adjustment request ignored." };
  }

  const product = state.products.find(
    (p) => p.sku.toLowerCase() === input.sku.toLowerCase(),
  );
  if (!product) {
    return { ok: false, error: "Selected product was not found." };
  }

  const reason = input.reason.trim();
  if (!reason) {
    return { ok: false, error: "Adjustment reason is required." };
  }

  const preview = computeAdjustmentPreview(
    product,
    input.type,
    input.quantityInput ?? "",
    input.manualLevel,
  );
  if (!preview.ok || !preview.afterStock) {
    return { ok: false, error: preview.error ?? "Invalid adjustment values." };
  }

  if (preview.requiresNegativeConfirm && !input.confirmNegative) {
    return {
      ok: false,
      error: "Confirm negative stock result before saving.",
    };
  }

  const timestamp = input.timestamp ?? new Date().toISOString();
  const reference = formatReference("ADJ", state.nextAdjSeq);
  const record: StockAdjustmentRecord = {
    id: `adj-${state.nextAdjSeq}-${Date.now().toString(36)}`,
    reference,
    operationId: input.operationId,
    sku: product.sku,
    productName: product.name,
    category: product.category,
    photo: product.photo,
    unit: product.unit,
    type: input.type,
    reason,
    notes: (input.notes ?? "").trim(),
    beforeStock: preview.beforeStock,
    afterStock: preview.afterStock,
    quantityDelta: preview.quantityDelta,
    actor: input.actor,
    actorRole: input.actorRole,
    timestamp,
    isNegativeResult:
      preview.afterStock.mode === "counted" &&
      preview.afterStock.qty !== null &&
      preview.afterStock.qty < 0,
  };

  const movement = buildMovementFromAdjustment(record, state.nextMovSeq);
  const nextProducts = state.products.map((p) =>
    p.sku === product.sku ? { ...p, stock: preview.afterStock! } : p,
  );

  return {
    ok: true,
    record,
    state: {
      ...state,
      products: nextProducts,
      adjustments: [record, ...state.adjustments],
      movements: [movement, ...state.movements],
      processedOperationIds: [
        ...state.processedOperationIds,
        input.operationId,
      ],
      nextAdjSeq: state.nextAdjSeq + 1,
      nextMovSeq: state.nextMovSeq + 1,
    },
  };
}

export function recordDamagedStockAtomic(
  state: StockManagementState,
  input: RecordDamageInput,
): AtomicMutationResult<DamagedStockRecord> {
  if (!canRecordDamage(input.actorRole)) {
    return {
      ok: false,
      error: "You do not have permission to record damaged stock.",
    };
  }

  if (state.processedOperationIds.includes(input.operationId)) {
    const existing = state.damages.find(
      (d) => d.operationId === input.operationId,
    );
    if (existing) {
      return { ok: true, state, record: existing, duplicate: true };
    }
    return { ok: false, error: "Duplicate damage request ignored." };
  }

  const product = state.products.find(
    (p) => p.sku.toLowerCase() === input.sku.toLowerCase(),
  );
  if (!product) {
    return { ok: false, error: "Selected product was not found." };
  }
  if (product.archived) {
    return { ok: false, error: "Archived products cannot be updated." };
  }

  const qty = Math.trunc(input.quantity);
  if (!Number.isSafeInteger(qty) || qty <= 0) {
    return { ok: false, error: "Damaged quantity must be a whole number > 0." };
  }
  if (!input.reason.trim()) {
    return { ok: false, error: "Damage reason is required." };
  }
  if (!input.damageDate.trim()) {
    return { ok: false, error: "Damage date is required." };
  }

  let nextStock = product.stock;
  if (product.stock.mode === "counted") {
    if (product.stock.qty === null) {
      return {
        ok: false,
        error: "Set physical count first before deducting damaged stock.",
      };
    }
    const nextQty = Math.trunc(product.stock.qty) - qty;
    if (nextQty < 0 && !input.confirmNegative) {
      return {
        ok: false,
        error: "Confirm negative sellable stock before quarantining.",
      };
    }
    nextStock = {
      mode: "counted",
      qty: nextQty,
      lowStockThreshold: product.stock.lowStockThreshold,
    };
  }

  const timestamp = input.timestamp ?? new Date().toISOString();
  const record: DamagedStockRecord = {
    id: `dmg-${state.nextDmgSeq}-${Date.now().toString(36)}`,
    reference: formatReference("DMG", state.nextDmgSeq),
    operationId: input.operationId,
    sku: product.sku,
    productName: product.name,
    category: product.category,
    photo: product.photo,
    unit: product.unit,
    trackingMode: product.stock.mode,
    quantity: qty,
    remainingDamagedQty: qty,
    repairedQty: 0,
    scrappedQty: 0,
    returnedQty: 0,
    damageDate: input.damageDate,
    reason: input.reason.trim(),
    notes: (input.notes ?? "").trim(),
    photos: input.photos ? [...input.photos] : [],
    status: "quarantined",
    history: [],
    actor: input.actor,
    actorRole: input.actorRole,
    timestamp,
  };

  const movement: StockMovementRecord = {
    id: `mov-dmg-${record.id}`,
    reference: formatReference("MOV", state.nextMovSeq),
    sourceReference: record.reference,
    operationId: record.operationId,
    type: "damaged_stock",
    source: "damaged_stock",
    sku: record.sku,
    productName: record.productName,
    category: record.category,
    photo: record.photo,
    unit: record.unit,
    previousStock: product.stock,
    stockIn: null,
    stockOut: product.stock.mode === "counted" ? qty : null,
    updatedStock: nextStock,
    affectsSellableStock: product.stock.mode === "counted",
    reason: record.reason,
    notes:
      product.stock.mode === "manual"
        ? `${qty} ${record.unit} moved to quarantine (manual stock unchanged).${record.notes ? ` ${record.notes}` : ""}`
        : record.notes,
    actor: record.actor,
    actorRole: record.actorRole,
    timestamp: record.timestamp,
  };

  const nextProducts = state.products.map((p) =>
    p.sku === product.sku
      ? {
          ...p,
          stock: nextStock,
          damagedQty: p.damagedQty + qty,
        }
      : p,
  );

  return {
    ok: true,
    record,
    state: {
      ...state,
      products: nextProducts,
      damages: [record, ...state.damages],
      movements: [movement, ...state.movements],
      processedOperationIds: [
        ...state.processedOperationIds,
        input.operationId,
      ],
      nextDmgSeq: state.nextDmgSeq + 1,
      nextMovSeq: state.nextMovSeq + 1,
    },
  };
}

export function computeDamagedStatus(
  quantity: number,
  remainingDamagedQty: number,
): DamagedStockStatus {
  if (remainingDamagedQty <= 0) return "resolved";
  if (remainingDamagedQty < quantity) return "partially_resolved";
  return "quarantined";
}

/**
 * Resolves quarantined damaged units without ever double-deducting sellable stock:
 * - repair: restores sellable stock ONLY after explicit inspection confirmation
 * - scrap: removes from quarantine only (already deducted when recorded)
 * - supplier_return: removes from quarantine only & logs dispatch ref separately from credit
 */
export function resolveDamagedStockAtomic(
  state: StockManagementState,
  input: ResolveDamageInput,
): AtomicMutationResult<{
  record: DamagedStockRecord;
  entry: DamageResolutionEntry;
}> {
  if (!canResolveDamage(input.actorRole, input.action)) {
    return {
      ok: false,
      error: "Only the Owner can perform this resolution action.",
    };
  }

  if (state.processedOperationIds.includes(input.operationId)) {
    return { ok: false, error: "Duplicate resolution request ignored." };
  }

  const record = state.damages.find((d) => d.id === input.damageId);
  if (!record) {
    return { ok: false, error: "Damage record not found." };
  }

  const qty = Math.trunc(input.quantity);
  if (!Number.isSafeInteger(qty) || qty <= 0) {
    return { ok: false, error: "Resolution quantity must be greater than 0." };
  }
  if (record.remainingDamagedQty <= 0 || qty > record.remainingDamagedQty) {
    return {
      ok: false,
      error: `Only ${record.remainingDamagedQty} damaged unit${record.remainingDamagedQty === 1 ? "" : "s"} remaining.`,
    };
  }

  if (input.action === "repair" && !input.inspectionConfirmed) {
    return {
      ok: false,
      error: "Confirm inspection before restoring stock to sellable.",
    };
  }

  const product = state.products.find(
    (p) => p.sku.toLowerCase() === record.sku.toLowerCase(),
  );
  if (!product) {
    return { ok: false, error: "Linked product was not found." };
  }

  const timestamp = input.timestamp ?? new Date().toISOString();
  const entry: DamageResolutionEntry = {
    id: `res-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    operationId: input.operationId,
    action: input.action,
    quantity: qty,
    date: input.date,
    notes: (input.notes ?? "").trim(),
    inspectionConfirmed:
      input.action === "repair" ? Boolean(input.inspectionConfirmed) : undefined,
    dispatchReference:
      input.action === "supplier_return"
        ? input.dispatchReference?.trim() || undefined
        : undefined,
    actor: input.actor,
    actorRole: input.actorRole,
    timestamp,
  };

  const nextRemaining = record.remainingDamagedQty - qty;
  const updatedRecord: DamagedStockRecord = {
    ...record,
    remainingDamagedQty: nextRemaining,
    repairedQty: record.repairedQty + (input.action === "repair" ? qty : 0),
    scrappedQty: record.scrappedQty + (input.action === "scrap" ? qty : 0),
    returnedQty:
      record.returnedQty + (input.action === "supplier_return" ? qty : 0),
    status: computeDamagedStatus(record.quantity, nextRemaining),
    history: [entry, ...record.history],
  };

  // Only "repair" restores sellable stock on counted products.
  // "scrap" and "supplier_return" remove from quarantine once (zero double deduction).
  let nextStock = product.stock;
  if (input.action === "repair" && product.stock.mode === "counted") {
    const currentQty =
      typeof product.stock.qty === "number" ? Math.trunc(product.stock.qty) : 0;
    nextStock = {
      mode: "counted",
      qty: currentQty + qty,
      lowStockThreshold: product.stock.lowStockThreshold,
    };
  }

  const movementType: StockMovementType =
    input.action === "repair"
      ? "stock_restoration"
      : input.action === "supplier_return"
        ? "purchase_return"
        : "damaged_stock";

  const movementReason =
    input.action === "repair"
      ? "Restored after inspection"
      : input.action === "supplier_return"
        ? "Supplier return dispatch (quarantine cleared)"
        : "Dispose / Write off (quarantine cleared)";

  const movementNoteParts: string[] = [];
  if (input.action === "repair" && product.stock.mode === "manual") {
    movementNoteParts.push(
      `${qty} ${record.unit} restored from quarantine (manual stock unchanged).`,
    );
  } else if (input.action !== "repair") {
    movementNoteParts.push(
      `${qty} ${record.unit} settled from quarantine (no second sellable deduction).`,
    );
  }
  if (entry.dispatchReference) {
    movementNoteParts.push(`Dispatch Ref: ${entry.dispatchReference}.`);
  }
  if (entry.notes) {
    movementNoteParts.push(entry.notes);
  }

  const movement: StockMovementRecord = {
    id: `mov-res-${entry.id}`,
    reference: formatReference("MOV", state.nextMovSeq),
    sourceReference: record.reference,
    operationId: entry.operationId,
    type: movementType,
    source: input.action === "supplier_return" ? "purchase_return" : "damaged_stock",
    sku: record.sku,
    productName: record.productName,
    category: record.category,
    photo: record.photo,
    unit: record.unit,
    previousStock: product.stock,
    stockIn:
      input.action === "repair" && product.stock.mode === "counted" ? qty : null,
    stockOut: null,
    updatedStock: nextStock,
    affectsSellableStock:
      input.action === "repair" && product.stock.mode === "counted",
    reason: movementReason,
    notes: movementNoteParts.join(" "),
    actor: entry.actor,
    actorRole: entry.actorRole,
    timestamp: entry.timestamp,
  };

  const nextProducts = state.products.map((p) =>
    p.sku === product.sku
      ? {
          ...p,
          stock: nextStock,
          damagedQty: Math.max(0, p.damagedQty - qty),
        }
      : p,
  );

  return {
    ok: true,
    record: { record: updatedRecord, entry },
    state: {
      ...state,
      products: nextProducts,
      damages: state.damages.map((d) =>
        d.id === updatedRecord.id ? updatedRecord : d,
      ),
      movements: [movement, ...state.movements],
      processedOperationIds: [
        ...state.processedOperationIds,
        input.operationId,
      ],
      nextMovSeq: state.nextMovSeq + 1,
    },
  };
}

export function formatTrackedStockShort(
  stock: TrackedStock,
  unit = "pcs",
): string {
  if (stock.mode === "manual") {
    return stock.level ?? "Not set";
  }
  if (stock.qty === null || !Number.isFinite(stock.qty)) {
    return "Stock not set";
  }
  const n = Math.trunc(stock.qty);
  const labelUnit =
    Math.abs(n) === 1 && unit === "pcs" ? "pc" : unit;
  return `${n.toLocaleString("en-IN")} ${labelUnit}`;
}

export function formatTimestampIST(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function getTodayDateInputValue(): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === "year")?.value ?? "2026";
    const m = parts.find((p) => p.type === "month")?.value ?? "01";
    const d = parts.find((p) => p.type === "day")?.value ?? "01";
    return `${y}-${m}-${d}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function filterAdjustments(
  records: readonly StockAdjustmentRecord[],
  options: {
    query: string;
    type: AdjustmentType | "all";
    dateFrom?: string;
    dateTo?: string;
  },
): StockAdjustmentRecord[] {
  const q = options.query.trim().toLowerCase();
  return records.filter((rec) => {
    if (options.type !== "all" && rec.type !== options.type) return false;
    const dateKey = rec.timestamp.slice(0, 10);
    if (options.dateFrom && dateKey < options.dateFrom) return false;
    if (options.dateTo && dateKey > options.dateTo) return false;
    if (q) {
      return (
        rec.productName.toLowerCase().includes(q) ||
        rec.sku.toLowerCase().includes(q) ||
        rec.reference.toLowerCase().includes(q) ||
        rec.reason.toLowerCase().includes(q)
      );
    }
    return true;
  });
}

export function filterDamages(
  records: readonly DamagedStockRecord[],
  options: {
    query: string;
    status: DamagedStockStatus | "all";
  },
): DamagedStockRecord[] {
  const q = options.query.trim().toLowerCase();
  return records.filter((rec) => {
    if (options.status !== "all" && rec.status !== options.status) return false;
    if (q) {
      return (
        rec.productName.toLowerCase().includes(q) ||
        rec.sku.toLowerCase().includes(q) ||
        rec.reference.toLowerCase().includes(q) ||
        rec.reason.toLowerCase().includes(q)
      );
    }
    return true;
  });
}

export function getMovementDateKeyIST(iso: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date(iso));
    const y = parts.find((p) => p.type === "year")?.value ?? "";
    const m = parts.find((p) => p.type === "month")?.value ?? "";
    const d = parts.find((p) => p.type === "day")?.value ?? "";
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback to UTC prefix
  }
  return iso.slice(0, 10);
}

export function filterMovements(
  records: readonly StockMovementRecord[],
  options: {
    query: string;
    type: StockMovementType | "all";
    dateFrom?: string;
    dateTo?: string;
    sku?: string | null;
  },
): StockMovementRecord[] {
  const q = options.query.trim().toLowerCase();
  const skuFilter = options.sku?.trim().toLowerCase() ?? "";
  return records.filter((rec) => {
    if (skuFilter && rec.sku.toLowerCase() !== skuFilter) return false;
    if (options.type !== "all" && rec.type !== options.type) return false;
    const dateKey = getMovementDateKeyIST(rec.timestamp);
    if (options.dateFrom && dateKey < options.dateFrom) return false;
    if (options.dateTo && dateKey > options.dateTo) return false;
    if (q) {
      return (
        rec.productName.toLowerCase().includes(q) ||
        rec.sku.toLowerCase().includes(q) ||
        rec.reference.toLowerCase().includes(q) ||
        rec.sourceReference.toLowerCase().includes(q) ||
        rec.reason.toLowerCase().includes(q) ||
        rec.actor.toLowerCase().includes(q)
      );
    }
    return true;
  });
}

export function computeReconciliationPreview(
  product: StockManagedProduct,
  draft?: Partial<ReconciliationDraftItem>,
): ReconciliationPreviewRow {
  const recordedStock = product.stock;
  const isNegativeRecorded =
    recordedStock.mode === "counted" &&
    recordedStock.qty !== null &&
    recordedStock.qty < 0;

  if (recordedStock.mode === "manual") {
    const nextLevel = draft?.manualLevel;
    if (!nextLevel || nextLevel === recordedStock.level) {
      return {
        sku: product.sku,
        productName: product.name,
        category: product.category,
        photo: product.photo,
        unit: product.unit,
        recordedStock,
        physicalStock: recordedStock,
        difference: null,
        isNegativeRecorded: false,
        status: "match",
      };
    }
    return {
      sku: product.sku,
      productName: product.name,
      category: product.category,
      photo: product.photo,
      unit: product.unit,
      recordedStock,
      physicalStock: { mode: "manual", level: nextLevel },
      difference: null,
      isNegativeRecorded: false,
      status: "manual_change",
    };
  }

  const raw = draft?.countedInput?.trim() ?? "";
  if (!raw) {
    return {
      sku: product.sku,
      productName: product.name,
      category: product.category,
      photo: product.photo,
      unit: product.unit,
      recordedStock,
      physicalStock: recordedStock,
      difference: 0,
      isNegativeRecorded,
      status: "match",
    };
  }

  const parsed = parseNonNegativeInt(raw);
  if (parsed === null) {
    return {
      sku: product.sku,
      productName: product.name,
      category: product.category,
      photo: product.photo,
      unit: product.unit,
      recordedStock,
      physicalStock: recordedStock,
      difference: null,
      isNegativeRecorded,
      status: "invalid",
      error: "Enter a whole number ≥ 0.",
    };
  }

  const currentQty =
    typeof recordedStock.qty === "number" && Number.isFinite(recordedStock.qty)
      ? Math.trunc(recordedStock.qty)
      : null;
  const diff = currentQty === null ? parsed : parsed - currentQty;
  const status =
    diff > 0 ? "excess" : diff < 0 ? "shortage" : "match";

  return {
    sku: product.sku,
    productName: product.name,
    category: product.category,
    photo: product.photo,
    unit: product.unit,
    recordedStock,
    physicalStock: {
      mode: "counted",
      qty: parsed,
      lowStockThreshold: recordedStock.lowStockThreshold,
    },
    difference: diff,
    isNegativeRecorded,
    status,
  };
}

export function applyReconciliationAtomic(
  state: StockManagementState,
  input: ApplyReconciliationInput,
): AtomicMutationResult<{
  adjustments: StockAdjustmentRecord[];
  movements: StockMovementRecord[];
}> {
  if (!canPerformStockAdjustment(input.actorRole)) {
    return {
      ok: false,
      error: "You do not have permission to apply stock reconciliation.",
    };
  }
  if (state.processedOperationIds.includes(input.operationId)) {
    return { ok: false, error: "Duplicate reconciliation request ignored." };
  }
  if (!Array.isArray(input.entries) || input.entries.length === 0) {
    return { ok: false, error: "Enter at least one stock difference to reconcile." };
  }

  const timestamp = input.timestamp ?? new Date().toISOString();
  let nextAdjSeq = state.nextAdjSeq;
  let nextMovSeq = state.nextMovSeq;
  const productMap = new Map(state.products.map((p) => [p.sku.toLowerCase(), p]));
  const newAdjustments: StockAdjustmentRecord[] = [];
  const newMovements: StockMovementRecord[] = [];

  for (const entry of input.entries) {
    const product = productMap.get(entry.sku.toLowerCase());
    if (!product) {
      return { ok: false, error: `Product ${entry.sku} was not found.` };
    }
    const reason = entry.reason.trim();
    if (!reason) {
      return {
        ok: false,
        error: `Reason is required for ${product.name}.`,
      };
    }

    const preview = computeReconciliationPreview(product, entry);
    if (preview.status === "invalid") {
      return {
        ok: false,
        error: `${product.name}: ${preview.error ?? "Invalid count."}`,
      };
    }
    if (preview.status === "match") {
      continue;
    }

    const adjRef = formatReference("ADJ", nextAdjSeq);
    const isManual = product.stock.mode === "manual";
    const adjRecord: StockAdjustmentRecord = {
      id: `adj-rec-${nextAdjSeq}-${Date.now().toString(36)}`,
      reference: adjRef,
      operationId: `${input.operationId}:${product.sku}`,
      sku: product.sku,
      productName: product.name,
      category: product.category,
      photo: product.photo,
      unit: product.unit,
      type: isManual ? "set_manual" : "set_count",
      reason,
      notes: (entry.notes ?? "").trim() || "Recorded via Stock Reconciliation.",
      beforeStock: product.stock,
      afterStock: preview.physicalStock,
      quantityDelta: preview.difference,
      actor: input.actor,
      actorRole: input.actorRole,
      timestamp,
      isNegativeResult: false,
    };

    const movRecord = buildMovementFromAdjustment(
      adjRecord,
      nextMovSeq,
      "reconciliation",
    );

    newAdjustments.push(adjRecord);
    newMovements.push(movRecord);
    productMap.set(product.sku.toLowerCase(), {
      ...product,
      stock: preview.physicalStock,
    });
    nextAdjSeq += 1;
    nextMovSeq += 1;
  }

  if (newAdjustments.length === 0) {
    return {
      ok: false,
      error: "No stock differences detected to reconcile.",
    };
  }

  const nextProducts = state.products.map(
    (p) => productMap.get(p.sku.toLowerCase()) ?? p,
  );

  return {
    ok: true,
    record: { adjustments: newAdjustments, movements: newMovements },
    state: {
      ...state,
      products: nextProducts,
      adjustments: [...newAdjustments.reverse(), ...state.adjustments],
      movements: [...newMovements.reverse(), ...state.movements],
      processedOperationIds: [
        ...state.processedOperationIds,
        input.operationId,
      ],
      nextAdjSeq,
      nextMovSeq,
    },
  };
}

