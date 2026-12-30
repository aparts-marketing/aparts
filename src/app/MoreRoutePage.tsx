import { Search } from "lucide-react";
import { useMemo, useState } from "react";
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

  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const visible = sections
    .map((section) => ({
      ...section,
      items: section.items.filter(
        (item) =>
          section.title.toLowerCase().includes(term) ||
          item.label.toLowerCase().includes(term),
      ),
    }))
    .filter((section) => section.items.length);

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

      {import.meta.env.VITE_AUTH_MODE === "supabase" ? (
        <>
          <label className="flex items-center gap-3 rounded-xl border border-edge-subtle bg-white px-3 focus-within:ring-2 focus-within:ring-teal-600">
            <Search aria-hidden size={19} className="text-fg-muted" />
            <input
              type="search"
              aria-label="Search menu"
              placeholder="Search menu"
              className="min-h-12 min-w-0 flex-1 text-base outline-none"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {!visible.length && (
            <div role="status" className="text-center">
              No matching pages.
              <button
                className="block mx-auto min-h-11 font-semibold text-fg-brand"
                onClick={() => setQuery("")}
              >
                Clear search
              </button>
            </div>
          )}
          {visible.map((section) => (
            <section key={section.id} aria-labelledby={section.id}>
              <h2
                id={section.id}
                className="mb-2 text-sm font-semibold text-fg-secondary"
              >
                {section.title}
              </h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 max-sm:[&>button:last-child:nth-child(odd)]:col-span-2">
                {section.items.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleSelect(item)}
                    className="ds-focus-ring flex min-h-16 items-center gap-2 rounded-xl border border-edge-subtle bg-white p-2.5 text-left text-sm font-semibold leading-tight shadow-xs hover:bg-teal-50 active:bg-teal-100"
                  >
                    <item.icon
                      aria-hidden
                      size={19}
                      className="shrink-0 text-fg-brand"
                    />
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </>
      ) : (
        <div className="flex flex-col gap-5">
          {sections.map((section) => (
            <MenuSection
              key={section.id}
              section={section}
              onSelectItem={handleSelect}
            />
          ))}
        </div>
      )}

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
