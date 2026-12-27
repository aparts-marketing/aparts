import {
  MANUAL_STOCK_LEVELS,
  type ManualStockLevel,
  type TrackedStock,
} from "../home/stockAlerts.ts";

export type StockTrackingMode = "counted" | "manual";

/**
 * Default per-product low-stock threshold for newly created counted products.
 * Matches existing project sample conventions (e.g. Cooker Gasket / Gas Burner).
 * Always customizable per product (0 is valid).
 */
export const DEFAULT_LOW_STOCK_THRESHOLD = 5;

export const MAX_SAFE_STOCK_COUNT = 1_000_000_000;

export interface StockTrackingConfigState {
  mode: StockTrackingMode;
  /** Non-negative whole number string used only when mode === "counted". */
  lowStockThreshold: string;
}

export function createDefaultStockTrackingConfig(): StockTrackingConfigState {
  return {
    mode: "counted",
    lowStockThreshold: String(DEFAULT_LOW_STOCK_THRESHOLD),
  };
}

export interface WholeNumberValidationResult {
  valid: boolean;
  value: number | null;
  error?: string;
}

const WHOLE_NUMBER_RE = /^\d+$/;

/**
 * Validates a non-negative whole number for Low Stock Alert Level.
 * - Accepts "0" as a valid explicit threshold.
 * - Rejects empty, negative, decimal, non-numeric, and unsafe values.
 */
export function validateLowStockThreshold(
  raw: string,
): WholeNumberValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      valid: false,
      value: null,
      error: "Enter a whole number for the stock limit.",
    };
  }
  if (trimmed.startsWith("-")) {
    return {
      valid: false,
      value: null,
      error: "Stock limit cannot be negative.",
    };
  }
  if (!WHOLE_NUMBER_RE.test(trimmed)) {
    return {
      valid: false,
      value: null,
      error: "Enter a whole number for the stock limit.",
    };
  }
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num < 0 || num > MAX_SAFE_STOCK_COUNT) {
    return {
      valid: false,
      value: null,
      error: "Enter a valid stock limit within safe limits.",
    };
  }
  return { valid: true, value: num };
}

/**
 * Validates an explicit counted Opening Quantity (separate from product creation).
 * - Allows "0" as an explicit zero opening stock.
 * - Rejects empty, negative, decimal, non-numeric, and unsafe values.
 */
export function validateOpeningQuantity(
  raw: string,
): WholeNumberValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      valid: false,
      value: null,
      error: "Enter an opening quantity (0 or higher).",
    };
  }
  if (trimmed.startsWith("-")) {
    return {
      valid: false,
      value: null,
      error: "Opening quantity cannot be negative.",
    };
  }
  if (!WHOLE_NUMBER_RE.test(trimmed)) {
    return {
      valid: false,
      value: null,
      error: "Enter a whole number for the opening quantity.",
    };
  }
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num < 0 || num > MAX_SAFE_STOCK_COUNT) {
    return {
      valid: false,
      value: null,
      error: "Enter a valid opening quantity within safe limits.",
    };
  }
  return { valid: true, value: num };
}

/**
 * Builds the initial TrackedStock record for a newly created product.
 * Strictly leaves opening quantity / manual level UNSET (`null`).
 * Ensures incompatible fields never coexist across tracking modes.
 */
export function buildInitialTrackedStock(
  config: StockTrackingConfigState,
): { ok: true; stock: TrackedStock } | { ok: false; error: string } {
  if (config.mode === "manual") {
    return {
      ok: true,
      stock: {
        mode: "manual",
        level: null,
      },
    };
  }

  const thresholdCheck = validateLowStockThreshold(config.lowStockThreshold);
  if (!thresholdCheck.valid || thresholdCheck.value === null) {
    return {
      ok: false,
      error:
        thresholdCheck.error ?? "Enter a whole number for the stock limit.",
    };
  }

  return {
    ok: true,
    stock: {
      mode: "counted",
      qty: null,
      lowStockThreshold: thresholdCheck.value,
    },
  };
}

export function isValidManualStockLevel(
  level: unknown,
): level is ManualStockLevel {
  return (
    typeof level === "string" &&
    (MANUAL_STOCK_LEVELS as readonly string[]).includes(level)
  );
}

export function hasStockTrackingChanges(
  current: StockTrackingConfigState,
  initial: StockTrackingConfigState,
): boolean {
  if (current.mode !== initial.mode) return true;
  if (current.mode === "counted") {
    return (
      current.lowStockThreshold.trim() !== initial.lowStockThreshold.trim()
    );
  }
  return false;
}

export function isStockAlreadyConfigured(stock: TrackedStock): boolean {
  if (stock.mode === "counted") {
    return typeof stock.qty === "number" && Number.isFinite(stock.qty);
  }
  return stock.level !== null;
}
