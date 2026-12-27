import {
  Archive,
  ChevronRight,
  Eye,
  IndianRupee,
  PackageOpen,
  Pencil,
  ShoppingCart,
  type LucideIcon,
} from "lucide-react";
import { forwardRef, useId } from "react";
import type {
  ProductQuickActionConfig,
  ProductQuickActionIconId,
} from "./productQuickActions";

const ACTION_ICONS: Record<ProductQuickActionIconId, LucideIcon> = {
  eye: Eye,
  "shopping-cart": ShoppingCart,
  pencil: Pencil,
  "package-open": PackageOpen,
  "indian-rupee": IndianRupee,
  archive: Archive,
};

export interface ProductActionItemProps {
  action: ProductQuickActionConfig;
  role?: "menuitem" | undefined;
  /** Compact density for desktop popover menus; roomy for mobile bottom sheets. */
  compact?: boolean;
  onSelect: (actionId: ProductQuickActionConfig["id"]) => void;
}

/**
 * Reusable quick action row shared between mobile ProductActionSheet and
 * desktop ProductActionMenu. Enforces >=44px touch targets, accessible
 * disabled explanations, subtle teal emphasis for Add to Bill, and a
 * restrained warning style for Archive Product.
 */
export const ProductActionItem = forwardRef<
  HTMLButtonElement,
  ProductActionItemProps
>(function ProductActionItem({ action, role, compact = false, onSelect }, ref) {
  const descriptionId = useId();
  const Icon = ACTION_ICONS[action.icon];
  const isDisabled = action.disabled;

  const isBrand = action.tone === "brand" && !isDisabled;
  const isWarning = action.tone === "warning" && !isDisabled;
  const safeguardReason =
    isDisabled &&
    action.disabledReason &&
    action.disabledReason !== "Coming soon"
      ? action.disabledReason
      : null;

  const secondaryLine = safeguardReason ?? action.note;
  const hasDescription = Boolean(secondaryLine || action.comingSoon);

  return (
    <button
      ref={ref}
      type="button"
      role={role}
      data-testid={`quick-action-${action.id}`}
      disabled={isDisabled}
      aria-describedby={hasDescription ? descriptionId : undefined}
      onClick={() => {
        if (!isDisabled) onSelect(action.id);
      }}
      className={[
        "ds-focus-ring flex min-h-touch w-full items-center gap-3 rounded-lg text-left transition-colors duration-100 motion-reduce:transition-none",
        compact ? "px-2.5 py-2" : "px-3 py-2.5",
        isDisabled
          ? "cursor-not-allowed bg-transparent text-fg-disabled"
          : isBrand
            ? "bg-brand-primary-soft/75 text-fg-brand hover:bg-brand-primary-soft active:bg-brand-primary-border/45"
            : isWarning
              ? "text-[#9a3412] hover:bg-[#fff7ed] active:bg-[#ffedd5]"
              : "text-fg-primary hover:bg-surface-subtle active:bg-bg-subtle",
      ].join(" ")}
    >
      <span
        aria-hidden="true"
        className={[
          "inline-flex shrink-0 items-center justify-center rounded-md",
          compact ? "h-8 w-8" : "h-9 w-9",
          isDisabled
            ? "bg-surface-disabled text-fg-disabled"
            : isBrand
              ? "bg-brand-primary/12 text-fg-brand"
              : isWarning
                ? "bg-[#fff7ed] text-[#c2410c]"
                : "bg-surface-subtle text-fg-secondary",
        ].join(" ")}
      >
        <Icon size={compact ? 17 : 18} strokeWidth={1.9} />
      </span>

      <span className="flex min-w-0 flex-1 flex-col">
        <span
          className={[
            "truncate font-semibold leading-[19px]",
            compact ? "text-[13px]" : "text-[14px]",
            isDisabled
              ? "text-fg-muted"
              : isBrand
                ? "text-fg-brand"
                : isWarning
                  ? "text-[#9a3412]"
                  : "text-fg-primary",
          ].join(" ")}
        >
          {action.label}
        </span>

        {secondaryLine && (
          <span
            id={descriptionId}
            data-testid={`quick-action-reason-${action.id}`}
            className={[
              "text-[12px] leading-4",
              safeguardReason ? "text-warning-text" : "text-fg-muted",
            ].join(" ")}
          >
            {secondaryLine}
          </span>
        )}
      </span>

      {action.comingSoon ? (
        <span
          id={secondaryLine ? undefined : descriptionId}
          data-testid={`quick-action-badge-${action.id}`}
          className="shrink-0 whitespace-nowrap rounded-full border border-neutral-border bg-neutral-soft px-2 py-0.5 text-[11px] font-medium leading-3 text-neutral-text"
        >
          Coming soon
        </span>
      ) : !isDisabled ? (
        <ChevronRight
          size={16}
          strokeWidth={1.9}
          aria-hidden="true"
          className={[
            "shrink-0",
            isBrand
              ? "text-fg-brand/70"
              : isWarning
                ? "text-[#c2410c]/60"
                : "text-fg-muted",
          ].join(" ")}
        />
      ) : null}
    </button>
  );
});
