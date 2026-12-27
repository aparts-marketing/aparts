import { useEffect, useMemo, useRef, useState } from "react";
import {
  getMenuSectionsForRole,
  type MenuItemConfig,
  type UserRole,
} from "./menuConfig";
import { FeaturePlaceholder } from "./FeaturePlaceholder";
import { MenuSection } from "./MenuSection";

export interface MorePageProps {
  /** Sample active role used to filter menu items (defaults to "owner"). */
  role?: UserRole;
  /** Optional version label displayed in the subtle footer. */
  version?: string;
}

/**
 * Dedicated More menu screen with vertically grouped white cards, role-aware
 * centralized configuration, temporary placeholder sub-views, and scroll
 * position preservation when returning from any placeholder page.
 */
export function MorePage({ role = "owner", version = "0.1.0" }: MorePageProps) {
  const [selectedItem, setSelectedItem] = useState<MenuItemConfig | null>(null);
  const savedScrollY = useRef<number>(0);
  const restorePending = useRef<boolean>(false);

  const sections = useMemo(() => getMenuSectionsForRole(role), [role]);

  useEffect(() => {
    if (selectedItem) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }

    if (restorePending.current) {
      restorePending.current = false;
      const target = savedScrollY.current;
      requestAnimationFrame(() => {
        window.scrollTo({ top: target, behavior: "instant" });
      });
    }
  }, [selectedItem]);

  function handleSelect(item: MenuItemConfig) {
    savedScrollY.current = window.scrollY;
    setSelectedItem(item);
  }

  function handleBack() {
    restorePending.current = true;
    setSelectedItem(null);
  }

  if (selectedItem) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <FeaturePlaceholder item={selectedItem} onBack={handleBack} />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      {/* Page title on mobile/tablet (desktop AppHeader displays "More") */}
      <div className="lg:hidden">
        <h1 className="text-[24px] font-bold leading-[30px] tracking-[-0.025em] text-fg-primary">
          More
        </h1>
      </div>

      {/* Grouped menu sections */}
      <div className="flex flex-col gap-5">
        {sections.map((section) => (
          <MenuSection
            key={section.id}
            section={section}
            onSelectItem={handleSelect}
          />
        ))}
      </div>

      {/* Subtle centered page footer */}
      <footer className="flex flex-col items-center gap-0.5 pt-2 pb-1 text-center">
        <span className="text-[13px] font-semibold text-fg-secondary">
          APARTS Marketing
        </span>
        <span className="ds-numeric text-[12px] text-fg-muted">
          Version {version}
        </span>
      </footer>
    </div>
  );
}
