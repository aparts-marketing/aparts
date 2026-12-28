import { parseOptionalPriceToPaise } from "../../products/productPricing.ts";
import type {
  CalculatedPurchaseLine,
  FreightPayeeType,
  PurchaseCostSummary,
  PurchaseLineItem,
  PurchaseTransportation,
} from "../types/purchase.ts";

/**
 * Returns today's date in Indian Standard Time (`Asia/Kolkata`) as `YYYY-MM-DD`.
 */
export function getTodayIstIsoDate(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(now);
}

/**
 * Generates a unique internal draft reference (e.g. `PO-DRAFT-20261228-4F9A`).
 */
export function generateInternalPurchaseRef(now: Date = new Date()): string {
  const datePart = getTodayIstIsoDate(now).replace(/-/g, "");
  const randPart = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `PO-DRAFT-${datePart}-${randPart}`;
}

/**
 * Strictly parses a positive whole-number quantity string (rejects decimals, negatives, zero, text).
 */
export function parsePositiveWholeQty(raw: string): {
  valid: boolean;
  value: number | null;
  error?: string;
} {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return { valid: false, value: null, error: "Quantity is required." };
  }
  if (!/^\d+$/.test(trimmed)) {
    if (trimmed.startsWith("-")) {
      return {
        valid: false,
        value: null,
        error: "Quantity cannot be negative.",
      };
    }
    if (trimmed.includes(".")) {
      return {
        valid: false,
        value: null,
        error: "Enter a whole number for quantity.",
      };
    }
    return { valid: false, value: null, error: "Enter a valid quantity." };
  }
  const num = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(num) || num <= 0) {
    return {
      valid: false,
      value: null,
      error: "Quantity must be at least 1.",
    };
  }
  if (num > 1_000_000) {
    return {
      valid: false,
      value: null,
      error: "Quantity exceeds supported limit.",
    };
  }
  return { valid: true, value: num };
}

/**
 * Allocates `totalFreightPaise` proportionally across `lineSubtotalsPaise` using
 * deterministic largest-remainder (Hamilton) integer-paise allocation.
 *
 * Guarantees:
 * - Sum of returned allocations === `totalFreightPaise` whenever subtotal > 0.
 * - Zero subtotal returns all zeros safely (never NaN / Infinity).
 * - Ties break deterministically by earliest line index.
 *
 * Policy note: Proportional value allocation is a prototype default pending
 * final owner confirmation.
 */
export function allocateFreightProportionally(
  lineSubtotalsPaise: readonly number[],
  totalFreightPaise: number,
): number[] {
  const count = lineSubtotalsPaise.length;
  if (count === 0) return [];
  const safeFreight = Math.max(0, Math.round(totalFreightPaise));
  if (safeFreight === 0) {
    return new Array<number>(count).fill(0);
  }

  let subtotal = 0;
  for (let i = 0; i < count; i++) {
    subtotal += Math.max(0, Math.round(lineSubtotalsPaise[i]!));
  }
  if (subtotal <= 0) {
    return new Array<number>(count).fill(0);
  }

  // Compute exact floor allocations using BigInt to avoid any floating-point overflow/drift.
  const totalBig = BigInt(safeFreight);
  const subBig = BigInt(subtotal);

  const allocations = new Array<number>(count).fill(0);
  const remainders: { index: number; rem: bigint }[] = [];
  let allocatedSum = 0;

  for (let i = 0; i < count; i++) {
    const lineVal = BigInt(Math.max(0, Math.round(lineSubtotalsPaise[i]!)));
    const numerator = lineVal * totalBig;
    const baseShare = Number(numerator / subBig);
    const rem = numerator % subBig;
    allocations[i] = baseShare;
    allocatedSum += baseShare;
    remainders.push({ index: i, rem });
  }

  let leftover = safeFreight - allocatedSum;
  if (leftover > 0) {
    remainders.sort((a, b) => {
      if (b.rem !== a.rem) return b.rem > a.rem ? 1 : -1;
      return a.index - b.index; // deterministic tie-break
    });
    for (let k = 0; k < leftover; k++) {
      const target = remainders[k % count]!;
      allocations[target.index] = (allocations[target.index] ?? 0) + 1;
    }
  }

  return allocations;
}

