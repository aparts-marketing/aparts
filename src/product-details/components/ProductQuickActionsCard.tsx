import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  History,
  PackageOpen,
  Pencil,
  ShoppingBag,
  ShoppingCart,
} from "lucide-react";
import {
  getAddToBillAvailability,
  getStockActionLabel,
} from "../../inventory/productQuickActions";
import type { UserRole } from "../../more/menuConfig";
import type {
  ProductDetailsActionHandlers,
  ProductDetailsRecord,
} from "../types";

export interface ProductQuickActionsCardProps {
  record: ProductDetailsRecord;
  role: UserRole;
  draftQty?: number;
  actions?: ProductDetailsActionHandlers;
  onViewHistoryClick?: () => void;
  onArchiveRestoreClick?: () => void;
  onPlaceholderAction: (title: string, message: string) => void;
}

/**
 * Operational Quick Actions card.
 * - Supports all 8 management actions: Edit Product, Add to Bill, New Purchase,
 *   Adjust Stock / Update Stock Level / Set Opening Stock, Mark as Damaged,
 *   View History, Archive Product / Restore Product.
 * - Reuses getAddToBillAvailability and getStockActionLabel from src/inventory.
 * - Strictly hides owner-only actions (Add to Bill, New Purchase, Archive/Restore) from employees.
 * - Clearly labels unwired actions as "Soon" / "Coming soon" and NEVER simulates success.
 */
