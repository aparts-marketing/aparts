import { ChevronDown } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

export interface ProductFormSectionProps {
  title: string;
  /** Optional subtle badge (e.g. "Optional"). */
  badge?: string;
  /** Short muted note shown cleanly when expanded (or as a subtitle). */
  description?: string;
  defaultOpen?: boolean;
  testId?: string;
  children?: ReactNode;
}

/**
 * Reusable collapsible form section for optional / upcoming Product Form groups
 * (Pricing, Product Specifications, Stock Tracking).
 *
 * Keeps the single scrollable form compact and avoids bulky nested cards or
 * fake unfinished inputs.
 */
export function ProductFormSection({
  title,
  badge,
  description,
  defaultOpen = false,
  testId,
  children,
}: ProductFormSectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();

  return (
    <section data-testid={testId} className="border-t border-edge-subtle">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        data-testid={testId ? `${testId}-toggle` : undefined}
        onClick={() => setOpen((prev) => !prev)}
        className="ds-focus-ring flex min-h-[52px] w-full items-center justify-between gap-3 py-3 text-left transition-colors duration-100 hover:text-fg-brand active:bg-surface-subtle"
      >
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="truncate text-[15px] font-semibold leading-5 text-fg-primary">
            {title}
          </h2>
          {badge && (
            <span className="shrink-0 rounded-full bg-bg-subtle px-2 py-0.5 text-[11px] font-medium leading-4 text-fg-muted">
              {badge}
            </span>
          )}
        </div>

        <ChevronDown
          size={18}
          strokeWidth={2}
          aria-hidden="true"
          className={[
            "shrink-0 text-fg-muted transition-transform duration-150 motion-reduce:transition-none",
            open ? "rotate-180" : "",
          ].join(" ")}
        />
      </button>

      {open && (
        <div
          id={panelId}
          data-testid={testId ? `${testId}-content` : undefined}
          className="pb-4 pt-0.5"
        >
          {description && (
            <p className="text-[13px] leading-[19px] text-fg-secondary">
              {description}
            </p>
          )}
          {children}
        </div>
      )}
    </section>
  );
}
