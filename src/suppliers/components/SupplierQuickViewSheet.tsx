import {
  Copy,
  Mail,
  MapPin,
  Pencil,
  Phone,
  StickyNote,
  UserRound,
  X,
} from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Button, StatusBadge } from "../../design-system";
import type { SupplierViewItem, SupplierViewerRole } from "../types/supplier";
import {
  formatSupplierAmount,
  formatSupplierDate,
} from "../utils/supplierFormatting";
import { SupplierAvatar } from "./SupplierAvatar";
import { SupplierBalanceBadge } from "./SupplierBalanceBadge";

export interface SupplierQuickViewSheetProps {
  open: boolean;
  item: SupplierViewItem | null;
  role: SupplierViewerRole;
  amountsHidden: boolean;
  onCopyPhone: (phone: string) => void;
  onEdit: (item: SupplierViewItem) => void;
  onClose: () => void;
}

/**
 * Lightweight Quick View contact sheet.
 * Intentionally omits full supplier purchase ledger & payment actions (reserved
 * for the future supplier details screen). Never initiates external calls/SMS.
 */
export function SupplierQuickViewSheet({
  open,
  item,
  role,
  amountsHidden,
  onCopyPhone,
  onEdit,
  onClose,
}: SupplierQuickViewSheetProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, open]);

  if (!open || !item || typeof document === "undefined") return null;

  const { supplier, financials } = item;
  const isOwner = role === "owner";

  const fullAddressParts = [
    supplier.address,
    supplier.location,
    supplier.district && supplier.district !== supplier.location
      ? supplier.district
      : undefined,
    supplier.state,
    supplier.pinCode,
  ].filter(Boolean);

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/40 sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="supplier-quick-view-title"
        data-testid="supplier-quick-view-sheet"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-md sm:rounded-2xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-edge-subtle px-4 py-3.5">
          <div className="flex min-w-0 items-start gap-3">
            <SupplierAvatar
              id={supplier.id}
              businessName={supplier.businessName}
              size="lg"
            />
            <div className="min-w-0">
              <h2
                id="supplier-quick-view-title"
                className="break-words text-[16px] font-bold leading-5 text-fg-primary"
              >
                {supplier.businessName}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {supplier.archived ? (
                  <StatusBadge variant="neutral">Archived</StatusBadge>
                ) : (
                  <StatusBadge variant="info">Active</StatusBadge>
                )}
                {supplier.linkedPartyRoles?.includes("customer") && (
                  <StatusBadge variant="neutral">Also Customer</StatusBadge>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close supplier quick view"
            onClick={onClose}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
          >
            <X size={20} strokeWidth={1.9} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
          {isOwner && financials && (
            <div className="flex flex-col gap-2 rounded-xl border border-edge-subtle bg-surface-subtle p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                  Account Summary
                </span>
                <SupplierBalanceBadge
                  financials={financials}
                  amountsHidden={amountsHidden}
                  compact
                />
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1 text-[13px]">
                <div>
                  <p className="text-[11px] text-fg-muted">Total Purchased</p>
                  <p className="ds-numeric font-semibold text-fg-primary">
                    {formatSupplierAmount(
                      financials.totalPurchasedPaise,
                      amountsHidden,
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-fg-muted">Total Paid</p>
                  <p className="ds-numeric font-semibold text-fg-primary">
                    {formatSupplierAmount(
                      financials.totalPaidPaise,
                      amountsHidden,
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-fg-muted">Last Purchase</p>
                  <p className="font-medium text-fg-secondary">
                    {formatSupplierDate(financials.lastPurchaseDate)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-fg-muted">
                    {financials.status === "credit"
                      ? "Supplier Credit"
                      : "Outstanding Due"}
                  </p>
                  <p
                    className={[
                      "ds-numeric font-bold",
                      financials.status === "credit"
                        ? "text-info-text"
                        : financials.outstandingPaise > 0
                          ? "text-warning-text"
                          : "text-success-text",
                    ].join(" ")}
                  >
                    {formatSupplierAmount(
                      financials.status === "credit"
                        ? financials.creditPaise
                        : financials.outstandingPaise,
                      amountsHidden,
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3 text-[14px]">
            {supplier.contactPerson && (
              <div className="flex items-start gap-2.5">
                <UserRound
                  size={17}
                  strokeWidth={1.9}
                  className="mt-0.5 shrink-0 text-fg-muted"
                />
                <div>
                  <p className="text-[11px] font-medium text-fg-muted">
                    Contact Person
                  </p>
                  <p className="text-fg-primary">{supplier.contactPerson}</p>
                </div>
              </div>
            )}

            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <Phone
                  size={17}
                  strokeWidth={1.9}
                  className="mt-0.5 shrink-0 text-fg-muted"
                />
                <div>
                  <p className="text-[11px] font-medium text-fg-muted">
                    Primary Phone
                  </p>
                  <p className="ds-numeric font-medium text-fg-primary">
                    {supplier.primaryPhone}
                  </p>
                  {supplier.alternativePhone && (
                    <p className="ds-numeric mt-0.5 text-[12px] text-fg-secondary">
                      Alt: {supplier.alternativePhone}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onCopyPhone(supplier.primaryPhone)}
                className="ds-focus-ring inline-flex min-h-touch items-center gap-1.5 rounded-md border border-edge-default bg-surface px-3 text-[12px] font-semibold text-fg-primary hover:bg-surface-subtle"
              >
                <Copy size={14} strokeWidth={2} />
                <span>Copy</span>
              </button>
            </div>

            <div className="flex items-start gap-2.5">
              <MapPin
                size={17}
                strokeWidth={1.9}
                className="mt-0.5 shrink-0 text-fg-muted"
              />
              <div>
                <p className="text-[11px] font-medium text-fg-muted">
                  Location &amp; Address
                </p>
                <p className="text-fg-primary">{fullAddressParts.join(", ")}</p>
              </div>
            </div>

            {supplier.email && (
              <div className="flex items-start gap-2.5">
                <Mail
                  size={17}
                  strokeWidth={1.9}
                  className="mt-0.5 shrink-0 text-fg-muted"
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-fg-muted">Email</p>
                  <p className="break-all text-fg-primary">{supplier.email}</p>
                </div>
              </div>
            )}

            {supplier.notes && (
              <div className="flex items-start gap-2.5">
                <StickyNote
                  size={17}
                  strokeWidth={1.9}
                  className="mt-0.5 shrink-0 text-fg-muted"
                />
                <div>
                  <p className="text-[11px] font-medium text-fg-muted">Notes</p>
                  <p className="whitespace-pre-line text-[13px] leading-5 text-fg-secondary">
                    {supplier.notes}
                  </p>
                </div>
              </div>
            )}
          </div>

          <p className="text-[11px] text-fg-muted">
            Added on {formatSupplierDate(supplier.createdAt)} · Last updated{" "}
            {formatSupplierDate(supplier.updatedAt)}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 border-t border-edge-subtle px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="min-h-touch flex-1"
          >
            Close
          </Button>
          {isOwner && (
            <Button
              type="button"
              variant="primary"
              leadingIcon={<Pencil />}
              onClick={() => {
                onClose();
                onEdit(item);
              }}
              className="min-h-touch flex-1"
            >
              Edit Supplier
            </Button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
