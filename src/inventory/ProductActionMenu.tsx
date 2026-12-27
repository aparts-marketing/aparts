import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import type { InventoryProduct } from "./inventoryData";
import { ProductActionItem } from "./ProductActionItem";
import type {
  ProductQuickActionConfig,
  ProductQuickActionId,
} from "./productQuickActions";

export interface ProductActionMenuProps {
  open: boolean;
  product: InventoryProduct | null;
  anchorEl: HTMLElement | null;
  actions: readonly ProductQuickActionConfig[];
  onSelectAction: (actionId: ProductQuickActionId) => void;
  onClose: (restoreFocus?: boolean) => void;
}

const MENU_WIDTH_PX = 272;
const VIEWPORT_PADDING_PX = 12;
const ANCHOR_GAP_PX = 6;

interface MenuPosition {
  top: number;
  left: number;
  maxHeight: number;
}

function computeMenuPosition(
  anchorRect: DOMRect,
  menuHeight: number,
): MenuPosition {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  // Respect desktop sidebar boundary so the menu never overlaps navigation.
  const sidebarEl = document.querySelector("aside");
  const sidebarRect = sidebarEl?.getBoundingClientRect();
  const minLeft =
    sidebarRect && sidebarRect.width > 0 && sidebarRect.right < vw / 2
      ? Math.max(VIEWPORT_PADDING_PX, sidebarRect.right + VIEWPORT_PADDING_PX)
      : VIEWPORT_PADDING_PX;

  // Prefer right-aligned with the three-dot button; flip rightward if it would hit the sidebar.
  let left = anchorRect.right - MENU_WIDTH_PX;
  if (
    left < minLeft &&
    anchorRect.left + MENU_WIDTH_PX <= vw - VIEWPORT_PADDING_PX
  ) {
    left = anchorRect.left;
  }
  left = Math.max(
    minLeft,
    Math.min(left, vw - MENU_WIDTH_PX - VIEWPORT_PADDING_PX),
  );

  const spaceBelow =
    vh - anchorRect.bottom - ANCHOR_GAP_PX - VIEWPORT_PADDING_PX;
  const spaceAbove = anchorRect.top - ANCHOR_GAP_PX - VIEWPORT_PADDING_PX;

  // Flip above when below cannot fit menu height and above has more room.
  const openAbove = spaceBelow < menuHeight && spaceAbove > spaceBelow;
  const availableSpace = Math.max(160, openAbove ? spaceAbove : spaceBelow);
  const effectiveHeight = Math.min(menuHeight, availableSpace);

  const top = openAbove
    ? Math.max(
        VIEWPORT_PADDING_PX,
        anchorRect.top - ANCHOR_GAP_PX - effectiveHeight,
      )
    : Math.max(
        VIEWPORT_PADDING_PX,
        Math.min(
          anchorRect.bottom + ANCHOR_GAP_PX,
          vh - VIEWPORT_PADDING_PX - effectiveHeight,
        ),
      );

  return {
    top,
    left,
    maxHeight: availableSpace,
  };
}

/**
 * Desktop anchored contextual menu for Product Quick Actions (Phase 05.7).
 *
 * Rendered via portal with viewport-clamped fixed positioning so it never
 * clips inside overflow-hidden Grid cards. Supports Arrow/Home/End keyboard
 * navigation, Escape, outside click, and focus restoration to the trigger.
 */
export function ProductActionMenu({
  open,
  product,
  anchorEl,
  actions,
  onSelectAction,
  onClose,
}: ProductActionMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [position, setPosition] = useState<MenuPosition | null>(null);

  const updatePosition = useCallback(() => {
    if (!anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const measuredHeight = menuRef.current?.offsetHeight ?? 320;
    setPosition(computeMenuPosition(rect, measuredHeight));
  }, [anchorEl]);

  useLayoutEffect(() => {
    if (!open || !anchorEl) {
      setPosition(null);
      return;
    }
    updatePosition();
  }, [open, anchorEl, updatePosition, actions.length]);

  // Focus first enabled item once menu mounts.
  useEffect(() => {
    if (!open) return;
    const firstEnabled = actions.findIndex((a) => !a.disabled);
    if (firstEnabled >= 0) {
      requestAnimationFrame(() =>
        itemRefs.current[firstEnabled]?.focus({ preventScroll: true }),
      );
    }
  }, [open, actions]);

  // Outside click, Escape, and viewport resize/scroll handling.
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (menuRef.current?.contains(target) || anchorEl?.contains(target)) {
        return;
      }
      onClose(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose(true);
      }
    };

    const handleScrollOrResize = () => {
      updatePosition();
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [open, anchorEl, onClose, updatePosition]);

  if (!open || !product || !anchorEl || typeof document === "undefined") {
    return null;
  }

  function focusEnabledFrom(startIndex: number, step: 1 | -1) {
    const count = actions.length;
    for (let i = 1; i <= count; i++) {
      const nextIdx = (startIndex + i * step + count) % count;
      if (!actions[nextIdx]?.disabled) {
        itemRefs.current[nextIdx]?.focus();
        return;
      }
    }
  }

  function handleMenuKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    const activeIdx = itemRefs.current.findIndex(
      (el) => el === document.activeElement,
    );

    if (e.key === "ArrowDown") {
      e.preventDefault();
      focusEnabledFrom(activeIdx < 0 ? -1 : activeIdx, 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      focusEnabledFrom(activeIdx < 0 ? 0 : activeIdx, -1);
    } else if (e.key === "Home") {
      e.preventDefault();
      focusEnabledFrom(-1, 1);
    } else if (e.key === "End") {
      e.preventDefault();
      focusEnabledFrom(0, -1);
    } else if (e.key === "Tab") {
      onClose(false);
    }
  }

  const menuContent = (
    <div
      ref={menuRef}
      role="menu"
      aria-label={`Quick actions for ${product.name}`}
      data-testid="product-action-menu"
      onKeyDown={handleMenuKeyDown}
      style={{
        position: "fixed",
        top: position ? `${position.top}px` : "-9999px",
        left: position ? `${position.left}px` : "-9999px",
        width: `${MENU_WIDTH_PX}px`,
        maxHeight: position ? `${position.maxHeight}px` : undefined,
        visibility: position ? "visible" : "hidden",
      }}
      className="z-50 flex flex-col overflow-y-auto rounded-xl border border-edge-default bg-surface p-1.5 shadow-md"
    >
      <div className="mb-1 border-b border-edge-subtle px-2.5 py-2">
        <p className="truncate text-[13px] font-semibold leading-4 text-fg-primary">
          {product.name}
        </p>
        <p className="ds-numeric mt-0.5 text-[11px] font-medium leading-4 text-fg-muted">
          {product.sku}
        </p>
      </div>

      <div className="flex flex-col gap-0.5">
        {actions.map((action, index) => (
          <div key={action.id} role="none">
            {action.dividerBefore && (
              <div
                role="separator"
                className="my-1.5 border-t border-edge-subtle"
              />
            )}
            <ProductActionItem
              ref={(el) => {
                itemRefs.current[index] = el;
              }}
              action={action}
              role="menuitem"
              compact
              onSelect={onSelectAction}
            />
          </div>
        ))}
      </div>
    </div>
  );

  return createPortal(menuContent, document.body);
}
