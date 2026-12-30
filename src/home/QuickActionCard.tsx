import type {
  QuickActionConfig,
  QuickActionVariant,
} from "./quickActionsConfig";

export interface QuickActionCardProps {
  action: QuickActionConfig;
  onSelect: (action: QuickActionConfig) => void;
  compact?: boolean;
  disabled?: boolean;
}

const cardVariantClasses: Record<QuickActionVariant, string> = {
  primary:
    "border-transparent bg-brand-primary text-fg-inverse shadow-xs hover:bg-brand-primary-hover active:bg-brand-primary-active",
  blue: "border-edge-subtle bg-surface text-fg-primary hover:border-edge-default hover:bg-surface-subtle active:bg-bg-subtle",
  orange:
    "border-edge-subtle bg-surface text-fg-primary hover:border-edge-default hover:bg-surface-subtle active:bg-bg-subtle",
  purple:
    "border-edge-subtle bg-surface text-fg-primary hover:border-edge-default hover:bg-surface-subtle active:bg-bg-subtle",
};

const iconContainerClasses: Record<QuickActionVariant, string> = {
  primary: "bg-white/15 text-fg-inverse",
  blue: "bg-info-soft text-info-text",
  orange: "bg-warning-soft text-warning-text",
  // Subtle brand-consistent purple accent kept local (no Phase 01 token edit).
  purple: "bg-[#f3efff] text-[#5b3fb8]",
};

/**
 * Tappable quick action card with an optional inline layout for
 * one-handed mobile shop use with clear contrast and restrained feedback.
 */
export function QuickActionCard({
  action,
  onSelect,
  compact = false,
  disabled = false,
}: QuickActionCardProps) {
  const Icon = action.icon;

  return (
    <button
      type="button"
      data-testid={`quick-action-${action.id}`}
      data-variant={action.variant}
      aria-label={action.ariaLabel}
      disabled={disabled}
      onClick={() => onSelect(action)}
      className={[
        "ds-focus-ring flex w-full min-w-0 items-center rounded-xl border transition-[background-color,border-color,transform] duration-100 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none",
        compact
          ? "min-h-14 px-2 min-[360px]:px-3 py-2 gap-2 text-left"
          : "min-h-[92px] flex-col justify-center gap-2 px-2.5 py-3 text-center sm:px-3.5",
        cardVariantClasses[action.variant],
      ].join(" ")}
    >
      <span
        aria-hidden="true"
        className={[
          "inline-flex shrink-0 items-center justify-center rounded-lg",
          compact ? "size-7 min-[360px]:size-8" : "size-10",
          iconContainerClasses[action.variant],
        ].join(" ")}
      >
        <Icon size={compact ? 19 : 24} strokeWidth={1.9} />
      </span>

      <span
        className={
          compact
            ? "text-[13px] min-[390px]:text-sm font-semibold leading-4"
            : "max-w-full truncate text-[14px] font-semibold leading-5 sm:text-[15px]"
        }
      >
        {action.label}
      </span>
    </button>
  );
}
