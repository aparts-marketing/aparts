import {
  Archive,
  Copy,
  Eye,
  MoreVertical,
  Pencil,
  RotateCcw,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { SupplierViewItem, SupplierViewerRole } from "../types/supplier";

export interface SupplierActionMenuProps {
  item: SupplierViewItem;
  role: SupplierViewerRole;
  onQuickView: (item: SupplierViewItem) => void;
  onEdit: (item: SupplierViewItem) => void;
  onCopyPhone: (phone: string) => void;
  onArchive: (item: SupplierViewItem) => void;
  onRestore: (item: SupplierViewItem) => void;
}

/**
 * Accessible three-dot supplier action menu.
 * Renders a bottom sheet on narrow screens and a crisp centered action dialog
 * on larger screens to avoid table overflow clipping.
 */
export function SupplierActionMenu({
  item,
  role,
  onQuickView,
  onEdit,
  onCopyPhone,
  onArchive,
  onRestore,
}: SupplierActionMenuProps) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const canMutate = role === "owner";

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const runAction = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Actions for ${item.supplier.businessName}`}
        data-testid={`supplier-actions-${item.supplier.id}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted transition-colors hover:bg-bg-subtle hover:text-fg-primary"
      >
        <MoreVertical size={18} strokeWidth={2} aria-hidden="true" />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/40 sm:items-center sm:p-4"
          >
            <div
              role="menu"
              aria-labelledby={titleId}
              data-testid="supplier-action-sheet"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs rounded-t-2xl border border-edge-subtle bg-surface pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-md sm:rounded-2xl sm:pb-2"
            >
              <div className="border-b border-edge-subtle px-4 py-3">
                <p
                  id={titleId}
                  className="truncate text-[14px] font-semibold text-fg-primary"
                >
                  {item.supplier.businessName}
                </p>
                <p className="truncate text-[12px] text-fg-muted">
                  {item.supplier.location}
                </p>
              </div>

              <div className="flex flex-col p-1.5">
                <button
                  type="button"
                  role="menuitem"
                  data-testid="action-quick-view"
                  onClick={() => runAction(() => onQuickView(item))}
                  className="ds-focus-ring flex min-h-touch w-full items-center gap-3 rounded-lg px-3 text-left text-[14px] font-medium text-fg-primary hover:bg-surface-subtle"
                >
                  <Eye
                    size={17}
                    strokeWidth={1.9}
                    className="text-fg-secondary"
                  />
                  <span>Quick View</span>
                </button>

                {canMutate && (
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="action-edit-supplier"
                    onClick={() => runAction(() => onEdit(item))}
                    className="ds-focus-ring flex min-h-touch w-full items-center gap-3 rounded-lg px-3 text-left text-[14px] font-medium text-fg-primary hover:bg-surface-subtle"
                  >
                    <Pencil
                      size={17}
                      strokeWidth={1.9}
                      className="text-fg-secondary"
                    />
                    <span>Edit Supplier</span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  data-testid="action-copy-phone"
                  onClick={() =>
                    runAction(() => onCopyPhone(item.supplier.primaryPhone))
                  }
                  className="ds-focus-ring flex min-h-touch w-full items-center gap-3 rounded-lg px-3 text-left text-[14px] font-medium text-fg-primary hover:bg-surface-subtle"
                >
                  <Copy
                    size={17}
                    strokeWidth={1.9}
                    className="text-fg-secondary"
                  />
                  <span>Copy Phone Number</span>
                </button>

                {canMutate && (
                  <>
                    <div className="my-1 border-t border-edge-subtle" />
                    {item.supplier.archived ? (
                      <button
                        type="button"
                        role="menuitem"
                        data-testid="action-restore-supplier"
                        onClick={() => runAction(() => onRestore(item))}
                        className="ds-focus-ring flex min-h-touch w-full items-center gap-3 rounded-lg px-3 text-left text-[14px] font-semibold text-fg-brand hover:bg-brand-primary-soft/60"
                      >
                        <RotateCcw size={17} strokeWidth={2} />
                        <span>Restore Supplier</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        role="menuitem"
                        data-testid="action-archive-supplier"
                        onClick={() => runAction(() => onArchive(item))}
                        className="ds-focus-ring flex min-h-touch w-full items-center gap-3 rounded-lg px-3 text-left text-[14px] font-semibold text-error-text hover:bg-error-soft"
                      >
                        <Archive size={17} strokeWidth={2} />
                        <span>Archive Supplier</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
