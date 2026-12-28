import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, TextInput } from "../../../design-system";
import { BottomSheet } from "../../../layout";
import {
  validateOpeningBalanceInput,
  type AddOpeningBalanceInput,
} from "../../repository/customerLedgerRepository";
import { getTodayLocalDateKey } from "../../services/customerLedgerEngine";
import type { LedgerDataset } from "../../types/customerLedgerTypes";
import { formatCustomerRupees } from "../../utils/customerFormatters";

export interface AddOpeningBalanceSheetProps {
  open: boolean;
  accountId: string;
  customerName: string;
  customerReference: string;
  dataset: LedgerDataset;
  onClose: () => void;
  onSubmitOpeningBalance: (input: AddOpeningBalanceInput) => void;
}

function createSubmissionId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function parseRupeesToPaise(raw: string): number {
  const cleaned = raw.trim().replace(/,/g, "");
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(cleaned)) return NaN;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return NaN;
  return Math.round(num * 100);
}

/**
 * Owner-only Add Opening Balance sheet/modal.
 *
 * - Explains clearly that opening balances capture pre-existing debt (never sales revenue or stock).
 * - Validates positive amount and non-future effective date.
 * - Shows overlap warning when existing posted transactions fall on or before asOfDate.
 * - Requires explicit confirmation step and guards repeated submissions via submissionId.
 */
