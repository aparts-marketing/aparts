import {
  Archive,
  ArchiveRestore,
  Banknote,
  Copy,
  Eye,
  Pencil,
} from "lucide-react";
import { BottomSheet } from "../../layout";
import type { CustomerViewItem } from "../types/customerTypes";

export interface CustomerActionMenuProps {
  item: CustomerViewItem | null;
  open: boolean;
  canReceivePayment?: boolean;
  onClose: () => void;
  onQuickView: (item: CustomerViewItem) => void;
  onEdit: (item: CustomerViewItem) => void;
  onCopyPhone: (phone: string) => void;
  onReceivePayment?: (item: CustomerViewItem) => void;
  onRequestArchive: (item: CustomerViewItem) => void;
  onRestore: (item: CustomerViewItem) => void;
}

/**
 * Customer Quick Actions bottom sheet (mobile) / centered dialog (desktop).
 * Every rendered action performs a real operation — no dead placeholders or
 * external calls/messages using fictional customer data.
 */
export function CustomerActionMenu({
  item,
  open,
  canReceivePayment = false,
  onClose,
  onQuickView,
  onEdit,
  onCopyPhone,
  onReceivePayment,
  onRequestArchive,
  onRestore,
}: CustomerActionMenuProps) {
  if (!item) return null;

  const { customer, displayName } = item;
  const isArchived = customer.status === "archived";
  const hasPhone = Boolean(customer.primaryPhone.trim());

  return (
    <BottomSheet open={open} title={displayName} onClose={onClose}>
      <div data-testid="customer-action-sheet" className="flex flex-col gap-2">
        <p className="ds-numeric text-[12px] font-medium text-fg-muted">
          {customer.reference}
          {customer.location ? ` · ${customer.location}` : ""}
        </p>

        <div className="flex flex-col divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle bg-surface">
          {canReceivePayment && onReceivePayment && (
            <button
              type="button"
              data-testid="action-receive-payment"
              onClick={() => {
                onClose();
                onReceivePayment(item);
              }}
              className="ds-focus-ring flex min-h-touch w-full items-center gap-3 px-4 py-2.5 text-left text-[15px] font-semibold text-fg-brand hover:bg-brand-primary-soft/50"
            >
              <Banknote size={18} strokeWidth={1.9} aria-hidden="true" />
              <span>Receive Payment</span>
            </button>
          )}

          <button
            type="button"
            data-testid="action-quick-view"
            onClick={() => {
              onClose();
              onQuickView(item);
            }}
            className="ds-focus-ring flex min-h-touch w-full items-center gap-3 px-4 py-2.5 text-left text-[15px] font-medium text-fg-primary hover:bg-surface-subtle"
          >
            <Eye size={18} strokeWidth={1.9} aria-hidden="true" />
            <span>Quick View</span>
          </button>

          <button
            type="button"
            data-testid="action-edit-customer"
            onClick={() => {
              onClose();
              onEdit(item);
            }}
            className="ds-focus-ring flex min-h-touch w-full items-center gap-3 px-4 py-2.5 text-left text-[15px] font-medium text-fg-primary hover:bg-surface-subtle"
          >
            <Pencil size={18} strokeWidth={1.9} aria-hidden="true" />
            <span>Edit Customer</span>
          </button>

          {hasPhone && (
            <button
              type="button"
              data-testid="action-copy-phone"
              onClick={() => {
                onCopyPhone(customer.primaryPhone);
                onClose();
              }}
              className="ds-focus-ring flex min-h-touch w-full items-center gap-3 px-4 py-2.5 text-left text-[15px] font-medium text-fg-primary hover:bg-surface-subtle"
            >
              <Copy size={18} strokeWidth={1.9} aria-hidden="true" />
              <span>Copy Phone Number</span>
            </button>
          )}

          {isArchived ? (
            <button
              type="button"
              data-testid="action-restore-customer"
              onClick={() => {
                onRestore(item);
                onClose();
              }}
              className="ds-focus-ring flex min-h-touch w-full items-center gap-3 px-4 py-2.5 text-left text-[15px] font-medium text-fg-brand hover:bg-brand-primary-soft/50"
            >
              <ArchiveRestore size={18} strokeWidth={1.9} aria-hidden="true" />
              <span>Restore Customer</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="action-archive-customer"
              onClick={() => {
                onClose();
                onRequestArchive(item);
              }}
              className="ds-focus-ring flex min-h-touch w-full items-center gap-3 px-4 py-2.5 text-left text-[15px] font-medium text-error-text hover:bg-error-soft/60"
            >
              <Archive size={18} strokeWidth={1.9} aria-hidden="true" />
              <span>Archive Customer</span>
            </button>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
