import {
  Banknote,
  Calendar,
  Copy,
  Mail,
  MapPin,
  Pencil,
  Phone,
  StickyNote,
  User,
} from "lucide-react";
import { Button } from "../../design-system";
import { BottomSheet } from "../../layout";
import type {
  CustomerUserRole,
  CustomerViewItem,
} from "../types/customerTypes";
import {
  formatCustomerDate,
  formatCustomerRupees,
  getCustomerInitials,
  MASKED_CUSTOMER_AMOUNT,
} from "../utils/customerFormatters";
import { formatIndianPhoneDisplay } from "../utils/phoneValidation";
import { CustomerBalanceBadge } from "./CustomerBalanceBadge";
import { CustomerTypeBadge } from "./CustomerTypeBadge";

export interface CustomerQuickViewProps {
  item: CustomerViewItem | null;
  role: CustomerUserRole;
  open: boolean;
  hideAmounts?: boolean;
  onClose: () => void;
  onEdit?: (item: CustomerViewItem) => void;
  onCopyPhone?: (phone: string) => void;
  onReceivePayment?: (item: CustomerViewItem) => void;
}

/**
 * Reusable Customer Quick View (mobile bottom sheet / desktop dialog).
 * Displays identity, contact details, type, location, registration date, and
 * owner-only outstanding balance summary.
 */
