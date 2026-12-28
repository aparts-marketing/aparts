import { MapPin, MoreVertical, Phone } from "lucide-react";
import type {
  CustomerUserRole,
  CustomerViewItem,
} from "../types/customerTypes";
import {
  formatCustomerDate,
  getCustomerInitials,
} from "../utils/customerFormatters";
import { formatIndianPhoneDisplay } from "../utils/phoneValidation";
import { CustomerBalanceBadge } from "./CustomerBalanceBadge";
import { CustomerHighlightText } from "./CustomerHighlightText";
import { CustomerTypeBadge } from "./CustomerTypeBadge";

export interface CustomerCardProps {
  item: CustomerViewItem;
  role: CustomerUserRole;
  searchQuery?: string;
  hideAmounts?: boolean;
  onQuickView: (item: CustomerViewItem) => void;
  onOpenActions: (item: CustomerViewItem) => void;
}

/**
 * Compact mobile-first Customer Card matching APARTS inventory visual density.
 * Never renders financial amounts or tooltips for employee ("admin") users.
 */
export function CustomerCard({
  item,
  role,
  searchQuery = "",
  hideAmounts = false,
  onQuickView,
  onOpenActions,
}: CustomerCardProps) {
  const { customer, displayName, financial } = item;
  const initials = getCustomerInitials(displayName);
  const locationText = [customer.location, customer.district]
    .filter(Boolean)
    .join(", ");
  const phoneDisplay = customer.primaryPhone
    ? formatIndianPhoneDisplay(customer.primaryPhone)
    : "";
  const isOwner = role === "owner";

  return (
    <article
      data-testid={`customer-card-${customer.reference}`}
      className="isolate relative flex flex-col gap-2 rounded-xl border border-edge-subtle bg-surface p-3 transition-colors duration-100 hover:border-edge-default"
    >
      {/* Top Row: Initials Avatar + Identity + 3-dot Menu */}
      <div className="flex items-start gap-3">
        <div
          aria-hidden="true"
          className={[
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-[13px] font-bold tracking-[0.02em]",
            customer.status === "archived"
              ? "border-neutral-border bg-neutral-soft text-neutral-text"
              : customer.customerType === "wholesale"
                ? "border-brand-primary-border bg-brand-primary-soft text-fg-brand"
                : "border-secondary-border bg-secondary-soft text-secondary",
          ].join(" ")}
        >
          {initials}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-start justify-between gap-1">
            <button
              type="button"
              data-testid={`customer-card-open-${customer.reference}`}
              onClick={() => onQuickView(item)}
              className="flex min-w-0 flex-1 flex-col items-start gap-1 text-left outline-none before:absolute before:inset-0 before:rounded-xl before:content-[''] focus-visible:before:shadow-[var(--ds-focus-ring)]"
            >
              <span className="line-clamp-2 break-words text-[15px] font-semibold leading-5 text-fg-primary">
                <CustomerHighlightText text={displayName} query={searchQuery} />
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <CustomerTypeBadge type={customer.customerType} />
                {customer.status === "archived" && (
                  <span className="rounded-full border border-neutral-border bg-neutral-soft px-2 py-0.5 text-[11px] font-semibold leading-none text-neutral-text">
                    Archived
                  </span>
                )}
                <span className="ds-numeric text-[11px] font-medium text-fg-muted">
                  <CustomerHighlightText
                    text={customer.reference}
                    query={searchQuery}
                  />
                </span>
              </div>
            </button>

            <button
              type="button"
              aria-label={`Actions for ${displayName}`}
              data-testid={`customer-actions-trigger-${customer.reference}`}
              onClick={(e) => {
                e.stopPropagation();
                onOpenActions(item);
              }}
              className="ds-focus-ring relative z-10 -mr-2 -mt-2 inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted transition-colors duration-100 hover:bg-bg-subtle hover:text-fg-primary active:bg-bg-muted"
            >
              <MoreVertical size={18} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          {/* Contact person / Phone / Location */}
          <div className="mt-0.5 flex flex-col gap-0.5 text-[13px] leading-[18px] text-fg-secondary">
            {customer.contactPerson && (
              <span className="truncate">
                <CustomerHighlightText
                  text={customer.contactPerson}
                  query={searchQuery}
                />
              </span>
            )}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-fg-muted">
              {phoneDisplay && (
                <span className="ds-numeric inline-flex items-center gap-1">
                  <Phone size={12} strokeWidth={2} aria-hidden="true" />
                  <CustomerHighlightText
                    text={phoneDisplay}
                    query={searchQuery}
                  />
                </span>
              )}
              {locationText && (
                <span className="inline-flex min-w-0 items-center gap-1">
                  <MapPin
                    size={12}
                    strokeWidth={2}
                    className="shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    <CustomerHighlightText
                      text={locationText}
                      query={searchQuery}
                    />
                  </span>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row (Owner-only Financial Summary) */}
      {isOwner && financial && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-edge-subtle pt-2">
          <CustomerBalanceBadge
            financial={financial}
            hideAmounts={hideAmounts}
          />
          <span className="ds-numeric text-[12px] text-fg-muted">
            {financial.lastPurchaseAt
              ? `Last Purchase: ${formatCustomerDate(financial.lastPurchaseAt)}`
              : "No purchases yet"}
          </span>
        </div>
      )}
    </article>
  );
}
