import type { ReactNode } from "react";

export interface SectionHeaderProps {
  /** Accessible id linked by the parent section's aria-labelledby. */
  id?: string;
  /** Concise section heading. */
  title: string;
  /** Optional inline count badge shown next to the title (e.g. "(8)"). */
  badge?: ReactNode;
  /** Optional trailing action slot (e.g. a future "View all" button or link). */
  action?: ReactNode;
  className?: string;
}

/**
 * Reusable section heading row prepared for an optional inline badge and
 * right-side action such as "View all".
 */
export function SectionHeader({
  id,
  title,
  badge,
  action,
  className,
}: SectionHeaderProps) {
  return (
    <div
      className={[
        "flex min-h-[28px] items-center justify-between gap-2",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <h2
          id={id}
          className="min-w-0 truncate text-[16px] font-semibold leading-[22px] tracking-[-0.01em] text-fg-primary"
        >
          {title}
        </h2>
        {badge && <div className="shrink-0">{badge}</div>}
      </div>

      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
