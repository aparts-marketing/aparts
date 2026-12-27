import { ArrowLeft } from "lucide-react";
import { useMemo, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Card, StatusBadge } from "../design-system/components";
import {
  createSampleRecentTransactions,
  getRecentTransactions,
  TransactionDetailsSheet,
  TransactionRow,
  useFinancialPrivacy,
  type TransactionRecord,
} from "../home";
import { hasInternalHistory } from "./routes";

interface TxHistoryOverlayState {
  apartsTxDetail?: string;
  apartsTxSession?: string;
}

/**
 * Temporary Transaction History placeholder page (/transactions).
 * Distinct from /sales; reuses shared privacy state and read-only details sheet.
 */
export function TransactionHistoryPlaceholderPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [amountsHidden] = useFinancialPrivacy();

  const sessionIdRef = useRef<string>(
    Math.random().toString(36).slice(2) + Date.now().toString(36),
  );

  const referenceDate = useMemo(() => new Date(), []);
  const allTransactions = useMemo(
    () => getRecentTransactions(createSampleRecentTransactions(referenceDate)),
    [referenceDate],
  );

  const historyState = (location.state ?? null) as TxHistoryOverlayState | null;
  const openTxId =
    historyState?.apartsTxDetail &&
    historyState?.apartsTxSession === sessionIdRef.current
      ? historyState.apartsTxDetail
      : null;

  const selectedTx = useMemo(
    () =>
      openTxId
        ? (allTransactions.items.find((tx) => tx.id === openTxId) ?? null)
        : null,
    [openTxId, allTransactions.items],
  );

  function handleBack() {
    if (hasInternalHistory()) {
      navigate(-1);
      return;
    }
    navigate("/", { replace: true });
  }

  function handleOpenDetails(tx: TransactionRecord) {
    if (openTxId === tx.id) return;
    navigate(location.pathname + location.search + location.hash, {
      state: {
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
    <div className="flex flex-col gap-4 md:gap-5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleBack}
          className="ds-focus-ring -ml-2 inline-flex min-h-touch items-center gap-1.5 rounded-md px-2 text-[14px] font-semibold text-fg-brand transition-colors duration-100 hover:bg-brand-primary-soft/60 active:bg-brand-primary-soft"
        >
          <ArrowLeft size={20} strokeWidth={1.9} aria-hidden="true" />
          <span>Back</span>
        </button>
      </div>

      <Card
        variant="subtle"
        padding="md"
        className="flex flex-col gap-2 border-brand-primary-border"
      >
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge variant="neutral">Placeholder</StatusBadge>
          <StatusBadge variant="info" dot>
            /transactions
          </StatusBadge>
          <StatusBadge variant="success">
            {allTransactions.totalCount} Completed
          </StatusBadge>
        </div>

        <h1
          data-testid="transactions-page-heading"
          className="text-[22px] font-bold leading-7 tracking-[-0.025em] text-fg-primary"
        >
          Transaction History
        </h1>
        <p className="text-[14px] leading-5 text-fg-secondary">
          Temporary transaction history preview showing all completed sample
          records. Full filtering and search will be added in a future phase.
        </p>
      </Card>

      <div
        data-testid="all-transactions-list"
        className="divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle bg-surface shadow-xs"
      >
        {allTransactions.items.map((tx) => (
          <TransactionRow
            key={tx.id}
            transaction={tx}
            referenceDate={referenceDate}
            amountsHidden={amountsHidden}
            onSelect={handleOpenDetails}
          />
        ))}
      </div>

      <TransactionDetailsSheet
        transaction={selectedTx}
        amountsHidden={amountsHidden}
        onClose={handleCloseDetails}
      />
    </div>
  );
}
