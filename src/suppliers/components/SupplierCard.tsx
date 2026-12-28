import { MapPin, Phone } from "lucide-react";
import { StatusBadge } from "../../design-system";
import type { SupplierViewItem, SupplierViewerRole } from "../types/supplier";
import {
  formatSupplierAmount,
  formatSupplierDate,
} from "../utils/supplierFormatting";
import { SupplierActionMenu } from "./SupplierActionMenu";
import { SupplierAvatar } from "./SupplierAvatar";
import { SupplierBalanceBadge } from "./SupplierBalanceBadge";

export interface SupplierCardProps {
  item: SupplierViewItem;
  role: SupplierViewerRole;
  amountsHidden: boolean;
  onSelect?: (item: SupplierViewItem) => void;
  onQuickView: (item: SupplierViewItem) => void;
  onEdit: (item: SupplierViewItem) => void;
  onCopyPhone: (phone: string) => void;
  onArchive: (item: SupplierViewItem) => void;
  onRestore: (item: SupplierViewItem) => void;
}

/**
 * Compact mobile-first supplier card following APARTS visual grammar.
 * Keeps financial info strictly owner-only and masked when privacy mode is on.
 */
export function SupplierCard({
  item,
  role,
  amountsHidden,
  onSelect,
  onQuickView,
  onEdit,
  onCopyPhone,
  onArchive,
  onRestore,
}: SupplierCardProps) {
  const { supplier, financials } = item;
  const showFinancials = role === "owner" && Boolean(financials);

  return (
    <article
      data-testid={`supplier-card-${supplier.id}`}
      className="flex flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-3.5 transition-colors hover:border-edge-default"
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => (onSelect ? onSelect(item) : onQuickView(item))}
          className="ds-focus-ring flex min-w-0 flex-1 items-start gap-3 rounded-lg text-left"
        >
          <SupplierAvatar
            id={supplier.id}
            businessName={supplier.businessName}
          />

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="min-w-0 break-words text-[14px] font-semibold leading-5 text-fg-primary">
                {supplier.businessName}
              </h3>
              {supplier.archived && (
                <StatusBadge variant="neutral">Archived</StatusBadge>
              )}
            </div>

            {supplier.contactPerson && (
              <p className="mt-0.5 truncate text-[12px] leading-4 text-fg-secondary">
                Contact person: {supplier.contactPerson}
              </p>
            )}

            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] leading-4 text-fg-muted">
              <span className="inline-flex min-w-0 items-center gap-1">
                <MapPin
                  size={13}
                  strokeWidth={1.9}
                  aria-hidden="true"
                  className="shrink-0"
                />
                <span className="truncate">{supplier.location}</span>
              </span>
              <span className="ds-numeric inline-flex items-center gap-1">
                <Phone
                  size={13}
                  strokeWidth={1.9}
                  aria-hidden="true"
                  className="shrink-0"
                />
                <span>{supplier.primaryPhone}</span>
              </span>
            </div>
          </div>
        </button>

        <SupplierActionMenu
          item={item}
          role={role}
          onQuickView={onQuickView}
          onEdit={onEdit}
          onCopyPhone={onCopyPhone}
          onArchive={onArchive}
          onRestore={onRestore}
        />
      </div>

      {showFinancials && financials && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-edge-subtle pt-2.5">
          {financials.status === "outstanding" ? (
            <span className="ds-numeric text-[13px] font-bold text-warning-text">
              Outstanding:{" "}
              {formatSupplierAmount(financials.outstandingPaise, amountsHidden)}
            </span>
          ) : (
            <SupplierBalanceBadge
              financials={financials}
              amountsHidden={amountsHidden}
            />
          )}

          <span className="text-[12px] text-fg-muted">
            {financials.lastPurchaseDate
              ? `Last Purchase: ${formatSupplierDate(financials.lastPurchaseDate)}`
              : "No purchases yet"}
          </span>
        </div>
      )}
    </article>
  );
}
