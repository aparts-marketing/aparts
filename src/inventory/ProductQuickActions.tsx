import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { UserRole } from "../more/menuConfig";
import { ArchiveProductConfirmation } from "./ArchiveProductConfirmation";
import type { InventoryProduct } from "./inventoryData";
import { ProductActionMenu } from "./ProductActionMenu";
import { ProductActionSheet } from "./ProductActionSheet";
import {
  getProductQuickActions,
  type BillingPriceMode,
  type ProductQuickActionHandlers,
  type ProductQuickActionId,
} from "./productQuickActions";

const DESKTOP_MEDIA_QUERY = "(min-width: 768px)";

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
  });

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia(DESKTOP_MEDIA_QUERY);
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return isDesktop;
}

interface ActionHistoryState {
  apartsActionSku?: string;
  apartsActionMode?: "sheet" | "archive";
  apartsActionSession?: string;
}

export interface ProductQuickActionsProps {
  /** Currently open product SKU (null when closed). */
  product: InventoryProduct | null;
  /** Which overlay is currently active. */
  mode: "sheet" | "archive" | null;
  /** Trigger element for desktop anchoring and focus restoration. */
  triggerEl: HTMLElement | null;
  /** Current preview or signed-in role (defaults to "owner"). */
  role?: UserRole;
  /** Active billing draft quantity for the selected product (optional). */
  draftQty?: number;
  /** Active billing draft mode (retail or wholesale) when known. */
  draftMode?: BillingPriceMode;
  /** Optional workflow handlers; View Details defaults to opening /inventory/:sku. */
  handlers?: ProductQuickActionHandlers;
  /** Switches from action menu/sheet into the Archive confirmation dialog without stacking sheets. */
  onOpenArchive: (product: InventoryProduct) => void;
  /** Closes the active action sheet, desktop menu, or archive confirmation. */
  onClose: (restoreFocus?: boolean) => void;
  /** Navigates away for View Details (replaces mobile sheet history entry so Back returns to Inventory). */
  onViewDetails: (
    product: InventoryProduct,
    replaceSheetEntry: boolean,
  ) => void;
}

/**
 * Reusable Product Quick Actions controller (Phase 05.7).
 *
 * - Mobile (< 768px): ProductActionSheet bottom sheet (history-backed)
 * - Desktop (>= 768px): viewport-clamped anchored ProductActionMenu popover
 * - Archive confirmation: ArchiveProductConfirmation (never overlaps action sheet)
 * - Guards against rapid repeated taps on action items
 */
export function ProductQuickActions({
  product,
  mode,
  triggerEl,
  role = "owner",
  draftQty = 0,
  draftMode,
  handlers = {},
  onOpenArchive,
  onClose,
  onViewDetails,
}: ProductQuickActionsProps) {
  const isDesktop = useIsDesktop();
  const actionLockRef = useRef(false);

  const actions = useMemo(
    () =>
      product
        ? getProductQuickActions(product, {
            role,
            draftQty,
            draftMode,
            handlers,
          })
        : [],
    [product, role, draftQty, draftMode, handlers],
  );

  // Release rapid-tap guard whenever the active product/mode changes.
  useEffect(() => {
    actionLockRef.current = false;
  }, [product?.sku, mode]);

  const handleSelectAction = useCallback(
    (actionId: ProductQuickActionId) => {
      if (!product || actionLockRef.current) return;
      actionLockRef.current = true;
      window.setTimeout(() => {
        actionLockRef.current = false;
      }, 350);

      switch (actionId) {
        case "view_details":
          if (handlers.onViewDetails) {
            onClose(false);
            handlers.onViewDetails(product);
          } else {
            onViewDetails(product, !isDesktop && mode === "sheet");
          }
          break;
        case "add_to_bill":
          if (handlers.onAddToBill) {
            if (isDesktop) onClose(false);
            handlers.onAddToBill(product, !isDesktop && mode === "sheet");
          }
          break;
        case "edit_product":
          if (handlers.onEditProduct) {
            if (isDesktop) onClose(false);
            handlers.onEditProduct(product, !isDesktop && mode === "sheet");
          }
          break;
        case "adjust_stock":
          if (handlers.onAdjustStock) {
            const replaceSheetEntry = !isDesktop && mode === "sheet";
            if (!replaceSheetEntry) onClose(false);
            handlers.onAdjustStock(product, replaceSheetEntry);
          }
          break;
        case "update_price":
          if (handlers.onUpdatePrice) {
            if (isDesktop) onClose(false);
            handlers.onUpdatePrice(product, !isDesktop && mode === "sheet");
          }
          break;
        case "archive_product":
          onOpenArchive(product);
          break;
      }
    },
    [product, handlers, isDesktop, mode, onClose, onOpenArchive, onViewDetails],
  );

  const handleConfirmArchive = useCallback(
    (targetProduct: InventoryProduct) => {
      if (actionLockRef.current || !handlers.onConfirmArchive) return;
      actionLockRef.current = true;
      onClose(true);
      handlers.onConfirmArchive(targetProduct);
    },
    [handlers, onClose],
  );

  if (!product || !mode) return null;

  return (
    <>
      {mode === "sheet" && !isDesktop && (
        <ProductActionSheet
          open
          product={product}
          actions={actions}
          onSelectAction={handleSelectAction}
          onClose={() => onClose(true)}
        />
      )}

      {mode === "sheet" && isDesktop && (
        <ProductActionMenu
          open
          product={product}
          anchorEl={triggerEl}
          actions={actions}
          onSelectAction={handleSelectAction}
          onClose={onClose}
        />
      )}

      {mode === "archive" && (
        <ArchiveProductConfirmation
          open
          product={product}
          onConfirmArchive={
            handlers.onConfirmArchive ? handleConfirmArchive : undefined
          }
          onCancel={() => onClose(true)}
        />
      )}
    </>
  );
}

