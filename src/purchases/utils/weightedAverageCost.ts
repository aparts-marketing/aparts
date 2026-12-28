/**
 * Phase 11.4 — Moving Weighted Average Purchase Cost & Partial Receipt Landed Value Engine.
 *
 * Strict accounting rules:
 * - All monetary totals stored as integer INR paise.
 * - Preserves exact total stock value even when per-unit average needs rounding.
 * - Unknown historical cost (`null`) is NEVER coerced to `0`!
 * - Negative stock valuation cases are flagged for review (`needsValuationReview: true`).
 * - Final partial receipt reconciles any rounding remainder so total recognized landed
 *   value === `line.landedLineCostPaise` EXACTLY (freight included once!).
 * - Status-only (manual) products never invent quantities and only record latest
 *   known landed unit cost as an estimate.
 */

export interface PartialReceiptValueResult {
  landedValuePaise: number;
  landedUnitCostPaise: number;
  newTotalRecognizedPaise: number;
}

export function computePartialReceiptLandedValue(params: {
  billedQty: number;
  previouslyReceivedQty: number;
  receivingNowQty: number;
  totalLandedLineCostPaise: number;
  previouslyRecognizedValuePaise: number;
}): PartialReceiptValueResult {
  const {
    billedQty,
    previouslyReceivedQty,
    receivingNowQty,
    totalLandedLineCostPaise,
    previouslyRecognizedValuePaise,
  } = params;

  const isFinalReceipt = previouslyReceivedQty + receivingNowQty >= billedQty;

  let landedValuePaise: number;
  if (isFinalReceipt) {
    // Reconcile any rounding remainder on the final receipt so freight is allocated exactly once!
    landedValuePaise = Math.max(
      0,
      Math.round(totalLandedLineCostPaise) -
        Math.round(previouslyRecognizedValuePaise),
    );
  } else {
    const exact =
      (BigInt(Math.round(totalLandedLineCostPaise)) * BigInt(receivingNowQty)) /
      BigInt(Math.max(1, billedQty));
    landedValuePaise = Math.max(0, Number(exact));
  }

  const landedUnitCostPaise =
    receivingNowQty > 0 ? Math.round(landedValuePaise / receivingNowQty) : 0;

  return {
    landedValuePaise,
    landedUnitCostPaise,
    newTotalRecognizedPaise:
      Math.round(previouslyRecognizedValuePaise) + landedValuePaise,
  };
}

export interface WeightedAverageCostInput {
  trackingMode: "counted" | "manual";
  existingQty: number | null;
  existingAvgCostPaise: number | null;
  existingTotalValuePaise: number | null;
  receivedQty: number;
  receivedLandedValuePaise: number;
}

export interface WeightedAverageCostOutput {
  updatedQty: number | null;
  updatedAvgCostPaise: number | null;
  updatedTotalValuePaise: number | null;
  lastLandedUnitCostPaise: number | null;
  unknownCostFlag: boolean;
  negativeStockReviewFlag: boolean;
}

/**
 * Mandatory example verification:
 * Existing: 10 pcs at ₹60 (6000 paise) = ₹600 (60000 paise)
 * Received: 20 pcs at ₹90 (9000 paise) = ₹1,800 (180000 paise)
 * Output:   30 pcs, total value ₹2,400 (240000 paise), avg cost ₹80 (8000 paise)!
 */
export function computeMovingWeightedAverageCost(
  input: WeightedAverageCostInput,
): WeightedAverageCostOutput {
  const recQty = Math.max(0, Math.trunc(input.receivedQty));
  const recVal = Math.max(0, Math.round(input.receivedLandedValuePaise));
  const recUnitCost = recQty > 0 ? Math.round(recVal / recQty) : null;

  // Status-only / manual products: NEVER invent stock quantity!
  if (input.trackingMode === "manual") {
    return {
      updatedQty: null,
      updatedAvgCostPaise: input.existingAvgCostPaise,
      updatedTotalValuePaise: null,
      lastLandedUnitCostPaise: recUnitCost ?? input.existingAvgCostPaise,
      unknownCostFlag: input.existingAvgCostPaise === null,
      negativeStockReviewFlag: false,
    };
  }

  const prevQty = input.existingQty;
  const updatedQty = (prevQty ?? 0) + recQty;

  // Case 1: Negative existing stock -> flag for manual valuation review!
  if (prevQty !== null && prevQty < 0) {
    return {
      updatedQty,
      updatedAvgCostPaise: null,
      updatedTotalValuePaise: null,
      lastLandedUnitCostPaise: recUnitCost,
      unknownCostFlag: input.existingAvgCostPaise === null,
      negativeStockReviewFlag: true,
    };
  }

  // Case 2: Zero or unset existing stock -> average equals the new receipt's landed cost cleanly.
  if (prevQty === null || prevQty === 0) {
    return {
      updatedQty: recQty,
      updatedAvgCostPaise: recUnitCost,
      updatedTotalValuePaise: recVal,
      lastLandedUnitCostPaise: recUnitCost,
      unknownCostFlag: false,
      negativeStockReviewFlag: false,
    };
  }

  // Case 3: Existing positive stock with UNKNOWN historical cost -> NEVER treat as zero!
  if (
    input.existingAvgCostPaise === null &&
    input.existingTotalValuePaise === null
  ) {
    return {
      updatedQty,
      updatedAvgCostPaise: null,
      updatedTotalValuePaise: null,
      lastLandedUnitCostPaise: recUnitCost,
      unknownCostFlag: true,
      negativeStockReviewFlag: false,
    };
  }

  // Case 4: Standard moving weighted average using exact total stock value in integer paise.
  const existingValue =
    input.existingTotalValuePaise !== null
      ? Math.round(input.existingTotalValuePaise)
      : prevQty * Math.round(input.existingAvgCostPaise!);
  const totalValuePaise = existingValue + recVal;
  const updatedAvgCostPaise =
    updatedQty > 0 ? Math.round(totalValuePaise / updatedQty) : null;

  return {
    updatedQty,
    updatedAvgCostPaise,
    updatedTotalValuePaise: totalValuePaise,
    lastLandedUnitCostPaise: recUnitCost,
    unknownCostFlag: false,
    negativeStockReviewFlag: false,
  };
}
