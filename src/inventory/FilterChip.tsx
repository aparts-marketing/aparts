import { X } from "lucide-react";

export interface FilterChipProps {
  label: string;
  selected?: boolean;
  removable?: boolean;
  onClick: () => void;
  testId?: string;
  ariaLabel?: string;
}

/**
 * Reusable compact filter chip (Phase 06.3) for both selectable options
 * inside FilterSection and removable ActiveFilterChips on InventoryPage.
 */
export function FilterChip({
  label,
  selected = false,
  removable = false,
  onClick,
  testId,
  ariaLabel,
}: FilterChipProps) {
  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={ariaLabel ?? (removable ? `Remove filter ${label}` : label)}
      aria-pressed={removable ? undefined : selected}
      onClick={onClick}
      className={[
        "ds-focus-ring inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border text-[13px] font-medium leading-none transition-colors duration-100 motion-reduce:transition-none",
        removable
          ? "min-h-[34px] border-brand-primary-border bg-brand-primary-soft pl-3 pr-2 text-fg-brand hover:bg-brand-primary-border/30 active:bg-brand-primary-border/40"
          : selected
            ? "min-h-[40px] border-brand-primary bg-brand-primary-soft px-3.5 text-fg-brand hover:bg-brand-primary-soft/80"
            : "min-h-[40px] border-edge-default bg-surface px-3.5 text-fg-secondary hover:border-edge-strong hover:bg-surface-subtle hover:text-fg-primary active:bg-bg-subtle",
      ].join(" ")}
    >
      <span className="max-w-[180px] truncate">{label}</span>
      {removable && (
        <X
          size={14}
          strokeWidth={2.2}
          aria-hidden="true"
          className="shrink-0"
        />
      )}
    </button>
  );
}