export function AddOpeningBalanceSheet({
  open,
  accountId,
  customerName,
  customerReference,
  dataset,
  onClose,
  onSubmitOpeningBalance,
}: AddOpeningBalanceSheetProps) {
  const todayKey = getTodayLocalDateKey();
  const [amountInput, setAmountInput] = useState("");
  const [asOfDate, setAsOfDate] = useState(todayKey);
  const [customReference, setCustomReference] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [overlapWarning, setOverlapWarning] = useState<string | null>(null);
  const [overlapAck, setOverlapAck] = useState(false);
  const [step, setStep] = useState<"form" | "confirm">("form");
  const [submitting, setSubmitting] = useState(false);

  const submissionIdRef = useRef<string>(createSubmissionId());
  const lockedRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setAmountInput("");
    setAsOfDate(todayKey);
    setCustomReference("");
    setNotes("");
    setError(null);
    setOverlapWarning(null);
    setOverlapAck(false);
    setStep("form");
    setSubmitting(false);
    submissionIdRef.current = createSubmissionId();
    lockedRef.current = false;
  }, [open, accountId, todayKey]);

  function handleReview() {
    setError(null);
    const amountPaise = parseRupeesToPaise(amountInput);
    if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
      setError("Enter a positive amount (up to 2 decimal places).");
      return;
    }

    const check = validateOpeningBalanceInput(
      { accountId, amountPaise, asOfDate },
      dataset,
      todayKey,
    );
    if (!check.valid) {
      setError(check.error ?? "Invalid opening balance details.");
      return;
    }

    setOverlapWarning(check.overlapWarning ?? null);
    setOverlapAck(false);
    setStep("confirm");
  }

  function handleConfirmPost() {
    if (lockedRef.current) return;
    if (overlapWarning && !overlapAck) {
      setError("Confirm that this amount does not double-count earlier bills.");
      return;
    }

    const amountPaise = parseRupeesToPaise(amountInput);
    if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
      setError("Enter a positive amount.");
      setStep("form");
      return;
    }

    lockedRef.current = true;
    setSubmitting(true);
    try {
      onSubmitOpeningBalance({
        accountId,
        amountPaise,
        asOfDate,
        customReference: customReference.trim(),
        notes: notes.trim(),
        submissionId: submissionIdRef.current,
        acknowledgeOverlap: overlapAck,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save opening balance.",
      );
      lockedRef.current = false;
      setSubmitting(false);
    }
  }

  const parsedPaise = parseRupeesToPaise(amountInput);

  return (
    <BottomSheet open={open} title="Add Opening Balance" onClose={onClose}>
      <div
        data-testid="add-opening-balance-sheet"
        className="flex max-h-[75dvh] flex-col gap-3.5 overflow-y-auto pr-0.5"
      >
        {/* Preselected Customer */}
        <div className="rounded-lg border border-edge-subtle bg-surface-subtle px-3.5 py-2.5">
          <span className="text-[11px] font-medium text-fg-muted">
            Customer
          </span>
          <p className="text-[14px] font-semibold text-fg-primary">
            {customerName}
          </p>
          <span className="ds-numeric text-[11px] text-fg-muted">
            {customerReference}
          </span>
        </div>

        <p className="text-[13px] leading-5 text-fg-secondary">
          Enter the amount this customer already owed before you started
          recording transactions here.
        </p>

        {error && (
          <div
            role="alert"
            data-testid="opening-balance-error"
            className="rounded-lg border border-error-border bg-error-soft px-3 py-2 text-[13px] font-medium text-error-text"
          >
            {error}
          </div>
        )}

        {step === "form" ? (
          <>
            <TextInput
              id="ob-amount"
              data-testid="ob-amount-input"
              label="Opening Due Amount"
              required
              type="text"
              inputMode="decimal"
              prefix="₹"
              placeholder="e.g. 5000"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
            />

            <TextInput
              id="ob-date"
              data-testid="ob-date-input"
              label="Balance As Of Date"
              required
              type="date"
              max={todayKey}
              value={asOfDate}
              onChange={(e) => setAsOfDate(e.target.value)}
            />

            <TextInput
              id="ob-reference"
              data-testid="ob-reference-input"
              label="Reference"
              placeholder="Optional (e.g. Old register page 12)"
              value={customReference}
              onChange={(e) => setCustomReference(e.target.value)}
            />

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="ob-notes"
                className="text-[13px] font-medium text-fg-primary"
              >
                Notes
              </label>
              <textarea
                id="ob-notes"
                rows={2}
                placeholder="Optional note"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="ds-focus-ring w-full rounded-md border border-edge-default bg-surface px-3 py-2 text-[14px] text-fg-primary placeholder:text-fg-muted focus:border-edge-focus"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-edge-subtle pt-3">
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button
                variant="primary"
                data-testid="ob-review-button"
                onClick={handleReview}
              >
                Review &amp; Confirm
              </Button>
            </div>
          </>
        ) : (
          <div
            data-testid="opening-balance-confirm-step"
            className="flex flex-col gap-3"
          >
            <div className="flex items-start gap-2.5 rounded-lg border border-brand-primary-border bg-brand-primary-soft/60 p-3">
              <CheckCircle2
                size={18}
                className="mt-0.5 shrink-0 text-fg-brand"
                aria-hidden="true"
              />
              <div className="min-w-0 text-[13px] leading-5">
                <p className="font-semibold text-fg-primary">
                  Confirm Opening Balance Entry
                </p>
                <p className="ds-numeric mt-0.5 text-[16px] font-bold text-fg-brand">
                  {Number.isSafeInteger(parsedPaise)
                    ? formatCustomerRupees(parsedPaise)
                    : amountInput}
                </p>
                <p className="text-[12px] text-fg-secondary">
                  As of: {asOfDate}
                  {customReference.trim()
                    ? ` · Ref: ${customReference.trim()}`
                    : ""}
                </p>
              </div>
            </div>

            {overlapWarning && (
              <div
                data-testid="ob-overlap-warning"
                className="flex flex-col gap-2 rounded-lg border border-warning-border bg-warning-soft p-3 text-[13px] text-warning-text"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    size={16}
                    className="mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <p>{overlapWarning}</p>
                </div>
                <label className="flex min-h-touch cursor-pointer items-center gap-2 text-[12px] font-semibold text-fg-primary">
                  <input
                    type="checkbox"
                    checked={overlapAck}
                    onChange={(e) => setOverlapAck(e.target.checked)}
                    className="h-4 w-4 accent-[#087b67]"
                  />
                  <span>
                    I checked and this does not double-count earlier debt.
                  </span>
                </label>
              </div>
            )}

            <p className="text-[12px] leading-4 text-fg-muted">
              Once saved, opening balances appear in the customer ledger and
              cannot be silently edited. They do not affect sales revenue or
              product stock.
            </p>

            <div className="grid grid-cols-2 gap-2 border-t border-edge-subtle pt-3">
              <Button
                variant="outline"
                disabled={submitting}
                onClick={() => setStep("form")}
              >
                Back
              </Button>
              <Button
                variant="primary"
                disabled={submitting}
                data-testid="ob-confirm-save"
                onClick={handleConfirmPost}
              >
                {submitting ? "Saving…" : "Post Opening Balance"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
