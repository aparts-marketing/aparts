import type { ReactNode } from "react";
import { SectionHeader } from "./SectionHeader";

export interface HomeSectionProps {
  id: string;
  title: string;
  /** Optional inline badge displayed next to the section title. */
  badge?: ReactNode;
  /** Optional trailing action (e.g. future "View all" link). */
  action?: ReactNode;
  /** Section body; defaults to a lightweight placeholder when omitted. */
  children?: ReactNode;
  /** Optional placeholder note shown when children are not yet provided. */
  placeholderText?: string;
  /** Render children directly without an outer white card wrapper (e.g. card grids). */
  plain?: boolean;
  className?: string;
}

/**
 * Lightweight titled section block for the Home screen using approved
 * surface, border radius, and restrained elevation tokens.
 */
export function HomeSection({
  id,
  title,
  badge,
  action,
  children,
  placeholderText,
  plain = false,
  className,
}: HomeSectionProps) {
  const headingId = `home-section-${id}`;

  return (
    <section
      aria-labelledby={headingId}
      data-testid={`home-section-${id}`}
      className={["flex min-w-0 flex-col gap-2.5", className ?? ""]
        .filter(Boolean)
        .join(" ")}
    >
      <SectionHeader
        id={headingId}
        title={title}
        badge={badge}
        action={action}
      />

      {plain && children ? (
        children
      ) : (
        <div className="rounded-lg border border-edge-subtle bg-surface p-4">
          {children ?? (
            <div className="flex min-h-[72px] items-center justify-center rounded-md border border-dashed border-edge-subtle bg-surface-subtle px-4 py-5 text-center">
              <p className="text-[13px] leading-5 text-fg-muted">
                {placeholderText ?? "Content coming in an upcoming phase."}
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
