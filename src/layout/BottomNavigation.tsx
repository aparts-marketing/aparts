import type { ReactNode } from "react";

export interface BottomNavigationProps {
  /** Reserved slot for future bottom navigation items. */
  children?: ReactNode;
  className?: string;
}

/**
 * Fixed bottom navigation container for mobile and tablet (< 1024px).
 * Hidden on desktop where DesktopSidebar is displayed. Supports bottom
 * safe-area insets and preserves minimum 44px touch target height.
 */
export function BottomNavigation({
  children,
  className,
}: BottomNavigationProps) {
  return (
    <div
      data-slot="bottom-navigation"
      className={[
        "fixed inset-x-0 bottom-0 z-30 border-t border-edge-subtle bg-surface pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_10px_rgba(20,35,56,0.05)] lg:hidden",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="mx-auto flex min-h-[68px] w-full max-w-3xl items-stretch justify-center">
        {children}
      </div>
    </div>
  );
}
