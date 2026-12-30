import { useEffect, useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import {
  getMenuSectionsForRole,
  type MenuItemConfig,
  type UserRole,
} from "../more/menuConfig";
import { navItems, type NavItemId } from "./MobileBottomNav";

interface TooltipState {
  id: string;
  label: string;
  top: number;
  left: number;
}

const primaryDesktopItems = navItems.filter((item) => item.id !== "more");

export interface DesktopSidebarNavProps {
  collapsed: boolean;
  activePrimary: NavItemId;
  activeFeatureId: string | null;
  stockOnly?: boolean;
  role?: UserRole;
  onSelectPrimary: (id: Exclude<NavItemId, "more">) => void;
  onSelectFeature: (item: MenuItemConfig) => void;
}

/**
 * Collapsible desktop sidebar navigation reusing:
 * - Mobile primary nav items (Home, Inventory, Billing, Sales)
 * - Centralized role-aware More menu config (6 collapsible sections, 15 items)
 *
 * Uses fixed-position tooltips in collapsed mode so labels are never clipped
 * by the sidebar's independent vertical scroll container.
 */
export function DesktopSidebarNav({
  collapsed,
  activePrimary,
  activeFeatureId,
  stockOnly,
  role = "owner",
  onSelectPrimary,
  onSelectFeature,
}: DesktopSidebarNavProps) {
  const tooltipId = useId();
  const sections = getMenuSectionsForRole(role);

  // Track manually expanded/collapsed groups; default to Business + Inventory open.
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(
    () =>
      Object.fromEntries(
        sections.map((s) => [
          s.id,
          s.id === "business" || s.id === "inventory-management",
        ]),
      ),
  );
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  // Auto-expand the group containing the currently active secondary feature.
  useEffect(() => {
    if (!activeFeatureId) return;
    const ownerSection = sections.find((s) =>
      s.items.some((item) => item.id === activeFeatureId),
    );
    if (!ownerSection) return;
    setExpandedGroups((prev) =>
      prev[ownerSection.id] ? prev : { ...prev, [ownerSection.id]: true },
    );
  }, [activeFeatureId, sections]);

  // Hide any lingering tooltip when switching sidebar width mode.
  useEffect(() => {
    setTooltip(null);
  }, [collapsed]);

  function showTooltip(el: HTMLElement, id: string, label: string) {
    if (!collapsed) return;
    const rect = el.getBoundingClientRect();
    const asideRight =
      el.closest("aside")?.getBoundingClientRect().right ?? rect.right;
    setTooltip({
      id,
      label,
      top: rect.top + rect.height / 2,
      left: asideRight + 10,
    });
  }

  function hideTooltip() {
    setTooltip(null);
  }

  function toggleGroup(sectionId: string) {
    setExpandedGroups((prev) => ({ ...prev, [sectionId]: !prev[sectionId] }));
  }

  return (
    <>
      <nav aria-label="Sidebar navigation" className="flex flex-col gap-4">
        {/* Primary navigation (Home, Inventory, Billing, Sales) */}
        <div className="flex flex-col gap-1">
          {!collapsed && (
            <span className="px-2.5 pb-1 text-[11px] font-semibold uppercase leading-4 tracking-[0.06em] text-fg-muted">
              Main
            </span>
          )}
          {primaryDesktopItems
            .filter(
              (item) => !stockOnly || !["sales", "billing"].includes(item.id),
            )
            .map((item) => {
              const Icon = item.icon;
              const isActive = !activeFeatureId && activePrimary === item.id;
              const isBilling = item.id === "billing";
              const descId =
                collapsed && tooltip?.id === item.id ? tooltipId : undefined;

              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  aria-label={collapsed ? item.label : undefined}
                  aria-describedby={descId}
                  onClick={() =>
                    onSelectPrimary(item.id as Exclude<NavItemId, "more">)
                  }
                  onMouseEnter={(e) =>
                    showTooltip(e.currentTarget, item.id, item.label)
                  }
                  onMouseLeave={hideTooltip}
                  onFocus={(e) =>
                    showTooltip(e.currentTarget, item.id, item.label)
                  }
                  onBlur={hideTooltip}
                  className={[
                    "ds-focus-ring relative flex min-h-touch items-center rounded-lg text-[14px] leading-5 transition-colors duration-100",
                    collapsed
                      ? "mx-auto w-11 justify-center px-0"
                      : "w-full gap-3 px-3",
                    isBilling
                      ? isActive
                        ? "bg-brand-primary font-semibold text-fg-inverse shadow-xs"
                        : "border border-brand-primary-border bg-brand-primary-soft/40 font-semibold text-fg-brand hover:bg-brand-primary-soft/80"
                      : isActive
                        ? "bg-brand-primary-soft font-semibold text-fg-brand"
                        : "font-medium text-fg-secondary hover:bg-surface-subtle hover:text-fg-primary active:bg-bg-subtle",
                  ].join(" ")}
                >
                  {isActive && !isBilling && !collapsed && (
                    <span
                      aria-hidden="true"
                      className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full bg-brand-primary"
                    />
                  )}
                  <Icon
                    size={20}
                    strokeWidth={isActive ? 2.1 : 1.85}
                    aria-hidden="true"
                    className="shrink-0"
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
        </div>

        <div
          aria-hidden="true"
          className={
            collapsed ? "mx-2 h-px bg-edge-subtle" : "h-px bg-edge-subtle"
          }
        />

        {/* Secondary navigation — reused from Phase 03.4 menuConfig */}
        <div className="flex flex-col gap-3">
          {sections.map((section) => {
            const isOpen = !!expandedGroups[section.id];
            const panelId = `sidebar-group-${section.id}`;
            const hasActiveChild = section.items.some(
              (item) => item.id === activeFeatureId,
            );

            if (collapsed) {
              return (
                <div
                  key={section.id}
                  role="group"
                  aria-label={section.title}
                  className="flex flex-col gap-1 border-b border-edge-subtle pb-2.5 last:border-b-0 last:pb-0"
                >
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeFeatureId === item.id;
                    const descId =
                      tooltip?.id === item.id ? tooltipId : undefined;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-current={isActive ? "page" : undefined}
                        aria-label={item.label}
                        aria-describedby={descId}
                        onClick={() => onSelectFeature(item)}
                        onMouseEnter={(e) =>
                          showTooltip(e.currentTarget, item.id, item.label)
                        }
                        onMouseLeave={hideTooltip}
                        onFocus={(e) =>
                          showTooltip(e.currentTarget, item.id, item.label)
                        }
                        onBlur={hideTooltip}
                        className={[
                          "ds-focus-ring mx-auto flex h-11 w-11 items-center justify-center rounded-lg transition-colors duration-100",
                          isActive
                            ? "bg-brand-primary-soft text-fg-brand"
                            : "text-fg-secondary hover:bg-surface-subtle hover:text-fg-primary active:bg-bg-subtle",
                        ].join(" ")}
                      >
                        <Icon
                          size={19}
                          strokeWidth={isActive ? 2.1 : 1.85}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              );
            }

            return (
              <div key={section.id} className="flex flex-col gap-1">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggleGroup(section.id)}
                  className={[
                    "ds-focus-ring flex min-h-[34px] w-full items-center justify-between gap-2 rounded-md px-2.5 text-left text-[11px] font-semibold uppercase leading-4 tracking-[0.06em] transition-colors duration-100 hover:bg-surface-subtle",
                    hasActiveChild && !isOpen
                      ? "text-fg-brand"
                      : "text-fg-muted hover:text-fg-secondary",
                  ].join(" ")}
                >
                  <span className="truncate">{section.title}</span>
                  <ChevronDown
                    size={14}
                    strokeWidth={2}
                    aria-hidden="true"
                    className={[
                      "shrink-0 motion-safe:transition-transform motion-safe:duration-150",
                      isOpen ? "rotate-0" : "-rotate-90",
                    ].join(" ")}
                  />
                </button>

                {isOpen && (
                  <div id={panelId} className="flex flex-col gap-0.5">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeFeatureId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-current={isActive ? "page" : undefined}
                          onClick={() => onSelectFeature(item)}
                          className={[
                            "ds-focus-ring relative flex min-h-[40px] w-full items-center gap-3 rounded-lg px-3 text-left text-[13.5px] leading-5 transition-colors duration-100",
                            isActive
                              ? "bg-brand-primary-soft font-semibold text-fg-brand"
                              : "font-medium text-fg-secondary hover:bg-surface-subtle hover:text-fg-primary active:bg-bg-subtle",
                          ].join(" ")}
                        >
                          {isActive && (
                            <span
                              aria-hidden="true"
                              className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full bg-brand-primary"
                            />
                          )}
                          <Icon
                            size={18}
                            strokeWidth={isActive ? 2.1 : 1.85}
                            aria-hidden="true"
                            className="shrink-0"
                          />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </nav>

      {/* Fixed tooltip portal replacement — escapes overflow-y-auto clipping */}
      {collapsed && tooltip && (
        <div
          id={tooltipId}
          role="tooltip"
          style={{
            top: tooltip.top,
            left: tooltip.left,
            transform: "translateY(-50%)",
          }}
          className="pointer-events-none fixed z-50 whitespace-nowrap rounded-md bg-[#142338] px-2.5 py-1.5 text-[12px] font-medium text-white shadow-md"
        >
          {tooltip.label}
        </div>
      )}
    </>
  );
}

export interface SidebarProfileButtonProps {
  collapsed: boolean;
  name?: string;
  roleLabel?: string;
  initials?: string;
  onClick: () => void;
  className?: string;
}

/**
 * Reusable profile trigger displayed at the bottom of the desktop sidebar.
 * Shows full avatar + name + role when expanded, and centered avatar with
 * tooltip when collapsed.
 */
export function SidebarProfileButton({
  collapsed,
  name = "Shop Owner",
  roleLabel = "Owner",
  initials = "SO",
  onClick,
}: SidebarProfileButtonProps): ReactNode {
  const tipId = useId();
  const [hovered, setHovered] = useState<{ top: number; left: number } | null>(
    null,
  );

  useEffect(() => {
    setHovered(null);
  }, [collapsed]);

  function openTip(el: HTMLElement) {
    if (!collapsed) return;
    const rect = el.getBoundingClientRect();
    const asideRight =
      el.closest("aside")?.getBoundingClientRect().right ?? rect.right;
    setHovered({ top: rect.top + rect.height / 2, left: asideRight + 10 });
  }

  return (
    <>
      <button
        type="button"
        aria-label={
          collapsed
            ? `${name} (${roleLabel}) — Open profile`
            : `Open profile for ${name}`
        }
        aria-describedby={collapsed && hovered ? tipId : undefined}
        onClick={onClick}
        onMouseEnter={(e) => openTip(e.currentTarget)}
        onMouseLeave={() => setHovered(null)}
        onFocus={(e) => openTip(e.currentTarget)}
        onBlur={() => setHovered(null)}
        className={[
          "ds-focus-ring flex min-h-touch items-center rounded-lg transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle",
          collapsed
            ? "mx-auto w-11 justify-center px-0"
            : "w-full gap-3 px-2 py-1.5 text-left",
        ].join(" ")}
      >
        <span
          aria-hidden="true"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brand-primary-border bg-brand-primary-soft text-[12px] font-bold tracking-[0.02em] text-fg-brand"
        >
          {initials}
        </span>
        {!collapsed && (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13.5px] font-semibold leading-4 text-fg-primary">
              {name}
            </span>
            <span className="mt-0.5 block truncate text-[12px] leading-4 text-fg-muted">
              {roleLabel}
            </span>
          </span>
        )}
      </button>

      {collapsed && hovered && (
        <div
          id={tipId}
          role="tooltip"
          style={{
            top: hovered.top,
            left: hovered.left,
            transform: "translateY(-50%)",
          }}
          className="pointer-events-none fixed z-50 whitespace-nowrap rounded-md bg-[#142338] px-2.5 py-1.5 text-[12px] font-medium text-white shadow-md"
        >
          {name} · {roleLabel}
        </div>
      )}
    </>
  );
}
