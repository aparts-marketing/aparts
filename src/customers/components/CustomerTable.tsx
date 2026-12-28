import { MoreVertical } from "lucide-react";
import type {
  CustomerUserRole,
  CustomerViewItem,
} from "../types/customerTypes";
import { formatCustomerDate } from "../utils/customerFormatters";
import { formatIndianPhoneDisplay } from "../utils/phoneValidation";
import { CustomerBalanceBadge } from "./CustomerBalanceBadge";
import { CustomerHighlightText } from "./CustomerHighlightText";
import { CustomerTypeBadge } from "./CustomerTypeBadge";

export interface CustomerTableProps {
  items: readonly CustomerViewItem[];
  role: CustomerUserRole;
  searchQuery?: string;
  hideAmounts?: boolean;
  onQuickView: (item: CustomerViewItem) => void;
  onOpenActions: (item: CustomerViewItem) => void;
}

/**
 * Responsive desktop Customer table.
 * Financial columns ("Last Purchase", "Outstanding") are omitted completely
 * for employee ("admin") users so zero restricted data enters the DOM.
 */
export function CustomerTable({
  items,
  role,
  searchQuery = "",
  hideAmounts = false,
  onQuickView,
  onOpenActions,
}: CustomerTableProps) {
  const isOwner = role === "owner";

  return (
    <div
      data-testid="customers-desktop-table"
      className="overflow-x-auto rounded-xl border border-edge-subtle bg-surface shadow-xs"
    >
      <table className="w-full border-collapse text-left text-[13px]">
        <thead>
          <tr className="border-b border-edge-subtle bg-surface-subtle text-[12px] font-semibold text-fg-secondary">
            <th className="px-4 py-3">Customer / Shop Name</th>
            <th className="px-3 py-3 whitespace-nowrap">Customer Type</th>
            <th className="px-3 py-3">Contact Person</th>
            <th className="px-3 py-3 whitespace-nowrap">Phone</th>
            <th className="px-3 py-3">Location</th>
            {isOwner && (
              <>
                <th className="px-3 py-3 whitespace-nowrap">Last Purchase</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">
                  Outstanding
                </th>
              </>
            )}
            <th className="px-3 py-3 text-right whitespace-nowrap">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-edge-subtle">
          {items.map((item) => {
            const { customer, displayName, financial } = item;
            const phoneDisplay = customer.primaryPhone
              ? formatIndianPhoneDisplay(customer.primaryPhone)
              : "—";

            return (
              <tr
                key={customer.accountId}
                data-testid={`customer-row-${customer.reference}`}
                className="min-h-[56px] transition-colors duration-100 hover:bg-surface-subtle/70"
              >
                <td className="max-w-[260px] px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onQuickView(item)}
                    className="ds-focus-ring flex w-full flex-col items-start rounded-sm text-left"
                  >
                    <span className="line-clamp-2 break-words font-semibold text-fg-primary hover:text-fg-brand">
                      <CustomerHighlightText
                        text={displayName}
                        query={searchQuery}
                      />
                    </span>
                    <span className="ds-numeric mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-fg-muted">
                      <CustomerHighlightText
                        text={customer.reference}
                        query={searchQuery}
                      />
                      {customer.status === "archived" && (
                        <span className="rounded bg-neutral-soft px-1.5 py-0.5 text-[10px] font-semibold text-neutral-text">
                          Archived
                        </span>
                      )}
                    </span>
                  </button>
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <CustomerTypeBadge type={customer.customerType} />
                </td>
                <td className="max-w-[150px] truncate px-3 py-3 text-fg-secondary">
                  {customer.contactPerson ? (
                    <CustomerHighlightText
                      text={customer.contactPerson}
                      query={searchQuery}
                    />
                  ) : (
                    "—"
                  )}
                </td>
                <td className="ds-numeric px-3 py-3 whitespace-nowrap text-fg-secondary">
                  {customer.primaryPhone ? (
                    <CustomerHighlightText
                      text={phoneDisplay}
                      query={searchQuery}
                    />
                  ) : (
                    "—"
                  )}
                </td>
                <td className="max-w-[160px] truncate px-3 py-3 text-fg-secondary">
                  {customer.location ? (
                    <CustomerHighlightText
                      text={customer.location}
                      query={searchQuery}
                    />
                  ) : (
                    "—"
                  )}
                </td>
                {isOwner && financial && (
                  <>
                    <td className="ds-numeric px-3 py-3 whitespace-nowrap text-fg-secondary">
                      {formatCustomerDate(financial.lastPurchaseAt)}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <CustomerBalanceBadge
                        financial={financial}
                        hideAmounts={hideAmounts}
                        compact
                      />
                    </td>
                  </>
                )}
                <td className="px-3 py-2 text-right whitespace-nowrap">
                  <button
                    type="button"
                    aria-label={`Actions for ${displayName}`}
                    data-testid={`customer-table-actions-${customer.reference}`}
                    onClick={() => onOpenActions(item)}
                    className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
                  >
                    <MoreVertical
                      size={18}
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
