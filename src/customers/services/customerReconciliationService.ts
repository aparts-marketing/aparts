import type {
  CustomerDetailsFinancials,
  LedgerDataset,
} from "../types/customerLedgerTypes.ts";
import type { CustomerRecord } from "../types/customerTypes.ts";
import { computeDebtAgingReport } from "./customerAgingService.ts";
import { computeCollectionsSummary } from "./customerCollectionsService.ts";
import { getTodayLocalDateKey } from "./customerLedgerEngine.ts";

/**
 * Reusable Customer Account Financial Reconciliation Auditor.
 *
 * Checks every accounting invariant without mutating or erasing history:
 * 1. Total Customer Outstanding == Sum of all eligible remaining customer debts
 * 2. Total Customer Outstanding == Sum of all debt aging buckets
 * 3. Each Customer Outstanding  == Customer ledger closing balance
 * 4. Each Receipt Amount        == Sum of its allocations
 * 5. Total Collections          == Eligible Cash + Eligible UPI
 */

export type ReconciliationIssueCode =
  | "ledger_mismatch"
  | "debt_sum_mismatch"
  | "aging_sum_mismatch"
  | "receipt_allocation_mismatch"
  | "collection_total_mismatch"
  | "negative_credit_review";

export interface ReconciliationIssue {
  code: ReconciliationIssueCode;
  accountId?: string;
  recordReference?: string;
  message: string;
}

export interface ReconciliationReport {
  ok: boolean;
  totalCustomerOutstandingPaise: number;
  totalEligibleDebtSumPaise: number;
  totalAgingSumPaise: number;
  issues: ReconciliationIssue[];
  /** Accounts where unsafe payment posting should be blocked pending review. */
  inconsistentAccountIds: Set<string>;
}

export function reconcileCustomerAccounts(
  customers: readonly CustomerRecord[],
  dataset: LedgerDataset,
  financialsByAccount: ReadonlyMap<string, CustomerDetailsFinancials>,
  todayKey: string = getTodayLocalDateKey(),
): ReconciliationReport {
  const issues: ReconciliationIssue[] = [];
  const inconsistentAccountIds = new Set<string>();

  let totalCustomerOutstandingPaise = 0;
  let totalEligibleDebtSumPaise = 0;

  for (const customer of customers) {
    const fin = financialsByAccount.get(customer.accountId);
    if (!fin) continue;

    totalCustomerOutstandingPaise += fin.outstandingPaise;

    const debtSum = fin.outstandingItems.reduce(
      (s, d) => s + d.remainingPaise,
      0,
    );
    totalEligibleDebtSumPaise += debtSum;

    const ledgerClosing = fin.ledgerEntries.at(-1)?.runningBalancePaise ?? 0;

    if (fin.outstandingPaise !== ledgerClosing) {
      inconsistentAccountIds.add(customer.accountId);
      issues.push({
        code: "ledger_mismatch",
        accountId: customer.accountId,
        recordReference: customer.reference,
        message: `${customer.reference}: Outstanding balance does not match ledger closing balance.`,
      });
    }

    if (fin.outstandingPaise !== debtSum) {
      inconsistentAccountIds.add(customer.accountId);
      issues.push({
        code: "debt_sum_mismatch",
        accountId: customer.accountId,
        recordReference: customer.reference,
        message: `${customer.reference}: Outstanding balance does not match sum of unsettled debts.`,
      });
    }

    if (fin.needsCreditReview) {
      inconsistentAccountIds.add(customer.accountId);
      issues.push({
        code: "negative_credit_review",
        accountId: customer.accountId,
        recordReference: customer.reference,
        message: `${customer.reference}: Account has a negative credit balance requiring owner review.`,
      });
    }
  }

  const aging = computeDebtAgingReport(
    customers,
    financialsByAccount,
    todayKey,
  );
  if (totalEligibleDebtSumPaise !== aging.totalPaise) {
    issues.push({
      code: "aging_sum_mismatch",
      message: "Total unsettled debts do not match sum of debt aging groups.",
    });
  }

  for (const rcp of dataset.receipts) {
    if (rcp.isHistoricalReference) continue;
    if (rcp.status && rcp.status !== "posted") continue;
    const allocSum = rcp.allocations.reduce((s, a) => s + a.amountPaise, 0);
    if (allocSum !== rcp.amountPaise) {
      inconsistentAccountIds.add(rcp.accountId);
      issues.push({
        code: "receipt_allocation_mismatch",
        accountId: rcp.accountId,
        recordReference: rcp.reference,
        message: `Receipt ${rcp.reference}: Total allocated does not match receipt amount.`,
      });
    }
  }

  const collections = computeCollectionsSummary(
    dataset.receipts,
    null,
    null,
    todayKey,
  );
  if (
    collections.period.totalPaise !==
    collections.period.cashPaise + collections.period.upiPaise
  ) {
    issues.push({
      code: "collection_total_mismatch",
      message: "Total collections do not match Cash + UPI totals.",
    });
  }

  return {
    ok: issues.length === 0,
    totalCustomerOutstandingPaise,
    totalEligibleDebtSumPaise,
    totalAgingSumPaise: aging.totalPaise,
    issues,
    inconsistentAccountIds,
  };
}
