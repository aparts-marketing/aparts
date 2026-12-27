import type { ReactNode } from "react";
import { AppHeader } from "./AppHeader";
import { BottomNavigation } from "./BottomNavigation";
import { DesktopSidebar } from "./DesktopSidebar";
import { MainContent } from "./MainContent";

export interface AppLayoutProps {
  /** Page content rendered inside MainContent. */
  children: ReactNode;
  /** Optional desktop header title. */
  headerTitle?: string;
  /** Called when the user taps the brand logo (e.g. select Home tab). */
  onLogoClick?: () => void;
  /** Right-side slot for header quick actions. */
  headerActions?: ReactNode;
  /** Whether the desktop sidebar is collapsed to its icon rail. */
  sidebarCollapsed?: boolean;
  /** Toggle callback for desktop sidebar collapse/expand. */
  onToggleSidebarCollapse?: () => void;
  /** Reserved desktop sidebar navigation area (>= 1024px). */
  sidebarContent?: ReactNode;
  /** Optional footer slot at the bottom of the desktop sidebar. */
  sidebarFooter?: ReactNode;
  /** Reserved bottom navigation area (< 1024px). */
  bottomNavContent?: ReactNode;
  /** Whether the bottom navigation container is rendered below 1024px. */
  showBottomNav?: boolean;
  /** Optional custom sticky header replacing AppHeader (prevents duplicate headers on form routes). */
  customHeader?: ReactNode;
  /** Removes outer bottom padding when a screen provides its own full-bleed sticky action bar. */
  flushContent?: boolean;
  className?: string;
}

/**
 * Root responsive application shell for APARTS Marketing.
 * Uses 100dvh, prevents horizontal overflow without breaking sticky
 * positioning (overflow-x-clip), and transitions cleanly from mobile/tablet
 * bottom navigation (< 1024px) to desktop left sidebar (>= 1024px).
 */
export function AppLayout({
  children,
  headerTitle,
  onLogoClick,
  headerActions,
  sidebarCollapsed = false,
  onToggleSidebarCollapse,
  sidebarContent,
  sidebarFooter,
  bottomNavContent,
  showBottomNav = true,
  customHeader,
  flushContent = false,
  className,
}: AppLayoutProps) {
  return (
    <div
      className={[
        "flex min-h-[100dvh] w-full overflow-x-clip bg-canvas text-fg-primary",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <DesktopSidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={onToggleSidebarCollapse}
        onLogoClick={onLogoClick}
        footer={sidebarFooter}
      >
        {sidebarContent}
      </DesktopSidebar>

      <div className="flex min-h-[100dvh] min-w-0 flex-1 flex-col">
        {customHeader ?? (
          <AppHeader
            title={headerTitle}
            onLogoClick={onLogoClick}
            actions={headerActions}
          />
        )}

        <MainContent
          hasBottomNav={showBottomNav}
          className={flushContent ? "!pb-0 flex flex-col" : undefined}
        >
          {children}
        </MainContent>
      </div>

      {showBottomNav && <BottomNavigation>{bottomNavContent}</BottomNavigation>}
    </div>
  );
}
