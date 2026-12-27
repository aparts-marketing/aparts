import { useEffect, useState } from "react";
import { Card, StatusBadge } from "../design-system/components";
import { FeaturePlaceholder, MorePage, type MenuItemConfig } from "../more";
import {
  AppLayout,
  DesktopSidebarNav,
  HeaderActions,
  MobileBottomNav,
  navItems,
  PageContainer,
  ProfileSheet,
  SearchOverlay,
  SidebarProfileButton,
  syncStateConfig,
  SyncStatusSheet,
  type HeaderOverlayType,
  type NavItemId,
  type SyncState,
} from "./index";

const SIDEBAR_STORAGE_KEY = "aparts-sidebar-collapsed";

const syncOrder: readonly SyncState[] = [
  "synced",
  "pending",
  "offline",
  "failed",
];

function readCollapsedPreference(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

const placeholderSections = Array.from({ length: 10 }, (_, i) => {
  const num = String(i + 1).padStart(2, "0");
  return {
    id: `section-${num}`,
    num,
    title:
      i === 0
        ? "Top Scroll Anchor"
        : i === 9
          ? "Bottom Scroll Clearance Check"
          : `Placeholder Section ${num}`,
    body:
      i === 0
        ? "Use the sidebar (desktop ≥ 1024px) or bottom navigation (mobile/tablet) to switch temporary views. Collapse the desktop sidebar to test the 72px icon rail and hover/focus tooltips."
        : i === 9
          ? "When scrolled to the very end on mobile or tablet (< 1024px), this card stays completely visible above the 68px fixed bottom navigation bar."
          : "Generic placeholder block used to verify scrolling, sticky header positioning, background scroll lock during overlays, and persistent navigation state.",
  };
});

export function LayoutPreviewPage() {
  const [activeTab, setActiveTab] = useState<NavItemId>("home");
  const [activeFeature, setActiveFeature] = useState<MenuItemConfig | null>(
    null,
  );
  const [activeOverlay, setActiveOverlay] = useState<HeaderOverlayType>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [syncState, setSyncState] = useState<SyncState>("synced");
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    readCollapsedPreference,
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SIDEBAR_STORAGE_KEY,
        String(sidebarCollapsed),
      );
    } catch {
      // Ignore storage write errors in restricted browser modes.
    }
  }, [sidebarCollapsed]);

  const currentPrimary = navItems.find((item) => item.id === activeTab)!;
  const pageTitle = activeFeature ? activeFeature.label : currentPrimary.label;

  const openOverlay = (overlay: Exclude<HeaderOverlayType, null>) => {
    setActiveOverlay(overlay);
  };
  const closeOverlay = () => setActiveOverlay(null);

  function goHome() {
    closeOverlay();
    setActiveFeature(null);
    setActiveTab("home");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function handleSelectPrimary(id: Exclude<NavItemId, "more">) {
    setActiveFeature(null);
    if (id !== activeTab) {
      setActiveTab(id);
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }

  function handleSelectFeature(item: MenuItemConfig) {
    setActiveFeature(item);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  return (
    <>
      <AppLayout
        headerTitle={pageTitle}
        onLogoClick={goHome}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebarCollapse={() => setSidebarCollapsed((c) => !c)}
        headerActions={
          <HeaderActions
            syncState={syncState}
            activeOverlay={activeOverlay}
            onOpenOverlay={openOverlay}
            hideProfileOnDesktop
          />
        }
        sidebarContent={
          <DesktopSidebarNav
            collapsed={sidebarCollapsed}
            activePrimary={activeTab}
            activeFeatureId={activeFeature?.id ?? null}
            role="owner"
            onSelectPrimary={handleSelectPrimary}
            onSelectFeature={handleSelectFeature}
          />
        }
        sidebarFooter={
          <SidebarProfileButton
            collapsed={sidebarCollapsed}
            onClick={() => openOverlay("profile")}
          />
        }
        bottomNavContent={
          <MobileBottomNav
            activeTab={activeFeature ? "more" : activeTab}
            onSelect={(tab) => {
              setActiveFeature(null);
              if (tab !== activeTab) {
                setActiveTab(tab);
                window.scrollTo({ top: 0, behavior: "instant" });
              }
            }}
          />
        }
      >
        <PageContainer maxWidth="xl" className="flex flex-col gap-4 md:gap-5">
          {activeFeature ? (
            <div className="mx-auto w-full max-w-3xl">
              <FeaturePlaceholder
                item={activeFeature}
                onBack={() => setActiveFeature(null)}
              />
            </div>
          ) : activeTab === "more" ? (
            <MorePage role="owner" />
          ) : (
            <>
              {/* Temporary Selected Tab Placeholder + Simulated Sync State Switcher */}
              <Card
                variant="subtle"
                padding="md"
                className="flex flex-col gap-3 border-brand-primary-border"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-brand">
                    Phase 03.5
                  </span>
                  <StatusBadge variant="neutral">
                    Temporary Placeholder
                  </StatusBadge>
                  <StatusBadge variant="success" dot>
                    Selected: {currentPrimary.label}
                  </StatusBadge>
                </div>
                <h2
                  data-testid="active-page-heading"
                  className="text-[22px] font-bold leading-7 tracking-[-0.025em] text-fg-primary"
                >
                  {currentPrimary.label}
                </h2>
                <p className="text-[14px] leading-5 text-fg-secondary">
                  {currentPrimary.purpose} — placeholder view only. Tapping the
                  logo returns to Home.
                </p>

                {/* Demo switcher strictly for reviewing the 4 simulated cloud icon states */}
                <div className="flex flex-col gap-2 border-t border-edge-subtle pt-3">
                  <span className="text-[12px] font-medium text-fg-muted">
                    Demo sync state (header preview only):
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {syncOrder.map((state) => {
                      const cfg = syncStateConfig[state];
                      const selected = syncState === state;
                      return (
                        <button
                          key={state}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setSyncState(state)}
                          className={[
                            "ds-focus-ring inline-flex min-h-touch items-center rounded-md border px-3 text-[13px] font-medium transition-colors duration-100",
                            selected
                              ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                              : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle",
                          ].join(" ")}
                        >
                          {cfg.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </Card>

              {/* Scrollable Placeholder Blocks */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {placeholderSections.map((section, idx) => {
                  const isEdge =
                    idx === 0 || idx === placeholderSections.length - 1;
                  return (
                    <Card
                      key={section.id}
                      padding="md"
                      className={
                        isEdge
                          ? "border-brand-primary-border md:col-span-2"
                          : ""
                      }
                    >
                      <div
                        data-testid={section.id}
                        className="flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="ds-numeric text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-brand">
                            {currentPrimary.label} · Section {section.num}
                          </span>
                          {isEdge && (
                            <StatusBadge variant="info" dot>
                              {idx === 0 ? "Scroll Start" : "Scroll End"}
                            </StatusBadge>
                          )}
                        </div>
                        <h3 className="text-[16px] font-semibold leading-[22px] text-fg-primary">
                          {section.title}
                        </h3>
                        <p className="text-[14px] leading-5 text-fg-secondary">
                          {section.body}
                        </p>
                        <div
                          aria-hidden="true"
                          className="mt-1 h-16 rounded-md border border-dashed border-edge-subtle bg-surface-subtle"
                        />
                      </div>
                    </Card>
                  );
                })}
              </div>
            </>
          )}
        </PageContainer>
      </AppLayout>

      {/* Single mutually-exclusive active overlay */}
      <SearchOverlay
        open={activeOverlay === "search"}
        query={searchQuery}
        onQueryChange={setSearchQuery}
        onClose={closeOverlay}
      />
      <SyncStatusSheet
        open={activeOverlay === "sync"}
        syncState={syncState}
        onSyncNow={() => setSyncState("synced")}
        onClose={closeOverlay}
      />
      <ProfileSheet open={activeOverlay === "profile"} onClose={closeOverlay} />
    </>
  );
}
