import type { SupplierFinancialSummary } from "../types/supplier.ts";
import { computeSupplierFinancialSummaryFromTransactions } from "../utils/supplierLedger.ts";
import {
  SAMPLE_PURCHASE_BILLS,
  SAMPLE_SUPPLIER_PAYMENTS_V2,
} from "./sampleSupplierTransactions.ts";

/**
 * Single consistent derivation bridge used by both Phase 11.1 Suppliers List
 * and Phase 11.2 Supplier Details / Ledger so every balance reconciles identically.
 */
export function deriveSupplierFinancialSummaries(
  supplierIds: readonly string[],
): Record<string, SupplierFinancialSummary> {
  const result: Record<string, SupplierFinancialSummary> = {};
  for (const id of supplierIds) {
    result[id] = computeSupplierFinancialSummaryFromTransactions(
      id,
      SAMPLE_PURCHASE_BILLS,
      SAMPLE_SUPPLIER_PAYMENTS_V2,
    );
  }
  return result;
}
