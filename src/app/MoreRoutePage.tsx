import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  getMenuSectionsForRole,
  MenuSection,
  type MenuItemConfig,
  type UserRole,
} from "../more";
import { saveCurrentScrollPosition } from "./useScrollRestoration";

export interface MoreRoutePageProps {
  role?: UserRole;
  version?: string;
}

/**
 * Route-connected More menu screen reusing Phase 03.4 MenuSection and
 * centralized menuConfig. Saves scroll position before navigating to any
 * secondary route and marks history state so Back returns cleanly to /more.
 */
export function MoreRoutePage({
  role = "owner",
  version = "0.1.0",
}: MoreRoutePageProps) {
  const navigate = useNavigate();
  const sections = useMemo(() => getMenuSectionsForRole(role), [role]);

  function handleSelect(item: MenuItemConfig) {
    saveCurrentScrollPosition("/more");
    navigate(item.path, { state: { fromMore: true } });
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div className="lg:hidden">
        <h1
          data-testid="page-heading"
          className="text-[24px] font-bold leading-[30px] tracking-[-0.025em] text-fg-primary"
        >
          More
        </h1>
      </div>

      <div className="flex flex-col gap-5">
        {sections.map((section) => (
          <MenuSection
            key={section.id}
            section={section}
            onSelectItem={handleSelect}
          />
        ))}
      </div>

      <footer className="flex flex-col items-center gap-0.5 pt-2 pb-1 text-center">
        <span className="text-[13px] font-semibold text-fg-secondary">
          APARTS Marketing
        </span>
        <span className="ds-numeric text-[12px] text-fg-muted">
          {version ? "Version " + version : "Cloud"}
        </span>
      </footer>
    </div>
  );
}
