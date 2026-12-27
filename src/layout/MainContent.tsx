import type { ReactNode } from "react";

export interface MainContentProps {
  children: ReactNode;
  /** Reserves clearance for the fixed bottom navigation on screens below 1024px. */
  hasBottomNav?: boolean;
  className?: string;
}

/**
 * Primary scrollable content region. Uses natural document scrolling so
 * Android Chrome handles the virtual keyboard smoothly without trapping focus.
 * Bottom padding clears BottomNavigation plus device safe-area insets.
 */
export function MainContent({
  children,
  hasBottomNav = true,
  className,
}: MainContentProps) {
  return (
    <main
      id="main-content"
      className={[
        "min-w-0 flex-1",
        hasBottomNav
          ? "pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-8"
          : "pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:pb-8",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </main>
  );
}