/**
 * History-backed hook for ProductQuickActions so Android system Back and
 * browser Back dismiss the mobile sheet or archive dialog without reloading
 * Inventory or losing scroll position, filters, search, or view/price modes.
 */
export function useProductQuickActions() {
  const location = useLocation();
  const navigate = useNavigate();

  const sessionIdRef = useRef<string>(
    Math.random().toString(36).slice(2) + Date.now().toString(36),
  );
  const triggerElRef = useRef<HTMLElement | null>(null);
  const [desktopState, setDesktopState] = useState<{
    sku: string;
    mode: "sheet";
  } | null>(null);

  const historyState = (location.state ?? null) as ActionHistoryState | null;
  const isThisSession =
    historyState?.apartsActionSession === sessionIdRef.current;

  const historySku = isThisSession
    ? (historyState?.apartsActionSku ?? null)
    : null;
  const historyMode = isThisSession
    ? (historyState?.apartsActionMode ?? null)
    : null;

  const openSku = historySku ?? desktopState?.sku ?? null;
  const openMode = historyMode ?? desktopState?.mode ?? null;

  const isDesktopViewport = () =>
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.(DESKTOP_MEDIA_QUERY).matches);

  const restoreTriggerFocus = useCallback(() => {
    const target = triggerElRef.current;
    if (target && target.isConnected) {
      requestAnimationFrame(() => target.focus({ preventScroll: true }));
    }
  }, []);

  const openActions = useCallback(
    (sku: string, triggerEl?: HTMLElement | null) => {
      triggerElRef.current =
        triggerEl ??
        (document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null);

      if (isDesktopViewport()) {
        // Toggle off if clicking the exact same open desktop trigger.
        setDesktopState((prev) =>
          prev?.sku === sku ? null : { sku, mode: "sheet" },
        );
        return;
      }

      const nextState: Record<string, unknown> = {
        ...((location.state as Record<string, unknown> | null) ?? {}),
        apartsActionSku: sku,
        apartsActionMode: "sheet" as const,
        apartsActionSession: sessionIdRef.current,
      };
      navigate(
        { pathname: location.pathname, search: location.search },
        { state: nextState },
      );
    },
    [location.pathname, location.search, location.state, navigate],
  );

  const openArchive = useCallback(
    (product: InventoryProduct) => {
      // Desktop transitions from popover (no history entry) -> push history entry for archive dialog.
      if (desktopState) {
        setDesktopState(null);
        const nextState: Record<string, unknown> = {
          ...((location.state as Record<string, unknown> | null) ?? {}),
          apartsActionSku: product.sku,
          apartsActionMode: "archive" as const,
          apartsActionSession: sessionIdRef.current,
        };
        navigate(
          { pathname: location.pathname, search: location.search },
          { state: nextState },
        );
        return;
      }

      // Mobile replaces the sheet entry so Back closes straight to Inventory (zero stacked sheets).
      const nextState: Record<string, unknown> = {
        ...((location.state as Record<string, unknown> | null) ?? {}),
        apartsActionSku: product.sku,
        apartsActionMode: "archive" as const,
        apartsActionSession: sessionIdRef.current,
      };
      navigate(
        { pathname: location.pathname, search: location.search },
        { replace: true, state: nextState },
      );
    },
    [
      desktopState,
      location.pathname,
      location.search,
      location.state,
      navigate,
    ],
  );

  const closeActions = useCallback(
    (restoreFocus = true) => {
      if (desktopState) {
        setDesktopState(null);
        if (restoreFocus) restoreTriggerFocus();
        return;
      }
      if (!historySku) return;
      navigate(-1);
      if (restoreFocus) restoreTriggerFocus();
    },
    [desktopState, historySku, navigate, restoreTriggerFocus],
  );

  // Close desktop popover if viewport resizes down to mobile.
  useEffect(() => {
    if (!desktopState || !window.matchMedia) return;
    const mq = window.matchMedia(DESKTOP_MEDIA_QUERY);
    const onChange = (e: MediaQueryListEvent) => {
      if (!e.matches) setDesktopState(null);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [desktopState]);

  return {
    openSku,
    openMode,
    triggerEl: triggerElRef.current,
    openActions,
    openArchive,
    closeActions,
  };
}
