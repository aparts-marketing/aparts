import { ChevronRight } from "lucide-react";
import { BrandLogo } from "../../../brand";
import { BottomSheet } from "../../../layout";
import type { CustomerReceiptRecord } from "../../types/customerLedgerTypes";
import {
  formatCustomerDate,
  formatCustomerRupees,
  MASKED_CUSTOMER_AMOUNT,
} from "../../utils/customerFormatters";

export interface ReceiptDetailsSheetProps {
  receipt: CustomerReceiptRecord | null;
  fallbackCustomer?: {
    displayName: string;
    reference: string;
    phone: string;
    location: string;
  };
  open: boolean;
  hideAmounts?: boolean;
  onClose: () => void;
  onOpenLinkedBill?: (billId: string) => void;
}

/**
 * Professional read-only Receipt Details sheet/modal.
 * Preserves the original frozen receipt snapshot so later transactions never
 * alter historical receipt balances. Excludes PDF/print/WhatsApp/SMS/email.
 */
export function ReceiptDetailsSheet({
  receipt,
  fallbackCustomer,
  open,
  hideAmounts = false,
  onClose,
  onOpenLinkedBill,
}: ReceiptDetailsSheetProps) {
  if (!receipt) return null;

  const money = (paise: number) =>
    hideAmounts ? MASKED_CUSTOMER_AMOUNT : formatCustomerRupees(paise);

  const totalAllocated = receipt.allocations.reduce(
    (s, a) => s + a.amountPaise,
    0,
  );
  const cust = receipt.customerSnapshot ?? fallbackCustomer;
  const dateObj = new Date(receipt.receivedAt);
  const timeStr = Number.isNaN(dateObj.getTime())
    ? ""
    : dateObj.toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
      });

  return (
    <BottomSheet
      open={open}
      title={`Receipt ${receipt.reference}`}
      onClose={onClose}
    >
      <div
        data-testid="receipt-details-sheet"
        className="flex max-h-[75dvh] flex-col gap-3.5 overflow-y-auto pr-0.5 text-[13px]"
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-2 border-b border-edge-subtle pb-2.5">
          <BrandLogo variant="light" width={108} decorative />
          <div className="text-right">
            <p className="ds-numeric text-[14px] font-bold text-fg-primary">
              {receipt.reference}
            </p>
            <p className="ds-numeric text-[11px] text-fg-muted">
              {formatCustomerDate(receipt.receivedAt)}
              {timeStr ? ` · ${timeStr}` : ""}
            </p>
          </div>
        </div>

        {/* Amount Received Highlight */}
        <div className="flex items-center justify-between gap-2 rounded-lg border border-success-border bg-success-soft/75 p-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-success-text">
              Amount Received
            </p>
            <p
              data-testid="receipt-detail-amount"
              className="ds-numeric text-[22px] font-bold leading-7 text-success-text"
            >
              {money(receipt.amountPaise)}
            </p>
          </div>
          <span className="rounded-full border border-success-border bg-surface px-2.5 py-1 text-[12px] font-semibold text-success-text">
            {receipt.method}
          </span>
        </div>

        {/* Customer Snapshot */}
        {cust && (
          <div className="rounded-lg border border-edge-subtle bg-surface p-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Received From
            </span>
            <p className="mt-0.5 font-semibold text-fg-primary">
              {cust.displayName}
            </p>
            <p className="ds-numeric text-[12px] text-fg-secondary">
              {[cust.reference, cust.location, cust.phone]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        )}

        {/* Metadata */}
        <dl className="flex flex-col gap-1.5 rounded-lg border border-edge-subtle bg-surface p-3 text-[12px]">
          {receipt.transactionReference && (
            <div className="flex justify-between gap-2">
              <dt className="text-fg-muted">Transaction Ref</dt>
              <dd className="ds-numeric font-semibold text-fg-primary">
                {receipt.transactionReference}
              </dd>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <dt className="text-fg-muted">Recorded By</dt>
            <dd className="font-medium text-fg-primary">
              {receipt.actor ?? "Shop Owner"}
            </dd>
          </div>
          {receipt.previousBalancePaise !== undefined && (
            <div className="flex justify-between gap-2 border-t border-edge-subtle pt-1.5">
              <dt className="text-fg-muted">Balance Before Payment</dt>
              <dd className="ds-numeric font-semibold text-fg-primary">
                {money(receipt.previousBalancePaise)}
              </dd>
            </div>
          )}
          {receipt.newBalancePaise !== undefined && (
            <div className="flex justify-between gap-2">
              <dt className="text-fg-muted">Balance After Payment</dt>
              <dd className="ds-numeric font-bold text-fg-primary">
                {money(receipt.newBalancePaise)}
              </dd>
            </div>
          )}
        </dl>

        {/* Allocation Breakdown */}
        <div className="overflow-hidden rounded-lg border border-edge-subtle bg-surface">
          <div className="border-b border-edge-subtle bg-surface-subtle px-3 py-2 text-[12px] font-semibold text-fg-secondary">
            Allocation Breakdown
          </div>
          <ul className="divide-y divide-edge-subtle">
            {receipt.allocations.map((alloc, idx) => {
              const isBill = alloc.targetType === "bill" && onOpenLinkedBill;
              return (
                <li key={`${alloc.targetId}-${idx}`}>
                  {isBill ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenLinkedBill(alloc.targetId);
                      }}
                      className="ds-focus-ring flex min-h-touch w-full items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-surface-subtle"
                    >
                      <span className="font-medium text-fg-brand">
                        Bill {alloc.targetReference}
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="ds-numeric font-semibold text-fg-primary">
                          {money(alloc.amountPaise)}
                        </span>
                        <ChevronRight
                          size={14}
                          className="text-fg-muted"
                          aria-hidden="true"
                        />
                      </span>
                    </button>
                  ) : (
                    <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                      <span className="font-medium text-fg-primary">
                        {alloc.targetType === "opening_balance"
                          ? `Opening Balance (${alloc.targetReference})`
                          : `Bill ${alloc.targetReference}`}
                      </span>
                      <span className="ds-numeric font-semibold text-fg-primary">
                        {money(alloc.amountPaise)}
                      </span>
                    </div>
                  )}
                </li>
              );
            })}
            <li className="flex items-center justify-between bg-surface-subtle px-3 py-2.5 font-bold">
              <span className="text-fg-primary">Total Allocated</span>
              <span className="ds-numeric text-success-text">
                {money(totalAllocated)}
              </span>
            </li>
          </ul>
        </div>

        {receipt.notes && (
          <p className="rounded-md bg-surface-subtle px-3 py-2 text-[12px] text-fg-secondary">
            Note: {receipt.notes}
          </p>
        )}

        <p className="text-center text-[11px] text-fg-muted">
          Posted receipts are permanent records and cannot be edited or deleted.
        </p>
      </div>
    </BottomSheet>
  );
}
