import {
  Archive,
  ArchiveRestore,
  Layers,
  MoreVertical,
  Package,
  Pencil,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CategoryRecord } from "../data/apartsDb";

export interface CategoryActionMenuProps {
  category: CategoryRecord;
  productCount: number;
  onOpenDetails?: (category: CategoryRecord) => void;
  onEdit: (category: CategoryRecord) => void;
  onViewProducts: (category: CategoryRecord) => void;
  onArchiveRequest: (category: CategoryRecord) => void;
  onRestore: (category: CategoryRecord) => void;
}

/**
 * Three-dot action menu for each category row/card.
 * - Mobile (<768px): opens an accessible portal Bottom Sheet.
 * - Tablet/Desktop (>=768px): opens an anchored popover menu clamped inside viewport.
 * - Closes on outside tap, Escape key, or action selection.
 */
export function CategoryActionMenu({
  category,
  productCount,
  onOpenDetails,
  onEdit,
  onViewProducts,
  onArchiveRequest,
  onRestore,
}: CategoryActionMenuProps) {
  const [open, setOpen] = useState(false);
  const [isMobileSheet, setIsMobileSheet] = useState(false);
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const openMenu = () => {
    const mobile =
      typeof window !== "undefined" ? window.innerWidth < 768 : true;
    setIsMobileSheet(mobile);

    if (!mobile && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const menuWidth = 200;
      const approxHeight = 148;
      const spaceBelow = window.innerHeight - rect.bottom;
      const top =
        spaceBelow < approxHeight && rect.top > approxHeight
          ? Math.max(8, rect.top - approxHeight - 6)
          : Math.min(window.innerHeight - approxHeight - 8, rect.bottom + 6);
      const left = Math.max(
        8,
        Math.min(window.innerWidth - menuWidth - 8, rect.right - menuWidth),
      );
      setPopoverPos({ top, left });
    }

    setOpen(true);
  };

  const closeMenu = (restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() =>
        triggerRef.current?.focus({ preventScroll: true }),
      );
    }
  };

  useEffect(() => {
    if (!open) return;

    if (isMobileSheet) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      const handleKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          e.preventDefault();
          closeMenu(true);
        }
      };
      window.addEventListener("keydown", handleKey);
      return () => {
        document.body.style.overflow = prevOverflow;
        window.removeEventListener("keydown", handleKey);
      };
    }

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeMenu(true);
      }
    };
    const handleScrollOrResize = () => closeMenu(false);

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKey);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [isMobileSheet, open]);

  const handleAction = (fn: () => void) => {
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
        aria-label={`Actions for ${category.name}`}
        data-testid={`category-actions-${category.id}`}
        onClick={() => (open ? closeMenu(false) : openMenu())}
        className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-secondary transition-colors duration-100 hover:bg-bg-subtle hover:text-fg-primary active:bg-bg-muted"
      >
        <MoreVertical size={19} strokeWidth={1.9} aria-hidden="true" />
      </button>

      {open &&
        isMobileSheet &&
        createPortal(
          <div
            role="presentation"
            onClick={() => closeMenu(true)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/40"
          >
            <div
              ref={menuRef}
              role="menu"
              aria-label={`Actions for ${category.name}`}
              data-testid={`category-action-sheet-${category.id}`}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-xl border border-edge-subtle bg-surface pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-lg"
            >
              <div
                aria-hidden="true"
                className="mx-auto mt-2.5 h-1 w-9 rounded-full bg-bg-muted"
              />
              <div className="flex min-h-[52px] items-center justify-between gap-2 border-b border-edge-subtle px-4 py-2">
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold leading-5 text-fg-primary">
                    {category.name}
                  </p>
                  <p className="text-[12px] leading-4 text-fg-muted">
                    {productCount}{" "}
                    {productCount === 1 ? "active product" : "active products"}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close actions"
                  onClick={() => closeMenu(true)}
                  className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
                >
                  <X size={20} strokeWidth={1.9} aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-col py-1">
                {onOpenDetails && (
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="category-action-manage-subcategories"
                    onClick={() => handleAction(() => onOpenDetails(category))}
                    className="ds-focus-ring flex min-h-[48px] w-full items-center gap-3 px-4 text-left text-[15px] font-medium text-fg-primary transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle"
                  >
                    <Layers
                      size={18}
                      strokeWidth={1.9}
                      aria-hidden="true"
                      className="shrink-0 text-brand-primary"
                    />
                    <span>Manage Subcategories</span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  data-testid="category-action-edit"
                  onClick={() => handleAction(() => onEdit(category))}
                  className="ds-focus-ring flex min-h-[48px] w-full items-center gap-3 px-4 text-left text-[15px] font-medium text-fg-primary transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle"
                >
                  <Pencil
                    size={18}
                    strokeWidth={1.9}
                    aria-hidden="true"
                    className="shrink-0 text-fg-secondary"
                  />
                  <span>Edit</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  data-testid="category-action-view-products"
                  onClick={() => handleAction(() => onViewProducts(category))}
                  className="ds-focus-ring flex min-h-[48px] w-full items-center gap-3 px-4 text-left text-[15px] font-medium text-fg-primary transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle"
                >
                  <Package
                    size={18}
                    strokeWidth={1.9}
                    aria-hidden="true"
                    className="shrink-0 text-fg-secondary"
                  />
                  <span>View Products</span>
                </button>

                <div className="my-1 border-t border-edge-subtle" />

                {category.archived ? (
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="category-action-restore"
                    onClick={() => handleAction(() => onRestore(category))}
                    className="ds-focus-ring flex min-h-[48px] w-full items-center gap-3 px-4 text-left text-[15px] font-medium text-brand-primary transition-colors duration-100 hover:bg-brand-primary-soft active:bg-bg-subtle"
                  >
                    <ArchiveRestore
                      size={18}
                      strokeWidth={1.9}
                      aria-hidden="true"
                      className="shrink-0"
                    />
                    <span>Restore</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="category-action-archive"
                    onClick={() =>
                      handleAction(() => onArchiveRequest(category))
                    }
                    className="ds-focus-ring flex min-h-[48px] w-full items-center gap-3 px-4 text-left text-[15px] font-medium text-warning-text transition-colors duration-100 hover:bg-warning-soft active:bg-warning-border/30"
                  >
                    <Archive
                      size={18}
                      strokeWidth={1.9}
                      aria-hidden="true"
                      className="shrink-0"
                    />
                    <span>Archive</span>
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}

      {open &&
        !isMobileSheet &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={`Actions for ${category.name}`}
            data-testid={`category-action-menu-${category.id}`}
            style={{ top: popoverPos.top, left: popoverPos.left }}
            className="fixed z-50 w-[216px] overflow-hidden rounded-lg border border-edge-default bg-surface py-1 shadow-lg"
          >
            {onOpenDetails && (
              <button
                type="button"
                role="menuitem"
                data-testid="category-action-manage-subcategories"
                onClick={() => handleAction(() => onOpenDetails(category))}
                className="ds-focus-ring flex min-h-touch w-full items-center gap-2.5 px-3 text-left text-[14px] font-medium text-fg-primary transition-colors duration-100 hover:bg-surface-subtle"
              >
                <Layers
                  size={16}
                  strokeWidth={1.9}
                  aria-hidden="true"
                  className="shrink-0 text-brand-primary"
                />
                <span>Manage Subcategories</span>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              data-testid="category-action-edit"
              onClick={() => handleAction(() => onEdit(category))}
              className="ds-focus-ring flex min-h-touch w-full items-center gap-2.5 px-3 text-left text-[14px] font-medium text-fg-primary transition-colors duration-100 hover:bg-surface-subtle"
            >
              <Pencil
                size={16}
                strokeWidth={1.9}
                aria-hidden="true"
                className="shrink-0 text-fg-secondary"
              />
              <span>Edit</span>
            </button>

            <button
              type="button"
              role="menuitem"
              data-testid="category-action-view-products"
              onClick={() => handleAction(() => onViewProducts(category))}
              className="ds-focus-ring flex min-h-touch w-full items-center gap-2.5 px-3 text-left text-[14px] font-medium text-fg-primary transition-colors duration-100 hover:bg-surface-subtle"
            >
              <Package
                size={16}
                strokeWidth={1.9}
                aria-hidden="true"
                className="shrink-0 text-fg-secondary"
              />
              <span>View Products</span>
            </button>

            <div className="my-1 border-t border-edge-subtle" />

            {category.archived ? (
              <button
                type="button"
                role="menuitem"
                data-testid="category-action-restore"
                onClick={() => handleAction(() => onRestore(category))}
                className="ds-focus-ring flex min-h-touch w-full items-center gap-2.5 px-3 text-left text-[14px] font-medium text-brand-primary transition-colors duration-100 hover:bg-brand-primary-soft"
              >
                <ArchiveRestore
                  size={16}
                  strokeWidth={1.9}
                  aria-hidden="true"
                  className="shrink-0"
                />
                <span>Restore</span>
              </button>
            ) : (
              <button
                type="button"
                role="menuitem"
                data-testid="category-action-archive"
                onClick={() => handleAction(() => onArchiveRequest(category))}
                className="ds-focus-ring flex min-h-touch w-full items-center gap-2.5 px-3 text-left text-[14px] font-medium text-warning-text transition-colors duration-100 hover:bg-warning-soft"
              >
                <Archive
                  size={16}
                  strokeWidth={1.9}
                  aria-hidden="true"
                  className="shrink-0"
                />
                <span>Archive</span>
              </button>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