export function ProductQuickActionsCard({
  record,
  role,
  draftQty = 0,
  actions,
  onViewHistoryClick,
  onArchiveRestoreClick,
  onPlaceholderAction,
}: ProductQuickActionsCardProps) {
  const { product } = record;
  const isOwner = role === "owner";
  const addToBill = getAddToBillAvailability(product, draftQty);
  const stockLabel = getStockActionLabel(product);
  const hasArchiveAction = Boolean(
    onArchiveRestoreClick ||
    actions?.onArchiveOrRestore ||
    (product.archived ? actions?.onConfirmRestore : actions?.onConfirmArchive),
  );
  const hasHistoryAction = Boolean(
    onViewHistoryClick || actions?.onViewHistory || actions?.onViewStockHistory,
  );

  const items: Array<{
    id: string;
    label: string;
    icon: typeof Pencil;
    tone: "primary" | "default" | "warning";
    visible: boolean;
    disabled: boolean;
    subtitle: string | null;
    comingSoon: boolean;
    onClick: () => void;
  }> = [
    {
      id: "edit_product",
      label: "Edit Product",
      icon: Pencil,
      tone: "default",
      visible: true,
      disabled: false,
      subtitle: null,
      comingSoon: !actions?.onEditProduct,
      onClick: () => {
        if (actions?.onEditProduct) {
          actions.onEditProduct(product);
          return;
        }
        onPlaceholderAction(
          "Edit Product",
          "Product editing is not available in this read-only preview yet.",
        );
      },
    },
    {
      id: "add_to_bill",
      label: "Add to Bill",
      icon: ShoppingCart,
      tone: "primary",
      visible: isOwner && !product.archived,
      disabled: !addToBill.allowed,
      subtitle: addToBill.disabledReason ?? addToBill.note,
      comingSoon: addToBill.allowed && !actions?.onAddToBill,
      onClick: () => {
        if (!addToBill.allowed) return;
        if (actions?.onAddToBill) {
          actions.onAddToBill(product);
          return;
        }
        onPlaceholderAction(
          "Add to Bill",
          "Adding products directly to a bill will be connected when Billing is integrated.",
        );
      },
    },
    {
      id: "new_purchase",
      label: "New Purchase",
      icon: ShoppingBag,
      tone: "default",
      visible: isOwner && !product.archived,
      disabled: false,
      subtitle: null,
      comingSoon: !actions?.onNewPurchase,
      onClick: () => {
        if (actions?.onNewPurchase) {
          actions.onNewPurchase(product);
          return;
        }
        onPlaceholderAction(
          "New Purchase",
          "Creating a purchase bill prefilled with this product is coming soon.",
        );
      },
    },
    {
      id: "adjust_stock",
      label: stockLabel,
      icon: PackageOpen,
      tone: "default",
      visible: !product.archived,
      disabled: false,
      subtitle: null,
      comingSoon: !actions?.onAdjustStock,
      onClick: () => {
        if (actions?.onAdjustStock) {
          actions.onAdjustStock(product);
          return;
        }
        onPlaceholderAction(
          stockLabel,
          "Live stock adjustments will be connected via the Stock Adjustment workflow. Coming soon.",
        );
      },
    },
    {
      id: "mark_damaged",
      label: "Mark as Damaged",
      icon: AlertTriangle,
      tone: "default",
      visible: !product.archived,
      disabled: false,
      subtitle: null,
      comingSoon: !actions?.onMarkDamaged,
      onClick: () => {
        if (actions?.onMarkDamaged) {
          actions.onMarkDamaged(product);
          return;
        }
        onPlaceholderAction(
          "Mark as Damaged",
          "Recording damaged stock entries will be connected via the Stock Adjustment workflow. Coming soon.",
        );
      },
    },
    {
      id: "view_history",
      label: "View History",
      icon: History,
      tone: "default",
      visible: true,
      disabled: false,
      subtitle: null,
      comingSoon: !hasHistoryAction,
      onClick: () => {
        if (onViewHistoryClick) {
          onViewHistoryClick();
          return;
        }
        if (actions?.onViewHistory) {
          actions.onViewHistory(product);
          return;
        }
        if (actions?.onViewStockHistory) {
          actions.onViewStockHistory(product);
          return;
        }
        onPlaceholderAction(
          "Product History",
          "Detailed activity history is coming soon.",
        );
      },
    },
    {
      id: "archive_restore",
      label: product.archived ? "Restore Product" : "Archive Product",
      icon: product.archived ? ArchiveRestore : Archive,
      tone: product.archived ? "default" : "warning",
      visible: isOwner,
      disabled: false,
      subtitle: product.archived
        ? "Return this product to active inventory"
        : "Products are never permanently deleted",
      comingSoon: !hasArchiveAction,
      onClick: () => {
        if (onArchiveRestoreClick) {
          onArchiveRestoreClick();
          return;
        }
        if (actions?.onArchiveOrRestore) {
          actions.onArchiveOrRestore(product);
          return;
        }
        onPlaceholderAction(
          product.archived ? "Restore Product" : "Archive Product",
          product.archived
            ? "Restoring archived products is coming soon."
            : "Archiving products is coming soon. Products are never permanently deleted.",
        );
      },
    },
  ];

  const visibleItems = items.filter((item) => item.visible);

  return (
    <section
      data-testid="pd-quick-actions-card"
      className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs sm:p-4"
    >
      <h2 className="text-[15px] font-bold leading-5 text-fg-primary">
        Quick Actions
      </h2>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const styleClass = item.disabled
            ? "border-edge-subtle bg-surface-subtle text-fg-muted cursor-not-allowed"
            : item.tone === "primary"
              ? "border-brand-primary bg-brand-primary text-fg-inverse hover:opacity-95"
              : item.tone === "warning"
                ? "border-warning-border bg-warning-soft/70 text-warning-text hover:bg-warning-soft"
                : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle";

          return (
            <button
              key={item.id}
              type="button"
              data-testid={`pd-action-${item.id}`}
              disabled={item.disabled}
              aria-disabled={item.disabled}
              onClick={item.onClick}
              className={[
                "ds-focus-ring flex min-h-touch items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors",
                styleClass,
              ].join(" ")}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Icon
                  size={18}
                  strokeWidth={2}
                  className="shrink-0"
                  aria-hidden="true"
                />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-[13px] font-semibold">
                    {item.label}
                  </span>
                  {item.subtitle && (
                    <span
                      className={[
                        "text-[11px] leading-3.5",
                        item.tone === "primary" && !item.disabled
                          ? "text-white/85"
                          : "opacity-80",
                      ].join(" ")}
                    >
                      {item.subtitle}
                    </span>
                  )}
                </span>
              </span>

              {item.comingSoon && !item.disabled && (
                <span
                  className={[
                    "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                    item.tone === "primary"
                      ? "bg-white/20 text-white"
                      : "border border-edge-subtle bg-surface-subtle text-fg-muted",
                  ].join(" ")}
                >
                  Soon
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
