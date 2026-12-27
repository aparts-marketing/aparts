import {
  evaluateProductStock,
  type ManualStockLevel,
  type StockAlertProduct,
} from "../home/stockAlerts.ts";
import type { StockBadgeSeverity } from "../home/StockStatusBadge.tsx";

export interface FormattedStockStatus {
  /** Semantic badge style shared across List View, Grid View, Home Alerts, and Details. */
  severity: StockBadgeSeverity;
  /** Compact badge text displayed on cards (uses exact negative count when negative). */
  label: string;
  /** Status text shown in Stock Information sheet. */
  statusLabel: string;
  /** Tracking mode of the product record. */
  trackingMode: "counted" | "manual";
  /** True only when opening stock has been configured. */
  isConfigured: boolean;
  /** True only when a counted stock record holds a negative quantity. */
  isNegative: boolean;
  /** Formatted piece count for counted products (never populated for manual mode). */
  quantityText: string | null;
  /** Formatted per-product low-stock limit for counted products (never populated for manual mode). */
  thresholdText: string | null;
  /** Plain-English meaning shown for manual levels or review states. */
  meaning: string | null;
  /** Manual stock level when manually tracked and configured. */
  manualLevel: ManualStockLevel | null;
}

const MANUAL_LEVEL_INFO: Record<
  ManualStockLevel,
  { severity: StockBadgeSeverity; meaning: string }
> = {
  High: {
    severity: "in_stock",
    meaning: "Sufficient stock available",
  },
  Medium: {
    severity: "medium",
    meaning: "Moderate stock available",
  },
  Low: {
    severity: "low",
    meaning: "Stock is running low",
  },
  "Very Low": {
    severity: "very_low",
    meaning: "Stock is nearly exhausted",
  },
  "Out of Stock": {
    severity: "out_of_stock",
    meaning: "No stock available",
  },
};

export function formatPieces(qty: number): string {
  const safe = Math.trunc(qty);
  const absFormatted = Math.abs(safe).toLocaleString("en-IN");
  const signed = safe < 0 ? `-${absFormatted}` : absFormatted;
  return `${signed} ${Math.abs(safe) === 1 ? "pc" : "pcs"}`;
}

/**
 * Centralized Phase 05.6 stock status formatter shared across List View,
 * Grid View, Home Low Stock Alerts, search/filtered results, and Product Details.
 *
 * Rules:
 * - Uses per-product low-stock thresholds (never a global constant).
 * - Preserves negative quantities with a clear "Review Required" warning.
 * - Never converts manual stock levels into piece counts, estimates, or percentages.
 * - Never treats unconfigured opening stock (null) as zero.
 */
export function formatProductStockStatus(
  product: StockAlertProduct,
): FormattedStockStatus {
  const { stock } = product;

  if (stock.mode === "counted") {
    if (typeof stock.qty !== "number" || !Number.isFinite(stock.qty)) {
      return {
        severity: "unset",
        label: "Stock not set",
        statusLabel: "Stock not set",
        trackingMode: "counted",
        isConfigured: false,
        isNegative: false,
        quantityText: null,
        thresholdText: null,
        meaning: "Opening stock has not been set.",
        manualLevel: null,
      };
    }

    const qty = Math.trunc(stock.qty);
    const threshold = Math.max(0, Math.floor(stock.lowStockThreshold));
    const quantityText = formatPieces(qty);
    const thresholdText = formatPieces(threshold);

    // Negative stock conflict safeguard — preserve actual value, never clamp to 0.
    if (qty < 0) {
      return {
        severity: "review_required",
        label: `${quantityText} · Review Required`,
        statusLabel: "Review Required",
        trackingMode: "counted",
        isConfigured: true,
        isNegative: true,
        quantityText,
        thresholdText,
        meaning:
          "Negative quantity detected. Please review stock records before adjusting.",
        manualLevel: null,
      };
    }

    const evaluation = evaluateProductStock({ ...product, archived: false });

    if (qty === 0 || evaluation?.severity === "out_of_stock") {
      return {
        severity: "out_of_stock",
        label: "Out of Stock",
        statusLabel: "Out of Stock",
        trackingMode: "counted",
        isConfigured: true,
        isNegative: false,
        quantityText,
        thresholdText,
        meaning: "No stock available",
        manualLevel: null,
      };
    }

    if (evaluation?.severity === "low") {
      return {
        severity: "low",
        label: `${quantityText} left`,
        statusLabel: "Low Stock",
        trackingMode: "counted",
        isConfigured: true,
        isNegative: false,
        quantityText,
        thresholdText,
        meaning: "Stock is at or below the low-stock limit",
        manualLevel: null,
      };
    }

    return {
      severity: "in_stock",
      label: quantityText,
      statusLabel: "In Stock",
      trackingMode: "counted",
      isConfigured: true,
      isNegative: false,
      quantityText,
      thresholdText,
      meaning: "Sufficient stock available",
      manualLevel: null,
    };
  }

  // Manual stock tracking mode — never infer quantities or thresholds.
  if (stock.level === null) {
    return {
      severity: "unset",
      label: "Stock not set",
      statusLabel: "Stock not set",
      trackingMode: "manual",
      isConfigured: false,
      isNegative: false,
      quantityText: null,
      thresholdText: null,
      meaning: "Opening stock has not been set.",
      manualLevel: null,
    };
  }

  const info = MANUAL_LEVEL_INFO[stock.level];
  return {
    severity: info.severity,
    label: stock.level,
    statusLabel: stock.level,
    trackingMode: "manual",
    isConfigured: true,
    isNegative: false,
    quantityText: null,
    thresholdText: null,
    meaning: info.meaning,
    manualLevel: stock.level,
  };
}
