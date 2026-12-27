import type {
  QuickActionConfig,
  QuickActionVariant,
} from "./quickActionsConfig";

export interface QuickActionCardProps {
  action: QuickActionConfig;
  onSelect: (action: QuickActionConfig) => void;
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
 * Tappable quick action card sized comfortably (92px min height) for
 * one-handed mobile shop use with clear contrast and restrained feedback.
 */
export function QuickActionCard({
  action,
  onSelect,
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
        "ds-focus-ring flex min-h-[92px] w-full min-w-0 flex-col items-center justify-center gap-2 rounded-lg border px-2.5 py-3 text-center transition-[background-color,border-color,transform] duration-100 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none sm:px-3.5",
        cardVariantClasses[action.variant],
      ].join(" ")}
    >
      <span
        aria-hidden="true"
        className={[
          "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
          iconContainerClasses[action.variant],
        ].join(" ")}
      >
        <Icon size={24} strokeWidth={1.9} />
      </span>

      <span className="max-w-full truncate text-[14px] font-semibold leading-5 sm:text-[15px]">
        {action.label}
      </span>
    </button>
  );
}
