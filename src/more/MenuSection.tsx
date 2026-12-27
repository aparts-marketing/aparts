import type { MenuItemConfig, MenuSectionConfig } from "./menuConfig";
import { MenuItem } from "./MenuItem";

export interface MenuSectionProps {
  section: MenuSectionConfig;
  onSelectItem: (item: MenuItemConfig) => void;
}

/**
 * Grouped white card containing related MenuItem rows separated by thin
 * dividers, headed by a clear uppercase section title.
 */
export function MenuSection({ section, onSelectItem }: MenuSectionProps) {
  const headingId = `more-section-${section.id}`;

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2
        id={headingId}
        className="px-1 text-[12px] font-semibold uppercase leading-4 tracking-[0.05em] text-fg-muted"
      >
        {section.title}
      </h2>

      <div className="overflow-hidden rounded-lg border border-edge-subtle bg-surface shadow-xs divide-y divide-edge-subtle">
        {section.items.map((item) => (
          <MenuItem key={item.id} item={item} onSelect={onSelectItem} />
        ))}
      </div>
    </section>
  );
}
