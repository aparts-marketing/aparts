import type { ReactNode } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { BrandIcon, BrandLogo } from "../brand";

export interface DesktopSidebarProps {
  /** Whether the sidebar is collapsed to its icon-only 72px rail. */
  collapsed?: boolean;
  /** Toggle handler for the collapse/expand button. */
  onToggleCollapse?: () => void;
  /** Called when the user clicks the brand logo or icon at the top of the sidebar. */
  onLogoClick?: () => void;
  /** Scrollable sidebar navigation area. */
  children?: ReactNode;
  /** Pinned bottom area (e.g. profile summary). */
  footer?: ReactNode;
  className?: string;
}

/**
 * Sticky left sidebar container visible on desktop viewports (>= 1024px).
 * - Expanded: 248px width with full APARTS Marketing logo and collapse toggle.
 * - Collapsed: 72px icon rail with standalone BrandIcon and expand toggle.
 * Menu content scrolls independently while branding and profile stay pinned.
 */
export function DesktopSidebar({
  collapsed = false,
  onToggleCollapse,
  onLogoClick,
  children,
  footer,
  className,
}: DesktopSidebarProps) {
  return (
    <aside
      aria-label="Sidebar"
      data-collapsed={collapsed ? "true" : "false"}
      className={[
        "hidden lg:sticky lg:top-0 lg:flex lg:h-[100dvh] lg:shrink-0 lg:flex-col lg:border-r lg:border-edge-subtle lg:bg-surface motion-safe:transition-[width] motion-safe:duration-150",
        collapsed ? "lg:w-[72px]" : "lg:w-[248px]",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Branding + collapse/expand area */}
      {collapsed ? (
        <div className="flex shrink-0 flex-col items-center gap-1.5 border-b border-edge-subtle px-2 py-2.5">
          {onLogoClick ? (
            <button
              type="button"
              aria-label="APARTS Marketing — Go to Home"
              onClick={onLogoClick}
              className="ds-focus-ring inline-flex h-11 w-11 items-center justify-center rounded-lg transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle"
            >
              <BrandIcon variant="light" size={28} decorative />
            </button>
          ) : (
            <div className="inline-flex h-11 w-11 items-center justify-center">
              <BrandIcon variant="light" size={28} />
            </div>
          )}

          {onToggleCollapse && (
            <button
              type="button"
              aria-label="Expand sidebar"
              aria-expanded={false}
              onClick={onToggleCollapse}
              className="ds-focus-ring inline-flex h-10 w-10 items-center justify-center rounded-lg text-fg-secondary transition-colors duration-100 hover:bg-surface-subtle hover:text-fg-primary active:bg-bg-subtle"
            >
              <PanelLeftOpen size={19} strokeWidth={1.85} aria-hidden="true" />
            </button>
          )}
        </div>
      ) : (
        <div className="flex min-h-[64px] shrink-0 items-center justify-between gap-2 border-b border-edge-subtle px-4">
          {onLogoClick ? (
            <button
              type="button"
              aria-label="APARTS Marketing — Go to Home"
              onClick={onLogoClick}
              className="ds-focus-ring -ml-1 inline-flex min-h-touch items-center rounded-md px-1 transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle"
            >
              <BrandLogo variant="light" width={136} decorative />
            </button>
          ) : (
            <BrandLogo variant="light" width={136} />
          )}

          {onToggleCollapse && (
            <button
              type="button"
              aria-label="Collapse sidebar"
              aria-expanded={true}
              onClick={onToggleCollapse}
              className="ds-focus-ring inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-fg-muted transition-colors duration-100 hover:bg-surface-subtle hover:text-fg-primary active:bg-bg-subtle"
            >
              <PanelLeftClose size={19} strokeWidth={1.85} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Independently scrollable navigation area */}
      <div
        className={[
          "min-h-0 flex-1 overflow-y-auto py-3",
          collapsed ? "px-2" : "px-3",
        ].join(" ")}
      >
        {children}
      </div>

      {/* Pinned bottom profile/footer area */}
      {footer && (
        <div
          className={[
            "shrink-0 border-t border-edge-subtle py-2.5",
            collapsed ? "px-2" : "px-3",
          ].join(" ")}
        >
          {footer}
        </div>
      )}
    </aside>
  );
}
