import { X } from "lucide-react";
import { useEffect, useRef, useState, type TouchEvent } from "react";
import { ProductThumbnail } from "../home";
import type { InventoryProduct } from "./inventoryData";
import { ProductActionItem } from "./ProductActionItem";
import type {
  ProductQuickActionConfig,
  ProductQuickActionId,
} from "./productQuickActions";
import { ProductStockBadge } from "./ProductStockBadge";

export interface ProductActionSheetProps {
  open: boolean;
  product: InventoryProduct | null;
  actions: readonly ProductQuickActionConfig[];
  onSelectAction: (actionId: ProductQuickActionId) => void;
  onClose: () => void;
}

const SWIPE_DISMISS_THRESHOLD_PX = 84;

/**
 * Mobile Product Quick Actions bottom sheet (Phase 05.7).
 *
 * - White surface, rounded top corners, drag handle, soft overlay, max-height 85dvh
 * - Product header with 56px thumbnail, name, SKU, stock badge, and close button
 * - Zero purchase cost or profit exposure
 * - Safe-area padding, internal scrolling, swipe-down to dismiss, Escape, and body scroll lock
 */
export function ProductActionSheet({
  open,
  product,
  actions,
  onSelectAction,
  onClose,
}: ProductActionSheetProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const dragStartYRef = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);

  // Lock background document scrolling while open.
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Close on Escape key.
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  // Move focus inside dialog when opened.
  useEffect(() => {
    if (open) {
      setDragOffsetY(0);
      closeRef.current?.focus({ preventScroll: true });
    }
  }, [open]);

  if (!open || !product) return null;

  function handleTouchStart(e: TouchEvent<HTMLDivElement>) {
    // Only allow swipe-down dismiss when the scroll area is at top.
    if (scrollRef.current && scrollRef.current.scrollTop > 0) return;
    dragStartYRef.current = e.touches[0]?.clientY ?? null;
  }

  function handleTouchMove(e: TouchEvent<HTMLDivElement>) {
    if (dragStartYRef.current === null) return;
    const currentY = e.touches[0]?.clientY ?? dragStartYRef.current;
    const delta = currentY - dragStartYRef.current;
    if (delta > 0) {
      setDragOffsetY(Math.min(delta, 200));
    }
  }

  function handleTouchEnd() {
    if (dragStartYRef.current === null) return;
    const shouldClose = dragOffsetY >= SWIPE_DISMISS_THRESHOLD_PX;
    dragStartYRef.current = null;
    setDragOffsetY(0);
    if (shouldClose) onClose();
  }

  return (
    <div
      data-testid="product-action-sheet-backdrop"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/40 transition-opacity duration-150 motion-reduce:transition-none"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Quick actions for ${product.name}`}
        data-testid="product-action-sheet"
        onClick={(e) => e.stopPropagation()}
        style={
          dragOffsetY > 0
            ? { transform: `translateY(${dragOffsetY}px)` }
            : undefined
        }
        className={[
          "flex max-h-[85dvh] w-full max-w-md flex-col rounded-t-2xl border-t border-edge-subtle bg-surface shadow-md pb-[calc(1rem+env(safe-area-inset-bottom))]",
          dragOffsetY === 0
            ? "transition-transform duration-150 motion-reduce:transition-none"
            : "",
        ].join(" ")}
      >
        {/* Drag handle (swipe down to dismiss) */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          className="flex shrink-0 cursor-grab justify-center pt-2.5 pb-1 active:cursor-grabbing"
          aria-hidden="true"
        >
          <span className="h-1 w-9 rounded-full bg-bg-muted" />
        </div>

        {/* Selected Product Header (56px thumbnail, name, SKU, stock badge, close button) */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          className="flex shrink-0 items-start gap-3 border-b border-edge-subtle px-4 py-3"
        >
          <ProductThumbnail
            photo={product.photo}
            alt={product.name}
            size={56}
            className="shrink-0 rounded-lg"
          />

          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2
              data-testid="action-sheet-product-name"
              className="line-clamp-2 text-[15px] font-semibold leading-5 text-fg-primary"
            >
              {product.name}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span
                data-testid="action-sheet-product-sku"
                className="ds-numeric text-[12px] font-medium leading-4 text-fg-muted"
              >
                {product.sku}
              </span>
              <ProductStockBadge product={product} />
            </div>
          </div>

          <button
            ref={closeRef}
            type="button"
            aria-label={`Close actions for ${product.name}`}
            data-testid="action-sheet-close"
            onClick={onClose}
            className="ds-focus-ring -mr-1.5 -mt-1 inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted transition-colors duration-100 hover:bg-bg-subtle hover:text-fg-primary active:bg-bg-muted motion-reduce:transition-none"
          >
            <X size={20} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>

        {/* Internally scrollable action list */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto overscroll-contain px-3 pt-2.5 pb-1"
        >
          <div className="flex flex-col gap-1">
            {actions.map((action) => (
              <div key={action.id}>
                {action.dividerBefore && (
                  <div
                    role="separator"
                    className="my-2 border-t border-edge-subtle"
                  />
                )}
                <ProductActionItem action={action} onSelect={onSelectAction} />
              </div>
            ))}
          </div>
        </div>

        {/* Explicit Cancel button */}
        <div className="shrink-0 border-t border-edge-subtle px-4 pt-2.5">
          <button
            type="button"
            data-testid="action-sheet-cancel"
            onClick={onClose}
            className="ds-focus-ring flex min-h-touch w-full items-center justify-center rounded-md border border-edge-default bg-surface text-[14px] font-semibold text-fg-secondary transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle motion-reduce:transition-none"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