export function CustomerQuickView({
  item,
  role,
  open,
  hideAmounts = false,
  onClose,
  onEdit,
  onCopyPhone,
  onReceivePayment,
}: CustomerQuickViewProps) {
  if (!item) return null;

  const { customer, displayName, financial } = item;
  const isOwner = role === "owner";
  const initials = getCustomerInitials(displayName);
  const fullLocation = [
    customer.address,
    customer.location,
    customer.district,
    customer.state,
    customer.pinCode,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <BottomSheet open={open} title="Customer Details" onClose={onClose}>
      <div
        data-testid="customer-quick-view"
        className="flex max-h-[70dvh] flex-col gap-4 overflow-y-auto pr-0.5"
      >
        {/* Identity Header */}
        <div className="flex items-start gap-3 rounded-lg border border-edge-subtle bg-surface-subtle p-3">
          <span
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-brand-primary-border bg-brand-primary-soft text-[14px] font-bold text-fg-brand"
          >
            {initials}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h3 className="break-words text-[16px] font-bold leading-5 text-fg-primary">
              {displayName}
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              <CustomerTypeBadge type={customer.customerType} />
              {customer.status === "archived" && (
                <span className="rounded-full border border-neutral-border bg-neutral-soft px-2 py-0.5 text-[11px] font-semibold leading-none text-neutral-text">
                  Archived
                </span>
              )}
              <span className="ds-numeric text-[12px] font-medium text-fg-muted">
                {customer.reference}
              </span>
            </div>
          </div>
        </div>

        {/* Owner-only Financial Summary */}
        {isOwner && financial && (
          <div
            data-testid="quick-view-financial-summary"
            className="flex flex-col gap-2 rounded-lg border border-edge-subtle bg-surface p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-fg-secondary">
                Account Balance
              </span>
              <CustomerBalanceBadge
                financial={financial}
                hideAmounts={hideAmounts}
              />
            </div>

            <dl className="grid grid-cols-2 gap-2 border-t border-edge-subtle pt-2 text-[12px]">
              <div>
                <dt className="text-fg-muted">Total Billed</dt>
                <dd className="ds-numeric font-semibold text-fg-primary">
                  {hideAmounts
                    ? MASKED_CUSTOMER_AMOUNT
                    : formatCustomerRupees(financial.totalBilledPaise)}
                </dd>
              </div>
              <div>
                <dt className="text-fg-muted">Total Received</dt>
                <dd className="ds-numeric font-semibold text-fg-primary">
                  {hideAmounts
                    ? MASKED_CUSTOMER_AMOUNT
                    : formatCustomerRupees(financial.totalReceivedPaise)}
                </dd>
              </div>
            </dl>

            {financial.outstandingPaise > 0 && onReceivePayment && (
              <Button
                variant="primary"
                fullWidth
                data-testid="quick-view-receive-payment"
                leadingIcon={<Banknote aria-hidden="true" />}
                onClick={() => {
                  onClose();
                  onReceivePayment(item);
                }}
              >
                Receive Payment
              </Button>
            )}
          </div>
        )}

        {/* Contact Information */}
        <dl className="flex flex-col divide-y divide-edge-subtle rounded-lg border border-edge-subtle bg-surface text-[13px]">
          {customer.contactPerson && (
            <div className="flex items-start gap-2.5 px-3.5 py-2.5">
              <User
                size={15}
                className="mt-0.5 shrink-0 text-fg-muted"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <dt className="text-[11px] text-fg-muted">Contact Person</dt>
                <dd className="font-medium text-fg-primary">
                  {customer.contactPerson}
                </dd>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
            <div className="flex min-w-0 items-start gap-2.5">
              <Phone
                size={15}
                className="mt-0.5 shrink-0 text-fg-muted"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <dt className="text-[11px] text-fg-muted">Primary Phone</dt>
                <dd className="ds-numeric font-medium text-fg-primary">
                  {customer.primaryPhone
                    ? formatIndianPhoneDisplay(customer.primaryPhone)
                    : "Not provided"}
                </dd>
              </div>
            </div>
            {customer.primaryPhone && onCopyPhone && (
              <button
                type="button"
                aria-label="Copy primary phone"
                onClick={() => onCopyPhone(customer.primaryPhone)}
                className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-brand hover:bg-brand-primary-soft/60"
              >
                <Copy size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>

          {customer.alternativePhone && (
            <div className="flex items-start gap-2.5 px-3.5 py-2.5">
              <Phone
                size={15}
                className="mt-0.5 shrink-0 text-fg-muted"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <dt className="text-[11px] text-fg-muted">Alternative Phone</dt>
                <dd className="ds-numeric font-medium text-fg-primary">
                  {formatIndianPhoneDisplay(customer.alternativePhone)}
                </dd>
              </div>
            </div>
          )}

          <div className="flex items-start gap-2.5 px-3.5 py-2.5">
            <MapPin
              size={15}
              className="mt-0.5 shrink-0 text-fg-muted"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <dt className="text-[11px] text-fg-muted">Location & Address</dt>
              <dd className="break-words font-medium text-fg-primary">
                {fullLocation || "Not provided"}
              </dd>
            </div>
          </div>

          {customer.email && (
            <div className="flex items-start gap-2.5 px-3.5 py-2.5">
              <Mail
                size={15}
                className="mt-0.5 shrink-0 text-fg-muted"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <dt className="text-[11px] text-fg-muted">Email</dt>
                <dd className="break-all font-medium text-fg-primary">
                  {customer.email}
                </dd>
              </div>
            </div>
          )}

          <div className="flex items-start gap-2.5 px-3.5 py-2.5">
            <Calendar
              size={15}
              className="mt-0.5 shrink-0 text-fg-muted"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <dt className="text-[11px] text-fg-muted">Registered</dt>
              <dd className="ds-numeric font-medium text-fg-primary">
                {formatCustomerDate(customer.createdAt)}
              </dd>
            </div>
          </div>

          {customer.notes && (
            <div className="flex items-start gap-2.5 px-3.5 py-2.5">
              <StickyNote
                size={15}
                className="mt-0.5 shrink-0 text-fg-muted"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <dt className="text-[11px] text-fg-muted">Notes</dt>
                <dd className="break-words text-fg-secondary">
                  {customer.notes}
                </dd>
              </div>
            </div>
          )}
        </dl>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <Button variant="outline" fullWidth onClick={onClose}>
            Close
          </Button>
          {onEdit && (
            <Button
              variant="primary"
              fullWidth
              data-testid="quick-view-edit-button"
              leadingIcon={<Pencil aria-hidden="true" />}
              onClick={() => {
                onClose();
                onEdit(item);
              }}
            >
              Edit Customer
            </Button>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
