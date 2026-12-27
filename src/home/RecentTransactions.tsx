import { ArrowRight, ReceiptText } from "lucide-react";
import { useMemo, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { saveCurrentScrollPosition } from "../app/useScrollRestoration";
import type { UserRole } from "../more/menuConfig";
import { HomeSection } from "./HomeSection";
import { RecentTransactionsSkeleton } from "./HomeSkeletons";
import {
  getRecentTransactions,
  type TransactionRecord,
} from "./recentTransactions";
import { createSampleRecentTransactions } from "./recentTransactionsSampleData";
import { SectionErrorState } from "./SectionErrorState";
import { TransactionDetailsSheet } from "./TransactionDetailsSheet";
import { TransactionRow } from "./TransactionRow";

const MAX_HOME_TRANSACTIONS = 5;

interface TxDetailHistoryState {
  apartsTxDetail?: string;
  apartsTxSession?: string;
}

export interface RecentTransactionsProps {
  /** Optional transaction list; defaults to isolated preview sample records. */
  transactions?: readonly TransactionRecord[];
  /** Reference date used to format Today / Yesterday / older dates in IST. */
  referenceDate?: Date;
  /** Shared visual privacy flag controlled by Today's Summary toggle. */
  amountsHidden?: boolean;
  /** Override max visible rows (defaults to 5 on Home Screen). */
  maxVisible?: number;
  /** Sample active role; prepared for Owner-only visibility. */
  role?: UserRole;
  /** True only while real data is actively being loaded (no artificial delays). */
  loading?: boolean;
  /** Short English error message when transaction records cannot be loaded. */
  error?: string | null;
  /** Called when the user taps Retry on an error state. */
  onRetry?: () => void;
  className?: string;
}

/**
 * Self-contained Home Screen "Recent Transactions" section showing the latest
 * 5 completed records inside one white card, layout-matched loading skeleton,
 * safe error/retry state, history-backed read-only details sheet, shared
 * financial privacy, and View all navigation to /transactions.
 */
export function RecentTransactions({
  transactions,
  referenceDate,
  amountsHidden = false,
  maxVisible = MAX_HOME_TRANSACTIONS,
  role = "owner",
  loading = false,
  error = null,
  onRetry,
  className,
}: RecentTransactionsProps) {
  const location = useLocation();
  const navigate = useNavigate();

  // Mount-scoped token prevents stale bottom sheets after a hard reload.
  const sessionIdRef = useRef<string>(
    Math.random().toString(36).slice(2) + Date.now().toString(36),
  );

  const effectiveDate = useMemo(
    () => referenceDate ?? new Date(),
    [referenceDate],
  );

  const hasExplicitRecords = transactions !== undefined;
  const sourceRecords = useMemo(
    () => transactions ?? createSampleRecentTransactions(effectiveDate),
    [transactions, effectiveDate],
  );

  const recentResult = useMemo(
    () =>
      loading || (error && !hasExplicitRecords)
        ? null
        : getRecentTransactions(sourceRecords, maxVisible),
    [loading, error, hasExplicitRecords, sourceRecords, maxVisible],
  );

  const historyState = (location.state ?? null) as TxDetailHistoryState | null;
  const openTxId =
    historyState?.apartsTxDetail &&
    historyState?.apartsTxSession === sessionIdRef.current
      ? historyState.apartsTxDetail
      : null;

  const selectedTx = useMemo(
    () =>
      openTxId && recentResult
        ? (recentResult.items.find((tx) => tx.id === openTxId) ?? null)
        : null,
    [openTxId, recentResult],
  );

  // Prepared for future RBAC: financial transaction history is Owner-only.
  if (role !== "owner") {
    return null;
  }

  function handleOpenDetails(tx: TransactionRecord) {
    if (openTxId === tx.id) return;
    const prevState =
      location.state && typeof location.state === "object"
        ? (location.state as Record<string, unknown>)
        : {};
    navigate(location.pathname + location.search + location.hash, {
      state: {
        ...prevState,
        apartsTxDetail: tx.id,
        apartsTxSession: sessionIdRef.current,
      },
      replace: Boolean(openTxId),
    });
  }

  function handleCloseDetails() {
    if (!openTxId) return;
    navigate(-1);
  }

  return (
    <>
      <HomeSection
        id="recent-transactions"
        title="Recent Transactions"
        plain
        className={className}
        action={
          <Link
            to="/transactions"
            data-testid="recent-transactions-view-all"
            onClick={() => saveCurrentScrollPosition(location.pathname)}
            className="ds-focus-ring -my-2 -mr-1.5 inline-flex min-h-touch items-center gap-1 rounded-md px-1.5 text-[13px] font-semibold text-fg-brand transition-colors duration-100 hover:bg-brand-primary-soft/60 active:bg-brand-primary-soft motion-reduce:transition-none"
          >
            <span>View all</span>
            <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
          </Link>
        }
      >
        {loading ? (
          <RecentTransactionsSkeleton rows={maxVisible} />
        ) : error && !recentResult ? (
          <SectionErrorState
            testId="recent-transactions-error-state"
            message={error}
            onRetry={onRetry}
          />
        ) : (
          <div className="flex flex-col gap-2.5">
            {error && (
              <SectionErrorState
                compact
                testId="recent-transactions-error-banner"
                message={error}
                onRetry={onRetry}
              />
            )}

            {recentResult &&
              (recentResult.items.length === 0 ? (
                <div
                  data-testid="recent-transactions-empty"
                  className="flex flex-col items-center gap-1.5 rounded-lg border border-dashed border-edge-default bg-surface-subtle px-4 py-6 text-center"
                >
                  <ReceiptText
                    size={22}
                    strokeWidth={1.75}
                    className="text-fg-muted"
                    aria-hidden="true"
                  />
                  <p className="text-[14px] font-semibold leading-5 text-fg-primary">
                    No transactions yet
                  </p>
                  <p className="text-[13px] leading-[18px] text-fg-muted">
                    Your recent transactions will appear here.
                  </p>
                </div>
              ) : (
                <div
                  data-testid="recent-transactions-card"
                  className="divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle bg-surface shadow-xs"
                >
                  {recentResult.items.map((tx) => (
                    <TransactionRow
                      key={tx.id}
                      transaction={tx}
                      referenceDate={effectiveDate}
                      amountsHidden={amountsHidden}
                      onSelect={handleOpenDetails}
                    />
                  ))}
                </div>
              ))}
          </div>
        )}
      </HomeSection>

      <TransactionDetailsSheet
        transaction={selectedTx}
        amountsHidden={amountsHidden}
        onClose={handleCloseDetails}
      />
    </>
  );
}
