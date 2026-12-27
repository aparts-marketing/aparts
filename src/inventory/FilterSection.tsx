import { ChevronDown } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

export interface FilterSectionProps {
  title: string;
  /** Compact summary of currently selected values shown when collapsed. */
  summary?: string;
  selectedCount?: number;
  defaultOpen?: boolean;
  children: ReactNode;
  testId?: string;
}

/**
 * Collapsible accordion section inside InventoryFilterSheet / Desktop Drawer
 * (Phase 06.3). Displays selected values summary when collapsed to reduce
 * scrolling on mobile.
 */
export function FilterSection({
  title,
  summary,
  selectedCount = 0,
  defaultOpen = false,
  children,
  testId,
}: FilterSectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  const contentId = useId();

  return (
    <section
      data-testid={testId}
      className="border-b border-edge-subtle last:border-b-0"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((prev) => !prev)}
        className="ds-focus-ring flex min-h-[48px] w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center gap-2 text-[14px] font-semibold leading-5 text-fg-primary">
            <span className="truncate">{title}</span>
            {selectedCount > 0 && (
              <span className="ds-numeric inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-brand-primary-soft px-1.5 text-[11px] font-semibold leading-none text-fg-brand">
                {selectedCount}
              </span>
            )}
          </span>
          {!open && summary && (
            <span className="truncate text-[12px] leading-4 text-fg-brand">
              {summary}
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
        <div id={contentId} className="px-4 pb-3.5 pt-1">
          {children}
        </div>
      )}
    </section>
  );
}
