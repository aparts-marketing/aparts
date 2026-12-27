import { formatINRPaise } from "../home/CurrencyFormatter.ts";
import {
  shouldShowRetailPrice,
  shouldShowWholesalePrice,
  type PriceDisplayMode,
} from "../inventory/priceVisibility.ts";
import { validMoney } from "../model.ts";
import type { UserRole } from "../more/menuConfig.ts";

/**
 * Maximum supported monetary value (₹9,99,99,999.99 = 9,999,999,999 paise),
 * matching src/model.ts `validMoney` and well within Number.MAX_SAFE_INTEGER.
 */
export const MAX_PRICE_PAISE = 9_999_999_999;

export interface ParsedPriceResult {
  status: "empty" | "valid" | "invalid";
  /** Integer INR paise; null when empty (NEVER coerced to 0) or invalid. */
  paise: number | null;
  error?: string;
}

export interface ProductPricingInput {
  purchasePrice: string;
  wholesalePrice: string;
  retailPrice: string;
}

export interface ProductPricingPaise {
  /** Owner-only manual reference cost in integer paise (null when unknown). */
  purchasePaise: number | null;
  /** Optional default wholesale selling price in integer paise (null when unset). */
  wholesalePaise: number | null;
  /** Optional default retail selling price in integer paise (null when unset). */
  retailPaise: number | null;
}

export interface ProductPricingWarnings {
  wholesale?: string;
  retail?: string;
}

/**
 * Strictly parses an optional INR price string into integer paise without
 * floating-point rounding drift.
 *
 * - Empty / whitespace-only -> { status: "empty", paise: null } (never 0!)
 * - "0" / "0.00" -> { status: "valid", paise: 0 }
 * - Rejects negative numbers, > 2 decimals, currency symbols, invalid text,
 *   scientific notation, and values beyond safe limit.
 */
export function parseOptionalPriceToPaise(raw: string): ParsedPriceResult {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return { status: "empty", paise: null };
  }

  if (trimmed.startsWith("-")) {
    return {
      status: "invalid",
      paise: null,
      error: "Price cannot be negative.",
    };
  }

  if (!validMoney(trimmed)) {
    if (/^\d+\.\d{3,}$/.test(trimmed)) {
      return {
        status: "invalid",
        paise: null,
        error: "Use up to two decimal places.",
      };
    }
    if (/^\d{9,}(\.\d*)?$/.test(trimmed)) {
      return {
        status: "invalid",
        paise: null,
        error: "Price exceeds the supported limit.",
      };
    }
    return {
      status: "invalid",
      paise: null,
      error: "Enter a valid price (numbers only, up to 2 decimals).",
    };
  }

  // Exact integer arithmetic avoids IEEE-754 float drift (e.g. 19.99 * 100).
  const [rupeePart, decimalPart = ""] = trimmed.split(".");
  const rupees = Number.parseInt(rupeePart!, 10);
  const paiseDigits = Number.parseInt(decimalPart.padEnd(2, "0"), 10);
  const totalPaise = rupees * 100 + paiseDigits;

  if (
    !Number.isSafeInteger(totalPaise) ||
    totalPaise < 0 ||
    totalPaise > MAX_PRICE_PAISE
  ) {
    return {
      status: "invalid",
      paise: null,
      error: "Price exceeds the supported limit.",
    };
  }

  return { status: "valid", paise: totalPaise };
}

/**
 * Computes non-blocking owner-only warnings when a selling price is below the
 * entered known purchase price.
 *
 * - Never warns when purchase price is unknown (null).
 * - Never warns for non-owner roles (prevents leaking cost info to Admin).
 * - Never enforces a relationship between Retail and Wholesale prices.
 * - Does not replace mandatory BILL-09 checks during billing after discounts.
 */
export function getBelowCostWarnings(
  prices: ProductPricingPaise,
  role: UserRole = "owner",
): ProductPricingWarnings {
  if (role !== "owner" || prices.purchasePaise === null) {
    return {};
  }

  const warnings: ProductPricingWarnings = {};
  if (
    prices.wholesalePaise !== null &&
    prices.wholesalePaise < prices.purchasePaise
  ) {
    warnings.wholesale = "Wholesale price is below the purchase price.";
  }
  if (
    prices.retailPaise !== null &&
    prices.retailPaise < prices.purchasePaise
  ) {
    warnings.retail = "Retail price is below the purchase price.";
  }
  return warnings;
}

/**
 * Builds a compact collapsed-state summary for selling prices only.
 * Respects Inventory price visibility preferences and NEVER exposes purchase cost.
 */
export function getCollapsedPricingSummary(
  prices: Pick<ProductPricingPaise, "wholesalePaise" | "retailPaise">,
  priceDisplayMode: PriceDisplayMode = "both",
): string {
  const showRetail = shouldShowRetailPrice(priceDisplayMode);
  const showWholesale = shouldShowWholesalePrice(priceDisplayMode);

  if (!showRetail && !showWholesale) {
    return prices.retailPaise === null && prices.wholesalePaise === null
      ? "Prices not set"
      : "Prices hidden";
  }

  const parts: string[] = [];
  if (showRetail && prices.retailPaise !== null) {
    parts.push(`Retail ${formatINRPaise(prices.retailPaise)}`);
  }
  if (showWholesale && prices.wholesalePaise !== null) {
    parts.push(`Wholesale ${formatINRPaise(prices.wholesalePaise)}`);
  }

  if (parts.length === 0) {
    return "Prices not set";
  }
  return parts.join(" · ");
}

export function hasPricingChanges(
  current: ProductPricingInput,
  initial: ProductPricingInput,
): boolean {
  return (
    current.purchasePrice.trim() !== initial.purchasePrice.trim() ||
    current.wholesalePrice.trim() !== initial.wholesalePrice.trim() ||
    current.retailPrice.trim() !== initial.retailPrice.trim()
  );
}
