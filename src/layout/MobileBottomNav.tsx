import {
  ClipboardList,
  House,
  Menu,
  Package,
  ReceiptText,
  type LucideIcon,
} from "lucide-react";

export type NavItemId = "home" | "inventory" | "billing" | "sales" | "more";

export interface NavItemConfig {
  id: NavItemId;
  label: string;
  purpose: string;
  icon: LucideIcon;
  prominent?: boolean;
}

export const navItems: readonly NavItemConfig[] = [
  {
    id: "home",
    label: "Home",
    purpose: "Main home screen",
    icon: House,
  },
  {
    id: "inventory",
    label: "Inventory",
    purpose: "Products and stock management",
    icon: Package,
  },
  {
    id: "billing",
    label: "Billing",
    purpose: "Create a new bill",
    icon: ReceiptText,
    prominent: true,
  },
  {
    id: "sales",
    label: "Sales",
    purpose: "Sales and bill history",
    icon: ClipboardList,
  },
  {
    id: "more",
    label: "More",
    purpose: "Additional application features",
    icon: Menu,
  },
] as const;

export interface MobileBottomNavProps {
  stockOnly?: boolean;
  activeTab: NavItemId;
  onSelect: (tab: NavItemId) => void;
  className?: string;
}

/**
 * Reusable 5-item primary bottom navigation bar for mobile and tablet (< 1024px).
 * Displays Home, Inventory, prominent center Billing, Sales, and More with
 * clear active/inactive states, 44px+ touch targets, and subtle tap feedback.
 */
export function MobileBottomNav({
  stockOnly,
  activeTab,
  onSelect,
  className,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Primary navigation"
      className={[
        "grid h-[68px] w-full items-stretch",
        stockOnly ? "grid-cols-3" : "grid-cols-5",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {navItems
        .filter((item) => !stockOnly || !["sales", "billing"].includes(item.id))
        .map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeTab;

          if (item.prominent) {
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                aria-label={item.label}
                onClick={() => onSelect(item.id)}
                className={[
                  "ds-focus-ring relative flex min-h-touch w-full min-w-[44px] flex-col items-center justify-center gap-1 px-0.5 text-center transition-colors duration-100 active:bg-brand-primary-soft/60",
                  isActive ? "bg-brand-primary-soft/45" : "bg-transparent",
                ].join(" ")}
              >
                {/* Active indicator bar */}
                <span
                  aria-hidden="true"
                  className={[
                    "absolute top-0 left-1/2 h-[3px] w-[42px] -translate-x-1/2 rounded-b-full transition-colors duration-100",
                    isActive ? "bg-brand-primary" : "bg-transparent",
                  ].join(" ")}
                />

                {/* Prominent Billing icon tile — visibly distinct when selected */}
                <span
                  className={[
                    "inline-flex h-[32px] w-[42px] items-center justify-center rounded-[10px] text-fg-inverse transition-colors duration-100",
                    isActive
                      ? "bg-brand-primary-active ring-2 ring-brand-primary/35 ring-offset-1 ring-offset-surface"
                      : "bg-brand-primary",
                  ].join(" ")}
                >
                  <Icon size={22} strokeWidth={2} aria-hidden="true" />
                </span>

                <span
                  className={[
                    "whitespace-nowrap text-[11px] leading-[13px] min-[360px]:text-[11.5px]",
                    isActive
                      ? "font-bold text-fg-brand"
                      : "font-semibold text-fg-secondary",
                  ].join(" ")}
                >
                  {item.label}
                </span>
              </button>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? "page" : undefined}
              aria-label={item.label}
              onClick={() => onSelect(item.id)}
              className={[
                "ds-focus-ring relative flex min-h-touch w-full min-w-[44px] flex-col items-center justify-center gap-1 px-0.5 text-center transition-colors duration-100 active:bg-bg-subtle",
                isActive
                  ? "text-fg-brand"
                  : "text-fg-muted hover:text-fg-secondary",
              ].join(" ")}
            >
              {/* Active indicator bar */}
              <span
                aria-hidden="true"
                className={[
                  "absolute top-0 left-1/2 h-[3px] w-[42px] -translate-x-1/2 rounded-b-full transition-colors duration-100",
                  isActive ? "bg-brand-primary" : "bg-transparent",
                ].join(" ")}
              />

              {/* Subtle active pill aligned horizontally with the center Billing badge */}
              <span
                className={[
                  "inline-flex h-[32px] w-[42px] items-center justify-center rounded-[10px] transition-colors duration-100",
                  isActive ? "bg-brand-primary-soft" : "bg-transparent",
                ].join(" ")}
              >
                <Icon
                  size={22}
                  strokeWidth={isActive ? 2.1 : 1.85}
                  aria-hidden="true"
                />
              </span>

              <span
                className={[
                  "whitespace-nowrap text-[11px] leading-[13px] min-[360px]:text-[11.5px]",
                  isActive ? "font-semibold" : "font-medium",
                ].join(" ")}
              >
                {item.label}
              </span>
            </button>
          );
        })}
    </nav>
  );
}
