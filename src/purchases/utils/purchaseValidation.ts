import { parseOptionalPriceToPaise } from "../../products/productPricing.ts";
import { parseIndianPhone } from "../../suppliers/utils/supplierValidation.ts";
import type {
  PurchaseDraftRecord,
  PurchaseValidationErrors,
} from "../types/purchase.ts";
import {
  calculatePurchaseSummary,
  parsePositiveWholeQty,
} from "./purchaseCalculations.ts";

export interface ExistingBillKey {
  id: string;
  supplierId: string;
  billRef: string;
  billDate: string;
}

/**
 * Normalizes a supplier bill number for duplicate checking without altering
 * the displayed bill number (case-insensitive, trimmed, collapsed whitespace).
 */
export function normalizeBillNumber(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Builds the composite duplicate-bill uniqueness key:
 * `Supplier ID + Normalized Bill Number + Bill Date`.
 * Identical bill numbers from DIFFERENT suppliers are always allowed!
 */
export function buildDuplicateBillKey(
  supplierId: string,
  billNumber: string,
  billDate: string,
): string {
  return `${supplierId.trim()}::${normalizeBillNumber(billNumber)}::${billDate.trim().slice(0, 10)}`;
}

/**
 * Validates a purchase draft before proceeding to Review Purchase.
 * Incomplete drafts remain saveable via "Save Draft" without passing this check.
 */
export function validatePurchaseForReview(
  draft: PurchaseDraftRecord,
  existingBills: readonly ExistingBillKey[],
  options: {
    excludeBillId?: string | null;
    excludeDraftId?: string | null;
  } = {},
): PurchaseValidationErrors {
  const errors: PurchaseValidationErrors = { lineErrors: {} };

  if (!draft.supplierId.trim()) {
    errors.supplierId = "Select an active supplier.";
  }

  if (!draft.billNumber.trim()) {
    errors.billNumber = "Supplier bill number is required.";
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.billDate.trim())) {
    errors.billDate = "Enter a valid bill date.";
  }

  // Duplicate bill check: Supplier ID + Normalized Bill Number + Bill Date
  if (
    draft.supplierId.trim() &&
    draft.billNumber.trim() &&
    draft.billDate.trim()
  ) {
    const candidateKey = buildDuplicateBillKey(
      draft.supplierId,
      draft.billNumber,
      draft.billDate,
    );
    const hit = existingBills.find((b) => {
      if (options.excludeBillId && b.id === options.excludeBillId) return false;
      if (options.excludeDraftId && b.id === options.excludeDraftId)
        return false;
      return (
        buildDuplicateBillKey(b.supplierId, b.billRef, b.billDate) ===
        candidateKey
      );
    });
    if (hit) {
      errors.duplicateBill =
        "A purchase bill with this number and date already exists for this supplier.";
    }
  }

  if (draft.items.length === 0) {
    errors.items = "Add at least one product to continue.";
  } else {
    for (const item of draft.items) {
      const lineErr: {
        quantity?: string;
        unitRate?: string;
        zeroCost?: string;
      } = {};
      const qtyRes = parsePositiveWholeQty(item.quantityInput);
      if (!qtyRes.valid) {
        lineErr.quantity = qtyRes.error ?? "Enter a valid quantity.";
      }

      const rateRes = parseOptionalPriceToPaise(item.unitRateInput);
      if (rateRes.status === "empty") {
        lineErr.unitRate = "Enter a unit purchase rate.";
      } else if (rateRes.status === "invalid") {
        lineErr.unitRate = rateRes.error ?? "Enter a valid rate.";
      } else if (rateRes.paise === 0 && !item.zeroCostConfirmed) {
        lineErr.zeroCost = "Confirm zero-cost item explicitly before review.";
      }

      if (lineErr.quantity || lineErr.unitRate || lineErr.zeroCost) {
        errors.lineErrors[item.id] = lineErr;
      }
    }
  }

  // Transportation validation
  if (draft.transportation.payeeType !== "none") {
    const freightRes = parseOptionalPriceToPaise(
      draft.transportation.amountInput,
    );
    if (freightRes.status === "empty") {
      errors.transportationAmount = "Enter the transportation charge amount.";
    } else if (freightRes.status === "invalid") {
      errors.transportationAmount =
        freightRes.error ?? "Enter a valid transportation amount.";
    }

    if (draft.transportation.payeeType === "external_carrier") {
      if (!draft.transportation.carrierName.trim()) {
        errors.carrierName = "Enter the carrier or driver name.";
      }
      if (draft.transportation.carrierPhone.trim()) {
        const phoneRes = parseIndianPhone(draft.transportation.carrierPhone, {
          required: false,
        });
        if (!phoneRes.valid) {
          errors.carrierPhone = phoneRes.error ?? "Enter a valid phone number.";
        }
      }
    }
  }

  // Financial reconciliation sanity check (guaranteed by Hamilton allocator, verified explicitly)
  const summary = calculatePurchaseSummary(draft.items, draft.transportation);
  if (
    summary.supplierPayablePaise + summary.carrierPayablePaise !==
    summary.totalAcquisitionCostPaise
  ) {
    errors.items = "Financial reconciliation check failed.";
  }

  return errors;
}

export function hasPurchaseValidationErrors(
  errors: PurchaseValidationErrors,
): boolean {
  if (
    errors.supplierId ||
    errors.billNumber ||
    errors.billDate ||
    errors.duplicateBill ||
    errors.items ||
    errors.transportationAmount ||
    errors.carrierName ||
    errors.carrierPhone
  ) {
    return true;
  }
  return Object.values(errors.lineErrors).some((le) =>
    Boolean(le.quantity || le.unitRate || le.zeroCost),
  );
}

export function hasMeaningfulPurchaseDraftContent(
  draft: PurchaseDraftRecord,
): boolean {
  return Boolean(
    draft.supplierId.trim() ||
    draft.billNumber.trim() ||
    draft.items.length > 0 ||
    draft.notes.trim() ||
    draft.transportation.payeeType !== "none" ||
    draft.transportation.amountInput.trim() ||
    draft.transportation.carrierName.trim(),
  );
}
