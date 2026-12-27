import { ChevronRight } from "lucide-react";
import type { MenuIconTone, MenuItemConfig } from "./menuConfig";

const iconToneClasses: Record<MenuIconTone, string> = {
  brand: "bg-brand-primary-soft text-fg-brand",
  neutral: "bg-secondary-soft text-fg-secondary",
  info: "bg-info-soft text-info-text",
  warning: "bg-warning-soft text-warning-text",
};

export interface MenuItemProps {
  item: MenuItemConfig;
  onSelect: (item: MenuItemConfig) => void;
}

/**
 * Full-width tappable menu row (~56px height) with a tinted leading icon,
 * label, and trailing chevron.
 */
export function MenuItem({ item, onSelect }: MenuItemProps) {
  const Icon = item.icon;

  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      className="ds-focus-ring flex min-h-[56px] w-full items-center gap-3.5 px-4 py-2 text-left transition-colors duration-100 hover:bg-surface-subtle active:bg-bg-subtle"
    >
      <span
        aria-hidden="true"
        className={[
          "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
          iconToneClasses[item.tone],
        ].join(" ")}
      >
        <Icon size={19} strokeWidth={1.85} />
      </span>

      <span className="min-w-0 flex-1 truncate text-[15px] font-medium leading-5 text-fg-primary">
        {item.label}
      </span>

      <ChevronRight
        size={18}
        strokeWidth={1.9}
        aria-hidden="true"
        className="shrink-0 text-fg-muted"
      />
    </button>
  );
}