/**
 * Computes complete integer-paise purchase totals, proportional freight allocation,
 * landed line/unit costs, and separated supplier vs external carrier obligations.
 *
 * Rules:
 * - payeeType = "none": supplierPayable = subtotal, carrierPayable = 0, acquisition = subtotal
 * - payeeType = "supplier": supplierPayable = subtotal + freight, carrierPayable = 0, acquisition = subtotal + freight
 * - payeeType = "external_carrier": supplierPayable = subtotal, carrierPayable = freight, acquisition = subtotal + freight
 */
export function calculatePurchaseSummary(
  items: readonly PurchaseLineItem[],
  transportation: PurchaseTransportation,
): PurchaseCostSummary {
  const parsedLines = items.map((item) => {
    const qtyResult = parsePositiveWholeQty(item.quantityInput);
    const rateResult = parseOptionalPriceToPaise(item.unitRateInput);
    const quantity =
      qtyResult.valid && qtyResult.value !== null ? qtyResult.value : 0;
    const unitRatePaise =
      rateResult.status === "valid" ? rateResult.paise : null;
    const lineSubtotalPaise =
      quantity > 0 && unitRatePaise !== null ? quantity * unitRatePaise : 0;

    return {
      item,
      quantity,
      unitRatePaise,
      lineSubtotalPaise,
    };
  });

  let totalPieces = 0;
  let productSubtotalPaise = 0;
  for (const pl of parsedLines) {
    totalPieces += pl.quantity;
    productSubtotalPaise += pl.lineSubtotalPaise;
  }

  const freightPayeeType: FreightPayeeType = transportation.payeeType;
  let transportationPaise = 0;
  if (freightPayeeType !== "none") {
    const freightParsed = parseOptionalPriceToPaise(transportation.amountInput);
    if (freightParsed.status === "valid" && freightParsed.paise !== null) {
      transportationPaise = freightParsed.paise;
    }
  }

  const subtotals = parsedLines.map((pl) => pl.lineSubtotalPaise);
  const allocatedFreights = allocateFreightProportionally(
    subtotals,
    transportationPaise,
  );

  let allocatedFreightTotalPaise = 0;
  const lines: CalculatedPurchaseLine[] = parsedLines.map((pl, idx) => {
    const allocatedFreightPaise = allocatedFreights[idx] ?? 0;
    allocatedFreightTotalPaise += allocatedFreightPaise;
    const landedLineCostPaise = pl.lineSubtotalPaise + allocatedFreightPaise;
    const hasQtyAndRate = pl.quantity > 0 && pl.unitRatePaise !== null;
    const hasFractionalUnitCost =
      hasQtyAndRate && landedLineCostPaise % pl.quantity !== 0;
    const landedUnitCostPaise = hasQtyAndRate
      ? Math.round(landedLineCostPaise / pl.quantity)
      : null;

    return {
      lineId: pl.item.id,
      productSku: pl.item.productSku,
      productName: pl.item.productName,
      quantity: pl.quantity,
      unitRatePaise: pl.unitRatePaise,
      lineSubtotalPaise: pl.lineSubtotalPaise,
      allocatedFreightPaise,
      landedLineCostPaise,
      landedUnitCostPaise,
      hasFractionalUnitCost,
    };
  });

  const supplierPayablePaise =
    freightPayeeType === "supplier"
      ? productSubtotalPaise + transportationPaise
      : productSubtotalPaise;
  const carrierPayablePaise =
    freightPayeeType === "external_carrier" ? transportationPaise : 0;
  const totalAcquisitionCostPaise = supplierPayablePaise + carrierPayablePaise;

  return {
    lineCount: items.length,
    totalPieces,
    productSubtotalPaise,
    freightPayeeType,
    transportationPaise,
    totalAcquisitionCostPaise,
    supplierPayablePaise,
    carrierPayablePaise,
    allocatedFreightTotalPaise,
    lines,
  };
}
