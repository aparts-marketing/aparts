export interface MainPhotoBadgeProps {
  className?: string;
}

/**
 * Compact badge identifying the single main product photograph.
 */
export function MainPhotoBadge({ className }: MainPhotoBadgeProps) {
  return (
    <span
      data-testid="main-photo-badge"
      className={[
        "inline-flex items-center rounded-full bg-brand-primary px-2 py-0.5 text-[11px] font-semibold leading-4 text-fg-inverse shadow-xs whitespace-nowrap",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      Main Photo
    </span>
  );
}
