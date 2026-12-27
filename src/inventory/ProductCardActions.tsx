import { EllipsisVertical } from "lucide-react";

export interface ProductCardActionsProps {
  productName: string;
  /** Opens Phase 05.7 quick-action menu/sheet; disabled preview when omitted. */
  onClick?: (triggerEl?: HTMLElement | null) => void;
  /** True while this card's quick actions menu/sheet is open. */
  expanded?: boolean;
  /** Uses a compact floating circular pill visually while preserving the 44×44 touch target. */
  floating?: boolean;
  /** Optional test ID override (defaults to "product-card-actions"). */
  testId?: string;
  className?: string;
}

/**
 * Top-right vertical three-dot action button with a guaranteed 44×44px
 * touch target. Stops propagation so tapping never opens product details
 * or the image viewer.
 */
export function ProductCardActions({
  productName,
  onClick,
  expanded,
  floating = false,
  testId = "product-card-actions",
  className,
}: ProductCardActionsProps) {
  const isDisabled = !onClick;

  return (
    <button
      type="button"
      data-testid={testId}
      disabled={isDisabled}
      aria-haspopup={isDisabled ? undefined : "menu"}
      aria-expanded={isDisabled ? undefined : Boolean(expanded)}
      aria-label={
        isDisabled
          ? `More actions for ${productName} (coming soon)`
          : `More actions for ${productName}`
      }
      title={isDisabled ? "Actions coming soon" : "More actions"}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(e.currentTarget);
      }}
      className={[
        "ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted transition-colors duration-100 motion-reduce:transition-none",
        isDisabled
          ? "cursor-not-allowed opacity-55"
          : floating
            ? "hover:text-fg-primary"
            : "hover:bg-surface-subtle hover:text-fg-primary active:bg-bg-subtle",
        !floating && expanded ? "bg-surface-subtle text-fg-primary" : "",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {floating ? (
        <span
          aria-hidden="true"
          className={[
            "inline-flex h-7 w-7 items-center justify-center rounded-full border border-edge-subtle/80 bg-surface/85 shadow-xs backdrop-blur-[2px] transition-colors duration-100 motion-reduce:transition-none",
            expanded
              ? "border-edge-default bg-surface text-fg-primary"
              : "group-hover:bg-surface",
          ].join(" ")}
        >
          <EllipsisVertical size={16} strokeWidth={2} />
        </span>
      ) : (
        <EllipsisVertical size={18} strokeWidth={1.9} aria-hidden="true" />
      )}
    </button>
  );
}
