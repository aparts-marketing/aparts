import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Smartphone,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, TextInput } from "../../../design-system";
import { BottomSheet } from "../../../layout";
import type { RecordPaymentInput } from "../../repository/customerLedgerRepository";
import {
  computeCustomerDetailsFinancials,
  getTodayLocalDateKey,
} from "../../services/customerLedgerEngine";
import {
  buildAutoAllocationPreview,
  buildManualAllocationPreview,
  distributeAcrossSelectedDebts,
  getEligibleDebtsForDate,
  hasDuplicateUpiReference,
  parsePaymentAmountToPaise,
  validatePaymentDate,
  type AllocationMode,
} from "../../services/customerPaymentService";
import { matchesCustomerQuery } from "../../services/customerSearchService";
import type {
  CustomerReceiptRecord,
  LedgerDataset,
  ReceiptPaymentMethod,
} from "../../types/customerLedgerTypes";
import type { CustomerViewItem } from "../../types/customerTypes";
import {
  formatCustomerDate,
  formatCustomerRupees,
} from "../../utils/customerFormatters";
import { formatIndianPhoneDisplay } from "../../utils/phoneValidation";
import { CustomerSearch } from "../CustomerSearch";

export interface ReceivePaymentSheetProps {
  open: boolean;
  /** Preselected customer account ID (or null to pick from searchable selector). */
  initialAccountId?: string | null;
  /** Optional bill/opening debt ID to preselect in Select Bills mode. */
  initialBillId?: string | null;
  allViewItems: readonly CustomerViewItem[];
  ledgerDataset: LedgerDataset;
  onClose: () => void;
  onRecordPayment: (input: RecordPaymentInput) => {
    receipt: CustomerReceiptRecord;
    duplicateIgnored: boolean;
  };
  onViewReceipt: (receipt: CustomerReceiptRecord) => void;
  onViewLedger: (accountId: string) => void;
}

