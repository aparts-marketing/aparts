import { readTransactions } from "../home/transactionSource";
import { TRANSACTION_TYPE_LABELS } from "../home/recentTransactions";
import { getKolkataDateKey } from "../home/salesSummary";
import { ArrowLeft } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Card } from "../design-system/components";
import {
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
 * Transaction History page (/transactions).
 * Distinct from /sales; reuses shared privacy state and read-only details sheet.
 */
export function TransactionHistoryPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [amountsHidden] = useFinancialPrivacy();

  const sessionIdRef = useRef<string>(
    Math.random().toString(36).slice(2) + Date.now().toString(36),
  );

  const referenceDate = useMemo(() => new Date(), []);
  const allTransactions = useMemo(
    () => getRecentTransactions(readTransactions(referenceDate)),
    [referenceDate],
  );

  const [query, search] = useState("");
  const [type, filter] = useState("");
  const [date, setDate] = useState("");
  const visible = allTransactions.items.filter(
    (tx) =>
      (!type || tx.type === type) &&
      (!date || getKolkataDateKey(new Date(tx.occurredAt)) === date) &&
      [
        tx.reference,
        tx.partyName,
        tx.paymentMethod,
        TRANSACTION_TYPE_LABELS[tx.type],
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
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
        <h1
          data-testid="transactions-page-heading"
          className="text-[22px] font-bold leading-7 tracking-[-0.025em] text-fg-primary"
        >
          Transaction History
        </h1>
        <p className="text-[14px] leading-5 text-fg-secondary">
          Sample records and sales posted in this browser · Dates in IST
        </p>
        <input
          type="search"
          className="min-h-touch w-full rounded-lg border border-edge-default bg-surface px-3"
          aria-label="Search transactions"
          placeholder="Name, reference or payment method"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <div className="grid gap-2 min-[380px]:grid-cols-2">
          <select
            aria-label="Transaction type"
            className="min-h-touch w-full min-w-0 rounded-lg border border-edge-default bg-surface px-2"
            value={type}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">All types</option>
            {Object.entries(TRANSACTION_TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <input
            aria-label="Transaction date"
            type="date"
            className="min-h-touch w-full min-w-0 rounded-lg border border-edge-default bg-surface px-2"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div className="flex items-center justify-between text-sm">
          <span role="status">
            {visible.length} of {allTransactions.totalCount} completed
          </span>
          <button
            className="min-h-touch font-semibold text-fg-brand"
            onClick={() => {
              search("");
              filter("");
              setDate("");
            }}
          >
            Clear filters
          </button>
        </div>
      </Card>
      {!visible.length && (
        <p className="py-6 text-center">No matching transactions.</p>
      )}
      <div
        data-testid="all-transactions-list"
        className="divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle bg-surface shadow-xs"
      >
        {visible.map((tx) => (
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
