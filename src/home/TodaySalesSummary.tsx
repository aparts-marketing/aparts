import { Eye, EyeOff } from "lucide-react";
import { useMemo } from "react";
import type { UserRole } from "../more/menuConfig";
import { HomeSection } from "./HomeSection";
import { SalesSummarySkeleton } from "./HomeSkeletons";
import { SalesSummaryCard } from "./SalesSummaryCard";
import {
  calculateTodaySalesSummary,
  type SummaryTransactionRecord,
} from "./salesSummary";
import { SectionErrorState } from "./SectionErrorState";
import { createSampleTodayTransactions } from "./todaySummarySampleData";
import { useFinancialPrivacy } from "./useFinancialPrivacy";

export interface TodaySalesSummaryProps {
  /** Transaction records to summarize; defaults to isolated preview sample data. */
  transactions?: readonly SummaryTransactionRecord[];
  /** Reference date used to determine "today" in Asia/Kolkata timezone. */
  referenceDate?: Date;
  /** Sample active role; financial summary is prepared for Owner-only access. */
  role?: UserRole;
  /** Optional controlled privacy state shared with sibling Home sections. */
  amountsHidden?: boolean;
  /** Optional controlled toggle handler for shared privacy state. */
  onToggleAmountsHidden?: () => void;
  /** True only while real data is actively being loaded (no artificial delays). */
  loading?: boolean;
  /** Short English error message when summary data cannot be loaded. */
  error?: string | null;
  /** Called when the user taps Retry on an error state. */
  onRetry?: () => void;
  className?: string;
}

/**
 * Self-contained Home Screen "Today's Summary" section with Owner-only access
 * gating, integer-paise Asia/Kolkata calculations, layout-matched loading
 * skeleton, safe error handling (never replaces missing data with ₹0), and
 * the Eye / EyeOff visual privacy toggle.
 */
export function TodaySalesSummary({
  transactions,
  referenceDate,
  role = "owner",
  amountsHidden: controlledHidden,
  onToggleAmountsHidden,
  loading = false,
  error = null,
  onRetry,
  className,
}: TodaySalesSummaryProps) {
  const [localHidden, setLocalHidden] = useFinancialPrivacy();
  const amountsHidden =
    controlledHidden !== undefined ? controlledHidden : localHidden;
  const handleToggle =
    onToggleAmountsHidden ?? (() => setLocalHidden((prev) => !prev));

  const effectiveDate = useMemo(
    () => referenceDate ?? new Date(),
    [referenceDate],
  );

  const hasExplicitRecords = transactions !== undefined;
  const sourceRecords = useMemo(
    () => transactions ?? createSampleTodayTransactions(effectiveDate),
    [transactions, effectiveDate],
  );

  const summary = useMemo(
    () =>
      loading || (error && !hasExplicitRecords)
        ? null
        : calculateTodaySalesSummary(sourceRecords, effectiveDate),
    [loading, error, hasExplicitRecords, sourceRecords, effectiveDate],
  );

  // Prepared for future RBAC: financial summaries are visible to Owner only.
  if (role !== "owner") {
    return null;
  }

  return (
    <HomeSection
      id="todays-summary"
      title="Today's Summary"
      plain
      className={className}
      action={
        <button
          type="button"
          data-testid="summary-privacy-toggle"
          aria-label={
            amountsHidden ? "Show financial amounts" : "Hide financial amounts"
          }
          aria-pressed={amountsHidden}
          title={
            amountsHidden ? "Show financial amounts" : "Hide financial amounts"
          }
          onClick={handleToggle}
          className="ds-focus-ring -my-2 -mr-2 inline-flex min-h-touch min-w-touch items-center justify-center rounded-md text-fg-secondary transition-colors duration-100 hover:bg-bg-subtle hover:text-fg-primary active:bg-bg-muted motion-reduce:transition-none"
        >
          {amountsHidden ? (
            <EyeOff size={18} strokeWidth={1.9} aria-hidden="true" />
          ) : (
            <Eye size={18} strokeWidth={1.9} aria-hidden="true" />
          )}
        </button>
      }
    >
      {loading ? (
        <SalesSummarySkeleton />
      ) : error && !summary ? (
        <SectionErrorState
          testId="summary-error-state"
          message={error}
          onRetry={onRetry}
        />
      ) : (
        <div className="flex flex-col gap-2.5">
          {error && (
            <SectionErrorState
              compact
              testId="summary-error-banner"
              message={error}
              onRetry={onRetry}
            />
          )}
          {summary && (
            <SalesSummaryCard summary={summary} amountsHidden={amountsHidden} />
          )}
        </div>
      )}
    </HomeSection>
  );
}