function createOperationId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `op-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function formatPaiseInput(paise: number): string {
  if (!Number.isFinite(paise) || paise <= 0) return "";
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}

const QUICK_AMOUNTS = [10000, 50000, 100000, 500000] as const;

export function ReceivePaymentSheet({
  open,
  initialAccountId = null,
  initialBillId = null,
  allViewItems,
  ledgerDataset,
  onClose,
  onRecordPayment,
  onViewReceipt,
  onViewLedger,
}: ReceivePaymentSheetProps) {
  const todayKey = getTodayLocalDateKey();

  const [step, setStep] = useState<"entry" | "confirm" | "success">("entry");
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(
    initialAccountId,
  );
  const [customerSearch, setCustomerSearch] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [method, setMethod] = useState<ReceiptPaymentMethod>("Cash");
  const [paymentDate, setPaymentDate] = useState(todayKey);
  const [transactionRef, setTransactionRef] = useState("");
  const [notes, setNotes] = useState("");
  const [allocationMode, setAllocationMode] =
    useState<AllocationMode>("oldest_first");
  const [selectedDebtIds, setSelectedDebtIds] = useState<Set<string>>(
    new Set(),
  );
  const [manualAmounts, setManualAmounts] = useState<Record<string, string>>(
    {},
  );
  const [error, setError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [posting, setPosting] = useState(false);
  const [savedReceipt, setSavedReceipt] =
    useState<CustomerReceiptRecord | null>(null);
  const [savedAccountId, setSavedAccountId] = useState<string | null>(null);

  const opIdRef = useRef<string>(createOperationId());
  const postLockRef = useRef(false);

  const selectedViewItem = useMemo(
    () =>
      selectedAccountId
        ? (allViewItems.find(
            (i) => i.customer.accountId === selectedAccountId,
          ) ?? null)
        : null,
    [allViewItems, selectedAccountId],
  );

  const financials = useMemo(
    () =>
      selectedAccountId
        ? computeCustomerDetailsFinancials(selectedAccountId, ledgerDataset)
        : null,
    [selectedAccountId, ledgerDataset],
  );

  // Initialize state cleanly whenever sheet opens
  useEffect(() => {
    if (!open) return;
    setStep("entry");
    setSelectedAccountId(initialAccountId);
    setCustomerSearch("");
    setMethod("Cash");
    setPaymentDate(todayKey);
    setTransactionRef("");
    setNotes("");
    setError(null);
    setConfirmDiscard(false);
    setPosting(false);
    setSavedReceipt(null);
    setSavedAccountId(null);
    opIdRef.current = createOperationId();
    postLockRef.current = false;

    if (initialAccountId && initialBillId) {
      const fin = computeCustomerDetailsFinancials(
        initialAccountId,
        ledgerDataset,
      );
      const targetDebt = fin.outstandingItems.find(
        (d) => d.targetId === initialBillId,
      );
      if (targetDebt) {
        const amtStr = formatPaiseInput(targetDebt.remainingPaise);
        setAllocationMode("select_bills");
        setSelectedDebtIds(new Set([targetDebt.targetId]));
        setManualAmounts({ [targetDebt.targetId]: amtStr });
        setAmountInput(amtStr);
        return;
      }
    }
    setAllocationMode("oldest_first");
    setSelectedDebtIds(new Set());
    setManualAmounts({});
    setAmountInput("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialAccountId, initialBillId, todayKey]);

  const customersWithDues = useMemo(() => {
    const withDues = allViewItems.filter(
      (i) => i.financial && i.financial.outstandingPaise > 0,
    );
    withDues.sort((a, b) => {
      const ba = a.financial?.outstandingPaise ?? 0;
      const bb = b.financial?.outstandingPaise ?? 0;
      return bb - ba;
    });
    if (!customerSearch.trim()) return withDues;
    return withDues.filter((i) => matchesCustomerQuery(i, customerSearch));
  }, [allViewItems, customerSearch]);

  const eligibleDebts = useMemo(
    () => (financials ? getEligibleDebtsForDate(financials, paymentDate) : []),
    [financials, paymentDate],
  );

  const totalEligiblePaise = useMemo(
    () => eligibleDebts.reduce((s, d) => s + d.remainingPaise, 0),
    [eligibleDebts],
  );

  const parsedAmount = useMemo(
    () => (amountInput.trim() ? parsePaymentAmountToPaise(amountInput) : null),
    [amountInput],
  );

  const amountPaise = parsedAmount?.valid ? parsedAmount.paise : 0;

  const autoPreview = useMemo(
    () => buildAutoAllocationPreview(eligibleDebts, amountPaise),
    [eligibleDebts, amountPaise],
  );

  const manualPreview = useMemo(
    () =>
      buildManualAllocationPreview(
        eligibleDebts,
        selectedDebtIds,
        manualAmounts,
        amountPaise,
      ),
    [eligibleDebts, selectedDebtIds, manualAmounts, amountPaise],
  );

  const activePreview =
    allocationMode === "oldest_first" ? autoPreview : manualPreview;

  const remainingAfterPayment = financials
    ? Math.max(0, financials.outstandingPaise - amountPaise)
    : 0;

  const duplicateUpiWarning = useMemo(
    () =>
      method === "UPI" &&
      hasDuplicateUpiReference(ledgerDataset.receipts, transactionRef),
    [method, ledgerDataset.receipts, transactionRef],
  );

  const hasUnsavedInput =
    step !== "success" &&
    (Boolean(amountInput.trim()) ||
      Boolean(transactionRef.trim()) ||
      Boolean(notes.trim()));

  function handleRequestClose() {
    if (hasUnsavedInput) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  }

  function handleQuickAdd(deltaPaise: number) {
    setError(null);
    const maxAllowed =
      allocationMode === "select_bills" && selectedDebtIds.size > 0
        ? eligibleDebts
            .filter((d) => selectedDebtIds.has(d.targetId))
            .reduce((s, d) => s + d.remainingPaise, 0)
        : totalEligiblePaise;
    const base = parsedAmount?.valid ? parsedAmount.paise : 0;
    const next = Math.min(maxAllowed, base + deltaPaise);
    if (next > 0) {
      setAmountInput(formatPaiseInput(next));
    }
  }

  function handlePayFullBalance() {
    setError(null);
    if (totalEligiblePaise <= 0) return;
    setAmountInput(formatPaiseInput(totalEligiblePaise));
    if (allocationMode === "select_bills") {
      const allIds = new Set(eligibleDebts.map((d) => d.targetId));
      setSelectedDebtIds(allIds);
      const nextMap: Record<string, string> = {};
      for (const d of eligibleDebts) {
        nextMap[d.targetId] = formatPaiseInput(d.remainingPaise);
      }
      setManualAmounts(nextMap);
    }
  }

  function toggleDebtSelection(targetId: string) {
    setError(null);
    setSelectedDebtIds((prev) => {
      const next = new Set(prev);
      if (next.has(targetId)) {
        next.delete(targetId);
        setManualAmounts((m) => {
          const copy = { ...m };
          delete copy[targetId];
          return copy;
        });
      } else {
        next.add(targetId);
      }
      return next;
    });
  }

  function handleAllocateSelected() {
    setError(null);
    if (!parsedAmount?.valid || selectedDebtIds.size === 0) return;
    setManualAmounts(
      distributeAcrossSelectedDebts(
        eligibleDebts,
        selectedDebtIds,
        parsedAmount.paise,
      ),
    );
  }

  function handlePaySelectedBalance() {
    setError(null);
    const nextMap: Record<string, string> = {};
    let sum = 0;
    for (const d of eligibleDebts) {
      if (selectedDebtIds.has(d.targetId)) {
        nextMap[d.targetId] = formatPaiseInput(d.remainingPaise);
        sum += d.remainingPaise;
      }
    }
    setManualAmounts(nextMap);
    if (sum > 0) {
      setAmountInput(formatPaiseInput(sum));
    }
  }

  function handleReviewPayment() {
    setError(null);
    if (!selectedAccountId || !financials) {
      setError("Select a customer with outstanding dues.");
      return;
    }
    const dateErr = validatePaymentDate(paymentDate, todayKey);
    if (dateErr) {
      setError(dateErr);
      return;
    }
    const amtCheck = parsePaymentAmountToPaise(amountInput);
    if (!amtCheck.valid) {
      setError(amtCheck.error ?? "Enter a valid payment amount.");
      return;
    }
    if (amtCheck.paise > totalEligiblePaise) {
      setError(
        `Amount cannot exceed eligible dues (${formatCustomerRupees(totalEligiblePaise)}).`,
      );
      return;
    }
    if (allocationMode === "oldest_first") {
      if (autoPreview.allocations.length === 0) {
        setError("No eligible debts found on or before this payment date.");
        return;
      }
    } else {
      if (!manualPreview.valid) {
        setError(
          manualPreview.error ??
            "Allocate the full payment amount before continuing.",
        );
        return;
      }
    }
    setStep("confirm");
  }

  function handleConfirmPayment() {
    if (
      postLockRef.current ||
      !selectedAccountId ||
      !selectedViewItem ||
      !financials
    ) {
      return;
    }
    postLockRef.current = true;
    setPosting(true);
    setError(null);

    try {
      const result = onRecordPayment({
        accountId: selectedAccountId,
        amountPaise,
        method,
        paymentDate,
        transactionReference: method === "UPI" ? transactionRef.trim() : "",
        notes: notes.trim(),
        allocations: activePreview.allocations,
        operationId: opIdRef.current,
        actor: "Shop Owner",
        expectedPreviousBalancePaise: financials.outstandingPaise,
        customerSnapshot: {
          displayName: selectedViewItem.displayName,
          reference: selectedViewItem.customer.reference,
          phone: selectedViewItem.customer.primaryPhone,
          location: selectedViewItem.customer.location,
        },
      });
      setSavedReceipt(result.receipt);
      setSavedAccountId(selectedAccountId);
      setStep("success");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not record payment.",
      );
      setStep("entry");
      postLockRef.current = false;
      setPosting(false);
    }
  }

  const sheetTitle =
    step === "confirm"
      ? "Confirm Payment"
      : step === "success"
        ? "Payment Recorded"
        : "Receive Payment";

  return (
    <BottomSheet open={open} title={sheetTitle} onClose={handleRequestClose}>
      <div
        data-testid="receive-payment-sheet"
        className="flex max-h-[78dvh] flex-col gap-3.5 overflow-y-auto pr-0.5 text-[13px]"
      >
        {confirmDiscard ? (
          <div className="flex flex-col gap-3">
            <p className="text-[14px] font-semibold text-fg-primary">
              Discard unsaved payment details?
            </p>
            <p className="text-[13px] text-fg-secondary">
              No payment has been recorded yet.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                onClick={() => setConfirmDiscard(false)}
              >
                Continue Editing
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setConfirmDiscard(false);
                  onClose();
                }}
                className="border-error-border bg-error-soft text-error-text"
              >
                Discard
              </Button>
            </div>
          </div>
        ) : step === "success" && savedReceipt ? (
          <div
            data-testid="payment-success-screen"
            className="flex flex-col gap-4"
          >
            <div className="flex flex-col items-center gap-1.5 rounded-xl border border-success-border bg-success-soft/80 p-4 text-center">
              <CheckCircle2
                size={36}
                strokeWidth={2}
                className="text-success-text"
                aria-hidden="true"
              />
              <p className="text-[14px] font-semibold text-success-text">
                Payment Recorded
              </p>
              <p
                data-testid="payment-success-amount"
                className="ds-numeric text-[28px] font-bold leading-8 text-fg-primary"
              >
                {formatCustomerRupees(savedReceipt.amountPaise)}
              </p>
              {(savedReceipt.newBalancePaise ?? 0) === 0 && (
                <span
                  data-testid="all-dues-settled-badge"
                  className="mt-1 rounded-full border border-success-border bg-surface px-3 py-0.5 text-[12px] font-semibold text-success-text"
                >
                  All dues settled
                </span>
              )}
            </div>

            <dl className="flex flex-col gap-1.5 rounded-lg border border-edge-subtle bg-surface p-3 text-[13px]">
              <div className="flex justify-between gap-2">
                <dt className="text-fg-muted">Customer</dt>
                <dd className="text-right font-semibold text-fg-primary">
                  {savedReceipt.customerSnapshot?.displayName ??
                    selectedViewItem?.displayName}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-fg-muted">Method</dt>
                <dd className="font-medium text-fg-primary">
                  {savedReceipt.method}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-fg-muted">Receipt</dt>
                <dd
                  data-testid="payment-success-receipt-ref"
                  className="ds-numeric font-bold text-fg-primary"
                >
                  {savedReceipt.reference}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-t border-edge-subtle pt-1.5">
                <dt className="text-fg-muted">Previous Balance</dt>
                <dd className="ds-numeric font-medium text-fg-primary">
                  {formatCustomerRupees(savedReceipt.previousBalancePaise ?? 0)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="font-semibold text-fg-primary">
                  Remaining Balance
                </dt>
                <dd
                  data-testid="payment-success-remaining"
                  className="ds-numeric font-bold text-fg-primary"
                >
                  {formatCustomerRupees(savedReceipt.newBalancePaise ?? 0)}
                </dd>
              </div>
            </dl>

            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                data-testid="success-view-receipt"
                onClick={() => {
                  onClose();
                  onViewReceipt(savedReceipt);
                }}
              >
                View Receipt
              </Button>
              <Button
                variant="outline"
                data-testid="success-view-ledger"
                onClick={() => {
                  const id = savedAccountId;
                  onClose();
                  if (id) onViewLedger(id);
                }}
              >
                View Ledger
              </Button>
            </div>
            <Button
              variant="primary"
              fullWidth
              data-testid="success-done-button"
              onClick={onClose}
            >
              Done
            </Button>
          </div>
        ) : step === "confirm" && selectedViewItem && financials ? (
          <div
            data-testid="payment-confirm-step"
            className="flex flex-col gap-3.5"
          >
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-error-border bg-error-soft px-3 py-2 text-[13px] font-medium text-error-text"
              >
                {error}
              </div>
            )}

            <dl className="flex flex-col gap-1.5 rounded-lg border border-edge-subtle bg-surface-subtle p-3">
              <div className="flex justify-between gap-2">
                <dt className="text-fg-muted">Customer</dt>
                <dd className="text-right font-semibold text-fg-primary">
                  {selectedViewItem.displayName}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-fg-muted">Amount Received</dt>
                <dd className="ds-numeric text-[16px] font-bold text-success-text">
                  {formatCustomerRupees(amountPaise)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-fg-muted">Method</dt>
                <dd className="font-medium text-fg-primary">{method}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-fg-muted">Payment Date</dt>
                <dd className="ds-numeric font-medium text-fg-primary">
                  {paymentDate}
                </dd>
              </div>
              {method === "UPI" && transactionRef.trim() && (
                <div className="flex justify-between gap-2">
                  <dt className="text-fg-muted">UPI Reference</dt>
                  <dd className="ds-numeric font-medium text-fg-primary">
                    {transactionRef.trim()}
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-2 border-t border-edge-subtle pt-1.5">
                <dt className="text-fg-muted">Previous Outstanding</dt>
                <dd className="ds-numeric font-medium text-fg-primary">
                  {formatCustomerRupees(financials.outstandingPaise)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="font-bold text-fg-primary">New Outstanding</dt>
                <dd className="ds-numeric font-bold text-fg-primary">
                  {formatCustomerRupees(remainingAfterPayment)}
                </dd>
              </div>
            </dl>

            {/* Allocation Preview */}
            <div className="overflow-hidden rounded-lg border border-edge-subtle bg-surface">
              <div className="border-b border-edge-subtle bg-surface-subtle px-3 py-2 text-[12px] font-semibold text-fg-secondary">
                Allocation Breakdown
              </div>
              <ul className="divide-y divide-edge-subtle">
                {activePreview.rows.map((row) => (
                  <li
                    key={row.targetId}
                    className="flex flex-col gap-0.5 px-3 py-2.5 text-[12px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="ds-numeric font-semibold text-fg-primary">
                        {row.targetType === "opening_balance"
                          ? `Opening Balance (${row.reference})`
                          : `Bill ${row.reference}`}
                      </span>
                      {row.fullySettled && (
                        <span className="rounded-full border border-success-border bg-success-soft px-2 py-0.5 text-[10px] font-semibold text-success-text">
                          Settled
                        </span>
                      )}
                    </div>
                    <p className="ds-numeric text-fg-secondary">
                      Previous Due: {formatCustomerRupees(row.previousDuePaise)}{" "}
                      ·{" "}
                      <strong className="text-success-text">
                        Paying: {formatCustomerRupees(row.payingNowPaise)}
                      </strong>{" "}
                      · Remaining:{" "}
                      {formatCustomerRupees(row.remainingAfterPaise)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-edge-subtle pt-3">
              <Button
                variant="outline"
                disabled={posting}
                onClick={() => setStep("entry")}
              >
                Edit
              </Button>
              <Button
                variant="primary"
                disabled={posting}
                data-testid="confirm-payment-button"
                onClick={handleConfirmPayment}
              >
                {posting ? "Recording…" : "Confirm Payment"}
              </Button>
            </div>
          </div>
        ) : !selectedAccountId || !selectedViewItem || !financials ? (
          /* Customer Selector (when no customer is preselected) */
          <div className="flex flex-col gap-3">
            <CustomerSearch
              value={customerSearch}
              onChange={setCustomerSearch}
              placeholder="Search customers with dues"
            />
            {customersWithDues.length === 0 ? (
              <p className="rounded-lg border border-dashed border-edge-default bg-surface-subtle px-4 py-6 text-center text-fg-secondary">
                No customers with eligible outstanding dues.
              </p>
            ) : (
              <ul className="flex max-h-[50dvh] flex-col divide-y divide-edge-subtle overflow-y-auto rounded-lg border border-edge-subtle bg-surface">
                {customersWithDues.map((item) => (
                  <li key={item.customer.accountId}>
                    <button
                      type="button"
                      data-testid={`payment-select-customer-${item.customer.reference}`}
                      onClick={() => {
                        setSelectedAccountId(item.customer.accountId);
                        setError(null);
                      }}
                      className="ds-focus-ring flex min-h-touch w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-surface-subtle"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate font-semibold text-fg-primary">
                            {item.displayName}
                          </span>
                          {item.customer.status === "archived" && (
                            <span className="rounded-full border border-neutral-border bg-neutral-soft px-1.5 py-0.5 text-[10px] font-semibold text-neutral-text">
                              Archived
                            </span>
                          )}
                        </div>
                        <p className="ds-numeric text-[11px] text-fg-muted">
                          {[item.customer.reference, item.customer.location]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <span className="ds-numeric shrink-0 font-bold text-warning-text">
                        {formatCustomerRupees(
                          item.financial?.outstandingPaise ?? 0,
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          /* Entry Step */
          <div className="flex flex-col gap-3.5">
            {/* Section 1 — Customer */}
            <div className="flex items-start justify-between gap-2 rounded-lg border border-edge-subtle bg-surface-subtle p-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-fg-primary">
                    {selectedViewItem.displayName}
                  </span>
                  {selectedViewItem.customer.status === "archived" && (
                    <span className="rounded-full border border-neutral-border bg-neutral-soft px-2 py-0.5 text-[10px] font-semibold text-neutral-text">
                      Archived
                    </span>
                  )}
                </div>
                <p className="ds-numeric text-[11px] text-fg-muted">
                  {[
                    selectedViewItem.customer.reference,
                    selectedViewItem.customer.location,
                    selectedViewItem.customer.primaryPhone
                      ? formatIndianPhoneDisplay(
                          selectedViewItem.customer.primaryPhone,
                        )
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              {!initialAccountId && (
                <button
                  type="button"
                  onClick={() => setSelectedAccountId(null)}
                  className="ds-focus-ring inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded px-2 text-[12px] font-semibold text-fg-brand hover:bg-brand-primary-soft/60"
                >
                  <ArrowLeft size={13} aria-hidden="true" />
                  <span>Change</span>
                </button>
              )}
            </div>

            {/* Section 2 — Financial Summary */}
            <dl className="grid grid-cols-2 gap-2 rounded-lg border border-edge-subtle bg-surface p-3 text-[12px]">
              <div>
                <dt className="text-fg-muted">Current Outstanding</dt>
                <dd className="ds-numeric text-[15px] font-bold text-warning-text">
                  {formatCustomerRupees(financials.outstandingPaise)}
                </dd>
              </div>
              <div>
                <dt className="text-fg-muted">Opening Dues Left</dt>
                <dd className="ds-numeric font-semibold text-fg-primary">
                  {formatCustomerRupees(financials.remainingOpeningDuePaise)}
                </dd>
              </div>
              <div>
                <dt className="text-fg-muted">Outstanding Bills</dt>
                <dd className="ds-numeric font-semibold text-fg-primary">
                  {financials.outstandingBillCount}
                </dd>
              </div>
              <div>
                <dt className="text-fg-muted">Oldest Outstanding</dt>
                <dd className="ds-numeric font-medium text-fg-primary">
                  {formatCustomerDate(financials.oldestOutstandingDate)}
                </dd>
              </div>
            </dl>

            {error && (
              <div
                role="alert"
                data-testid="payment-entry-error"
                className="rounded-lg border border-error-border bg-error-soft px-3 py-2 text-[13px] font-medium text-error-text"
              >
                {error}
              </div>
            )}

            {/* Section 3 — Amount & Payment Details */}
            <div className="flex flex-col gap-2.5">
              <TextInput
                id="payment-amount"
                data-testid="payment-amount-input"
                label="Amount Received"
                required
                type="text"
                inputMode="decimal"
                prefix="₹"
                placeholder="0.00"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setError(null);
                }}
                className="[&_input]:text-[22px] [&_input]:font-bold"
              />

              <div className="flex flex-wrap gap-1.5">
                {QUICK_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handleQuickAdd(amt)}
                    className="ds-focus-ring min-h-[38px] rounded-full border border-edge-default bg-surface px-3 text-[12px] font-semibold text-fg-primary hover:bg-surface-subtle"
                  >
                    +{formatCustomerRupees(amt)}
                  </button>
                ))}
                <button
                  type="button"
                  data-testid="pay-full-balance-button"
                  onClick={handlePayFullBalance}
                  className="ds-focus-ring min-h-[38px] rounded-full border border-brand-primary-border bg-brand-primary-soft/70 px-3 text-[12px] font-semibold text-fg-brand hover:bg-brand-primary-soft"
                >
                  Pay Full Balance
                </button>
                {amountInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setAmountInput("");
                      setError(null);
                    }}
                    className="ds-focus-ring min-h-[38px] rounded-full px-2.5 text-[12px] font-semibold text-fg-muted hover:text-fg-primary"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Payment Method Toggle */}
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["Cash", Banknote],
                    ["UPI", Smartphone],
                  ] as const
                ).map(([m, Icon]) => {
                  const active = method === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={active}
                      data-testid={`payment-method-${m.toLowerCase()}`}
                      onClick={() => setMethod(m)}
                      className={[
                        "ds-focus-ring inline-flex min-h-touch items-center justify-center gap-2 rounded-lg border text-[14px] font-semibold",
                        active
                          ? "border-brand-primary bg-brand-primary text-fg-inverse"
                          : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
                      ].join(" ")}
                    >
                      <Icon size={18} strokeWidth={2} aria-hidden="true" />
                      <span>{m}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <TextInput
                  id="payment-date"
                  data-testid="payment-date-input"
                  label="Payment Date"
                  type="date"
                  max={todayKey}
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                />
                {method === "UPI" && (
                  <TextInput
                    id="payment-upi-ref"
                    data-testid="payment-upi-ref-input"
                    label="Transaction Reference"
                    placeholder="Optional UPI Ref"
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                  />
                )}
              </div>

              {duplicateUpiWarning && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-warning-border bg-warning-soft px-3 py-2 text-[12px] text-warning-text"
                >
                  <AlertTriangle
                    size={15}
                    className="mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    This UPI transaction reference is already recorded in a
                    previous receipt. Confirm this is not a duplicate entry.
                  </span>
                </div>
              )}

              <TextInput
                id="payment-notes"
                label="Notes"
                placeholder="Optional payment note"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            {/* Section 4 — Allocation Mode */}
            <div className="flex flex-col gap-2.5 rounded-lg border border-edge-subtle bg-surface-subtle/60 p-3">
              <div className="grid grid-cols-2 gap-1.5 rounded-md border border-edge-subtle bg-surface p-1">
                {(
                  [
                    ["oldest_first", "Oldest Dues First"],
                    ["select_bills", "Select Bills"],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={allocationMode === mode}
                    data-testid={`allocation-mode-${mode}`}
                    onClick={() => {
                      setAllocationMode(mode);
                      setError(null);
                    }}
                    className={[
                      "ds-focus-ring min-h-[38px] rounded px-2 text-[12px] font-semibold",
                      allocationMode === mode
                        ? "bg-secondary text-fg-inverse"
                        : "text-fg-secondary hover:text-fg-primary",
                    ].join(" ")}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {allocationMode === "oldest_first" ? (
                <div className="flex flex-col gap-1.5 text-[12px]">
                  {autoPreview.rows.length === 0 ? (
                    <p className="text-fg-muted">
                      Enter an amount to preview oldest-first allocation.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-1">
                      {autoPreview.rows.map((r) => (
                        <li
                          key={r.targetId}
                          className="flex items-center justify-between gap-2 rounded bg-surface px-2.5 py-1.5"
                        >
                          <span className="ds-numeric font-medium text-fg-primary">
                            {r.reference}
                            {r.fullySettled ? " (Settled)" : ""}
                          </span>
                          <span className="ds-numeric font-semibold text-success-text">
                            {formatCustomerRupees(r.payingNowPaise)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedDebtIds(
                          new Set(eligibleDebts.map((d) => d.targetId)),
                        )
                      }
                      className="rounded border border-edge-default bg-surface px-2 py-1 font-semibold text-fg-secondary hover:bg-bg-subtle"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDebtIds(new Set());
                        setManualAmounts({});
                      }}
                      className="rounded border border-edge-default bg-surface px-2 py-1 font-semibold text-fg-secondary hover:bg-bg-subtle"
                    >
                      Clear Selection
                    </button>
                    <button
                      type="button"
                      onClick={handleAllocateSelected}
                      className="rounded border border-brand-primary-border bg-brand-primary-soft/60 px-2 py-1 font-semibold text-fg-brand"
                    >
                      Allocate Selected
                    </button>
                    <button
                      type="button"
                      onClick={handlePaySelectedBalance}
                      className="rounded border border-brand-primary-border bg-brand-primary-soft/60 px-2 py-1 font-semibold text-fg-brand"
                    >
                      Pay Selected Balance
                    </button>
                  </div>

                  <ul className="flex flex-col gap-1.5">
                    {eligibleDebts.map((d) => {
                      const checked = selectedDebtIds.has(d.targetId);
                      return (
                        <li
                          key={d.targetId}
                          className="flex flex-col gap-1.5 rounded-md border border-edge-subtle bg-surface p-2.5 text-[12px]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                data-testid={`select-debt-${d.reference}`}
                                onChange={() => toggleDebtSelection(d.targetId)}
                                className="mt-0.5 h-4 w-4 accent-[#087b67]"
                              />
                              <div className="min-w-0">
                                <span className="ds-numeric font-semibold text-fg-primary">
                                  {d.reference}
                                </span>
                                <p className="ds-numeric text-[11px] text-fg-muted">
                                  {formatCustomerDate(d.originalDate)} · Rem{" "}
                                  {formatCustomerRupees(d.remainingPaise)}
                                </p>
                              </div>
                            </label>
                            {checked && (
                              <input
                                type="text"
                                inputMode="decimal"
                                aria-label={`Allocation for ${d.reference}`}
                                data-testid={`alloc-input-${d.reference}`}
                                placeholder="0"
                                value={manualAmounts[d.targetId] ?? ""}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setManualAmounts((prev) => ({
                                    ...prev,
                                    [d.targetId]: val,
                                  }));
                                  setError(null);
                                }}
                                className="ds-numeric min-h-[36px] w-24 rounded border border-edge-default bg-surface px-2 text-right text-[13px] font-semibold text-fg-primary"
                              />
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="flex flex-wrap justify-between gap-2 rounded bg-surface px-2.5 py-1.5 text-[11px] font-medium">
                    <span className="ds-numeric text-fg-secondary">
                      Allocated:{" "}
                      {formatCustomerRupees(manualPreview.allocatedPaise)}
                    </span>
                    <span
                      className={
                        manualPreview.unallocatedPaise === 0
                          ? "ds-numeric text-success-text"
                          : "ds-numeric text-warning-text"
                      }
                    >
                      Unallocated:{" "}
                      {formatCustomerRupees(manualPreview.unallocatedPaise)}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Sticky Bottom Remaining + Review */}
            <div className="sticky bottom-0 flex flex-col gap-2 border-t border-edge-subtle bg-surface pt-3">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-fg-secondary">
                  Remaining After Payment
                </span>
                <span
                  data-testid="payment-remaining-preview"
                  className="ds-numeric text-[16px] font-bold text-fg-primary"
                >
                  {formatCustomerRupees(remainingAfterPayment)}
                </span>
              </div>
              <Button
                variant="primary"
                fullWidth
                data-testid="review-payment-button"
                onClick={handleReviewPayment}
              >
                Review Payment
              </Button>
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
