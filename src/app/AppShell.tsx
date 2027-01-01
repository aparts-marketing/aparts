import { ProductChatButton } from "./ProductChatButton";
import { Suspense, useEffect, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { BottomSheet } from "../layout/Overlay";
import { SessionProfile } from "./AuthGate";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { lazy } from "react";
const DemoSearch =
  import.meta.env.VITE_AUTH_MODE === "supabase"
    ? null
    : lazy(() =>
        import("../inventory/GlobalProductSearch").then((m) => ({
          default: m.GlobalProductSearch,
        })),
      );
import { ProductFormHeader } from "../products/ProductFormHeader";
import {
  NavigationGuardProvider,
  useNavigationGuard,
} from "./NavigationGuardContext";
import {
  AppLayout,
  DesktopSidebarNav,
  HeaderActions,
  MobileBottomNav,
  PageContainer,
  SidebarProfileButton,
  SyncStatusSheet,
  type HeaderOverlayType,
  type NavItemId,
  type SyncState,
} from "../layout";
import type { MenuItemConfig } from "../more";
import { getPrimaryPath, getRouteMeta, normalizePathname } from "./routes";
import {
  saveCurrentScrollPosition,
  useScrollRestoration,
} from "./useScrollRestoration";

const SIDEBAR_STORAGE_KEY = "aparts-sidebar-collapsed";

interface OverlayHistoryState {
  apartsOverlay?: Exclude<HeaderOverlayType, null>;
  overlaySession?: string;
  fromMore?: boolean;
}

function readCollapsedPreference(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export interface AppShellProps {
  syncState: SyncState;
  queueInfo?: { pendingCount: number; lastSynced: string };
  onSyncNow: () => void;
}

/**
 * Persistent nested layout route hosting AppLayout, DesktopSidebarNav,
 * AppHeader, MobileBottomNav, dynamic document titles, scroll restoration,
 * and history-backed overlays (so Android/browser Back closes overlays first
 * without unmounting underlying pages, billing drafts, or unfinished forms).
 */
export function AppShell(props: AppShellProps) {
  return (
    <NavigationGuardProvider>
      <AppShellInner {...props} />
    </NavigationGuardProvider>
  );
}

function AppShellInner({ syncState, onSyncNow, queueInfo }: AppShellProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuth().session!.user;
  const staff = !user.isDemo && user.role === "admin";
  const initials = user.isDemo
    ? user.role === "owner"
      ? "SO"
      : "DS"
    : user.displayName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((n) => n[0])
        .join("")
        .toUpperCase();
  const navigationGuard = useNavigationGuard();
  const pathname = normalizePathname(location.pathname);
  const routeMeta = getRouteMeta(pathname);
  const isAddProductRoute = pathname === "/inventory/new";

  // Unique per-mount session token prevents stale overlays after hard reload.
  const sessionIdRef = useRef<string>(
    Math.random().toString(36).slice(2) + Date.now().toString(36),
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    readCollapsedPreference,
  );

  useScrollRestoration();

  const state = (location.state ?? null) as OverlayHistoryState | null;
  const activeOverlay: HeaderOverlayType =
    state?.apartsOverlay && state?.overlaySession === sessionIdRef.current
      ? state.apartsOverlay
      : null;

  const activePrimary: NavItemId = routeMeta?.primaryTab ?? "home";
  const activeFeatureId = routeMeta?.featureItem?.id ?? null;
  const catalog =
    isAddProductRoute &&
    !user.isDemo &&
    new URLSearchParams(location.search).has("catalog");
  const headerTitle = catalog
    ? "Spare parts catalog"
    : (routeMeta?.title ?? "Page not found");

  // Keep browser tab title synchronized with the active route.
  useEffect(() => {
    document.title = catalog
      ? "Spare parts catalog | APARTS Marketing"
      : (routeMeta?.documentTitle ?? "Page not found | APARTS Marketing");
  }, [routeMeta, catalog]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SIDEBAR_STORAGE_KEY,
        String(sidebarCollapsed),
      );
    } catch {
      // Ignore storage write errors in restricted modes.
    }
  }, [sidebarCollapsed]);

  function openOverlay(overlay: Exclude<HeaderOverlayType, null>) {
    if (activeOverlay === overlay) return;
    const nextState: OverlayHistoryState = {
      ...(state ?? {}),
      apartsOverlay: overlay,
      overlaySession: sessionIdRef.current,
    };
    // Push one history entry so Android Back / Browser Back closes the overlay first.
    navigate(location.pathname + location.search + location.hash, {
      state: nextState,
      replace: Boolean(activeOverlay),
    });
  }

  function closeOverlay() {
    if (!activeOverlay) return;
    navigate(-1);
  }

  // Optional desktop Ctrl+K / Cmd+K shortcut to open Global Product Search.
  // Never overrides normal typing inside inputs, textareas, selects, or editable fields.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) {
        return;
      }
      if (event.key.toLowerCase() !== "k") return;

      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target?.isContentEditable
      ) {
        return;
      }

      event.preventDefault();
      if (activeOverlay !== "search") {
        const nextState: OverlayHistoryState = {
          ...(state ?? {}),
          apartsOverlay: "search",
          overlaySession: sessionIdRef.current,
        };
        navigate(location.pathname + location.search + location.hash, {
          state: nextState,
          replace: Boolean(activeOverlay),
        });
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    activeOverlay,
    location.hash,
    location.pathname,
    location.search,
    navigate,
    state,
  ]);

  function navigateIfChanged(targetPath: string, nextState?: object) {
    const normalizedTarget = normalizePathname(targetPath);
    if (normalizedTarget === pathname && !activeOverlay) return;
    const go = () => {
      saveCurrentScrollPosition(pathname);
      navigate(normalizedTarget, {
        state: nextState,
        // Avoid duplicate history entries when replacing an open overlay or same path.
        replace: normalizedTarget === pathname,
      });
    };
    if (navigationGuard) {
      navigationGuard.requestNavigation(go);
      return;
    }
    go();
  }

  function handleSelectPrimary(tab: NavItemId) {
    navigateIfChanged(getPrimaryPath(tab));
  }

  function handleSelectFeature(item: MenuItemConfig) {
    navigateIfChanged(item.path);
  }

  function handleLogoClick() {
    if (pathname === "/" && activeOverlay) {
      closeOverlay();
      return;
    }
    navigateIfChanged("/");
  }

  function handleFormBack() {
    if (navigationGuard?.triggerBack()) return;
    navigate("/inventory", { replace: true });
  }

  return (
    <>
      <AppLayout
        headerTitle={headerTitle}
        onLogoClick={handleLogoClick}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebarCollapse={() => setSidebarCollapsed((c) => !c)}
        showBottomNav={!isAddProductRoute}
        flushContent={isAddProductRoute}
        customHeader={
          isAddProductRoute ? (
            <ProductFormHeader
              title={headerTitle}
              onBack={handleFormBack}
              onOpenSearch={() => openOverlay("search")}
            />
          ) : undefined
        }
        headerActions={
          <HeaderActions
            ownerInitials={initials}
            syncState={syncState}
            activeOverlay={activeOverlay}
            onOpenOverlay={openOverlay}
            hideProfileOnDesktop
          />
        }
        sidebarContent={
          <DesktopSidebarNav
            stockOnly={staff}
            collapsed={sidebarCollapsed}
            activePrimary={activePrimary}
            activeFeatureId={activeFeatureId}
            role={user.role}
            onSelectPrimary={(id) => handleSelectPrimary(id)}
            onSelectFeature={handleSelectFeature}
          />
        }
        sidebarFooter={
          <SidebarProfileButton
            name={user.displayName}
            initials={initials}
            roleLabel={user.role === "owner" ? "Owner" : "Staff"}
            collapsed={sidebarCollapsed}
            onClick={() => openOverlay("profile")}
          />
        }
        bottomNavContent={
          <MobileBottomNav
            stockOnly={staff}
            activeTab={routeMeta ? routeMeta.primaryTab : "home"}
            onSelect={handleSelectPrimary}
          />
        }
      >
        <Suspense fallback={<p role="status">Loading…</p>}>
          {isAddProductRoute ? (
            <Outlet />
          ) : (
            <PageContainer maxWidth="xl">
              <Outlet />
            </PageContainer>
          )}
        </Suspense>
      </AppLayout>
      {!user.isDemo &&
        !activeOverlay &&
        (pathname === "/" || pathname === "/more") && <ProductChatButton />}

      {/* History-backed mutually-exclusive overlays (underlying route stays mounted!) */}
      {user.isDemo && DemoSearch ? (
        <Suspense fallback={null}>
          <DemoSearch
            open={activeOverlay === "search"}
            query={searchQuery}
            onQueryChange={setSearchQuery}
            onCloseSearch={closeOverlay}
          />
        </Suspense>
      ) : (
        <BottomSheet
          title="Search inventory"
          open={activeOverlay === "search"}
          onClose={closeOverlay}
        >
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              navigate(
                "/inventory?q=" + encodeURIComponent(searchQuery.trim()),
                { replace: true },
              );
              setSearchQuery("");
            }}
          >
            <input
              className="w-full rounded-xl border p-3 text-base"
              type="search"
              aria-label="Search by product or SKU"
              placeholder="Product, SKU or category"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button className="min-h-11 w-full rounded-xl bg-teal-700 font-semibold text-white">
              Search inventory
            </button>
          </form>
        </BottomSheet>
      )}
      <SyncStatusSheet
        open={activeOverlay === "sync"}
        syncState={syncState}
        queueInfo={queueInfo}
        onSyncNow={onSyncNow}
        onClose={closeOverlay}
      />
      <BottomSheet
        title="Profile"
        open={activeOverlay === "profile"}
        onClose={closeOverlay}
      >
        <SessionProfile />
      </BottomSheet>
    </>
  );
}
