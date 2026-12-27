export const MANUAL_STOCK_LEVELS = [
  "High",
  "Medium",
  "Low",
  "Very Low",
  "Out of Stock",
] as const;

export type ManualStockLevel = (typeof MANUAL_STOCK_LEVELS)[number];

export type TrackedStock =
  | {
      mode: "counted";
      /** Current available count; null means opening stock is not configured yet. */
      qty: number | null;
      /** Per-product low-stock threshold (inclusive). Never a global constant. */
      lowStockThreshold: number;
    }
  | {
      mode: "manual";
      /** Manually selected stock level; null means opening stock is not configured yet. */
      level: ManualStockLevel | null;
    };

/**
 * Minimal product projection used by stock alert calculations.
 * Intentionally omits purchase prices and supplier costs so they are never
 * exposed on the Home Screen.
 */
export interface StockAlertProduct {
  sku: string;
  name: string;
  /** Sprite sheet index into /parts.png (0–15), image URL, or null. */
  photo: number | string | null;
  stock: TrackedStock;
  archived?: boolean;
}

export type StockAlertSeverity = "out_of_stock" | "very_low" | "low";

export interface StockAlertEvaluation {
  severity: StockAlertSeverity;
  /** 1 = Out of Stock, 2 = Very Low, 3 = Low Stock / counted <= threshold. */
  priority: 1 | 2 | 3;
  /** Clear human-readable badge text (never estimates qty for manual mode). */
  label: string;
  /** Sort key within Priority 3 (counted lowest qty first, manual after). */
  sortOrder: number;
}

export interface StockAlertEntry {
  product: StockAlertProduct;
  alert: StockAlertEvaluation;
}

export interface StockAlertSummary {
  /** Active (non-archived) products with opening stock configured. */
  trackedCount: number;
  /** Total active tracked products requiring attention (not capped at 4). */
  totalAlertCount: number;
  /** All alert entries sorted by priority and deterministic tie-breakers. */
  alerts: StockAlertEntry[];
}

export function isStockConfigured(product: StockAlertProduct): boolean {
  if (product.archived) return false;
  if (product.stock.mode === "counted") {
    return (
      typeof product.stock.qty === "number" &&
      Number.isFinite(product.stock.qty)
    );
  }
  return product.stock.level !== null;
}

/**
 * Evaluates whether a single product requires stock attention.
 * Returns null if the product is archived, unconfigured, or sufficiently stocked.
 */
export function evaluateProductStock(
  product: StockAlertProduct,
): StockAlertEvaluation | null {
  if (!isStockConfigured(product)) return null;

  if (product.stock.mode === "counted") {
    const rawQty = Math.trunc(product.stock.qty as number);
    // Negative stock requires conflict review — never silently clamp to zero.
    if (rawQty < 0) return null;

    const qty = rawQty;
    const threshold = Math.max(0, Math.floor(product.stock.lowStockThreshold));

    if (qty === 0) {
      return {
        severity: "out_of_stock",
        priority: 1,
        label: "Out of Stock",
        sortOrder: 0,
      };
    }

    if (qty <= threshold) {
      return {
        severity: "low",
        priority: 3,
        label:
          qty === 1 ? "1 pc left" : `${qty.toLocaleString("en-IN")} pcs left`,
        sortOrder: qty,
      };
    }

    return null;
  }

  // Manual tracking mode — never estimate quantities or auto-change levels.
  switch (product.stock.level) {
    case "Out of Stock":
      return {
        severity: "out_of_stock",
        priority: 1,
        label: "Out of Stock",
        sortOrder: 0,
      };
    case "Very Low":
      return {
        severity: "very_low",
        priority: 2,
        label: "Very Low",
        sortOrder: 0,
      };
    case "Low":
      return {
        severity: "low",
        priority: 3,
        label: "Low",
        sortOrder: Number.MAX_SAFE_INTEGER,
      };
    default:
      // High and Medium do not trigger alerts.
      return null;
  }
}

/**
 * Computes stock alert summary reusable by both the Home Screen widget
 * and the future Inventory filtered view (/inventory?filter=stock-alerts).
 */
export function getStockAlertSummary(
  products: readonly StockAlertProduct[],
): StockAlertSummary {
  let trackedCount = 0;
  const alerts: StockAlertEntry[] = [];

  for (const product of products) {
    if (!isStockConfigured(product)) continue;
    trackedCount += 1;

    const evaluation = evaluateProductStock(product);
    if (evaluation) {
      alerts.push({ product, alert: evaluation });
    }
  }

  alerts.sort((a, b) => {
    if (a.alert.priority !== b.alert.priority) {
      return a.alert.priority - b.alert.priority;
    }
    if (a.alert.sortOrder !== b.alert.sortOrder) {
      return a.alert.sortOrder - b.alert.sortOrder;
    }
    const byName = a.product.name.localeCompare(b.product.name, "en");
    if (byName !== 0) return byName;
    return a.product.sku.localeCompare(b.product.sku, "en");
  });

  return {
    trackedCount,
    totalAlertCount: alerts.length,
    alerts,
  };
}

/**
 * Identifies active counted products carrying negative quantities (e.g., from
 * future offline sync conflicts) separately from standard low-stock alerts.
 * Preserves actual negative quantities without mutating records.
 */
export function getNegativeStockReviewProducts(
  products: readonly StockAlertProduct[],
): StockAlertProduct[] {
  return products.filter(
    (product) =>
      !product.archived &&
      product.stock.mode === "counted" &&
      typeof product.stock.qty === "number" &&
      Number.isFinite(product.stock.qty) &&
      Math.trunc(product.stock.qty) < 0,
  );
}
