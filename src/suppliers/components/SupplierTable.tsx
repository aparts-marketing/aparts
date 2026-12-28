import { StatusBadge } from "../../design-system";
import type { SupplierViewItem, SupplierViewerRole } from "../types/supplier";
import { formatSupplierDate } from "../utils/supplierFormatting";
import { SupplierActionMenu } from "./SupplierActionMenu";
import { SupplierAvatar } from "./SupplierAvatar";
import { SupplierBalanceBadge } from "./SupplierBalanceBadge";

export interface SupplierTableProps {
  items: readonly SupplierViewItem[];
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
 * Responsive desktop supplier table (columns aligned, currency right-aligned,
 * zero horizontal page overflow). Omits financial columns for Employee role.
 */
export function SupplierTable({
  items,
  role,
  amountsHidden,
  onSelect,
  onQuickView,
  onEdit,
  onCopyPhone,
  onArchive,
  onRestore,
}: SupplierTableProps) {
  const showFinancials = role === "owner";

  return (
    <div
      data-testid="supplier-desktop-table"
      className="overflow-hidden rounded-xl border border-edge-subtle bg-surface"
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left">
          <thead>
            <tr className="border-b border-edge-subtle bg-surface-subtle text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              <th className="py-3 pl-4 pr-3">Supplier</th>
              <th className="px-3 py-3">Contact Person</th>
              <th className="px-3 py-3">Phone</th>
              <th className="px-3 py-3">Location</th>
              {showFinancials && (
                <>
                  <th className="px-3 py-3">Last Purchase</th>
                  <th className="px-3 py-3 text-right">Balance</th>
                </>
              )}
              <th className="py-3 pl-3 pr-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-edge-subtle text-[13px]">
            {items.map((item) => {
              const { supplier, financials } = item;
              return (
                <tr
                  key={supplier.id}
                  data-testid={`supplier-row-${supplier.id}`}
                  className="transition-colors hover:bg-surface-subtle/70"
                >
                  <td className="max-w-[280px] py-3 pl-4 pr-3">
                    <button
                      type="button"
                      onClick={() =>
                        onSelect ? onSelect(item) : onQuickView(item)
                      }
                      className="ds-focus-ring flex w-full items-center gap-2.5 rounded-md text-left"
                    >
                      <SupplierAvatar
                        id={supplier.id}
                        businessName={supplier.businessName}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-fg-primary">
                          {supplier.businessName}
                        </p>
                        {supplier.archived && (
                          <StatusBadge variant="neutral" className="mt-0.5">
                            Archived
                          </StatusBadge>
                        )}
                      </div>
                    </button>
                  </td>

                  <td className="px-3 py-3 text-fg-secondary">
                    {supplier.contactPerson || "—"}
                  </td>

                  <td className="ds-numeric whitespace-nowrap px-3 py-3 text-fg-primary">
                    {supplier.primaryPhone}
                  </td>

                  <td className="px-3 py-3 text-fg-secondary">
                    {supplier.location}
                  </td>

                  {showFinancials && (
                    <>
                      <td className="whitespace-nowrap px-3 py-3 text-fg-secondary">
                        {formatSupplierDate(financials?.lastPurchaseDate)}
                      </td>
                      <td className="px-3 py-3 text-right">
                        {financials ? (
                          <SupplierBalanceBadge
                            financials={financials}
                            amountsHidden={amountsHidden}
                            compact
                          />
                        ) : (
                          "—"
                        )}
                      </td>
                    </>
                  )}

                  <td className="py-2 pl-3 pr-2 text-right">
                    <div className="inline-flex justify-end">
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
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
