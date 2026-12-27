import { formatINRPaise } from "../home/CurrencyFormatter.ts";
import type { StockAlertProduct } from "../home/stockAlerts.ts";
import type { StockBadgeSeverity } from "../home/StockStatusBadge.tsx";
import { formatProductStockStatus } from "./StockStatusFormatter.ts";

export interface ProductStockDisplay {
  severity: StockBadgeSeverity;
  label: string;
}

/**
 * Formats an optional selling price in integer paise using Indian Rupee
 * grouping. Returns "—" for missing or invalid prices and never invents ₹0.
 */
export function formatOptionalINRPaise(
  paise: number | null | undefined,
): string {
  if (typeof paise !== "number" || !Number.isFinite(paise)) {
    return "—";
  }
  return formatINRPaise(paise);
}

/**
 * Thin wrapper delegating to the centralized Phase 05.6 StockStatusFormatter
 * so there is a single source of truth across all product views.
 */
export function getProductStockDisplay(
  product: StockAlertProduct,
): ProductStockDisplay {
  const formatted = formatProductStockStatus(product);
  return {
    severity: formatted.severity,
    label: formatted.label,
  };
}
