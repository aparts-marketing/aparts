import type { ReactNode } from "react";
import { BrandLogo } from "../brand";

export interface AppHeaderProps {
  /** Optional desktop page heading or context shown beside the action buttons. */
  title?: string;
  /** Called when the user taps the brand logo (e.g. switch to Home tab). */
  onLogoClick?: () => void;
  /** Right-side quick actions slot. */
  actions?: ReactNode;
  className?: string;
}

/**
 * Clean white sticky header. Displays the official APARTS Marketing logo
 * on mobile and tablet (< 1024px), where the desktop sidebar is hidden.
 * Supports top safe-area insets and preserves 44px minimum touch targets.
 */
export function AppHeader({
  title,
  onLogoClick,
  actions,
  className,
}: AppHeaderProps) {
  const logo = (
    <>
      <span className="min-[360px]:hidden">
        <BrandLogo variant="light" width={114} decorative={!!onLogoClick} />
      </span>
      <span className="hidden min-[360px]:block">
        <BrandLogo variant="light" width={126} decorative={!!onLogoClick} />
      </span>
    </>
  );

  return (
    <header
      className={[
        "sticky top-0 z-20 border-b border-edge-subtle bg-surface pt-[env(safe-area-inset-top)]",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex min-h-[60px] w-full items-center justify-between gap-2 px-4 md:px-6 lg:min-h-[64px] lg:gap-3 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          {/* Show brand logo in header below 1024px (sidebar displays it on desktop) */}
          <div className="flex shrink-0 items-center lg:hidden">
            {onLogoClick ? (
              <button
                type="button"
                aria-label="APARTS Marketing — Go to Home"
                onClick={onLogoClick}
                className="ds-focus-ring -ml-1 inline-flex min-h-touch items-center rounded-md px-1 transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle"
              >
                {logo}
              </button>
            ) : (
              logo
            )}
          </div>

          {title && (
            <h1 className="hidden truncate text-[20px] font-semibold leading-[26px] tracking-[-0.02em] text-fg-primary lg:block">
              {title}
            </h1>
          )}
        </div>

        {/* Right-side quick actions slot */}
        <div className="flex min-h-touch min-w-touch shrink-0 items-center justify-end gap-1">
          {actions}
        </div>
      </div>
    </header>
  );
}
