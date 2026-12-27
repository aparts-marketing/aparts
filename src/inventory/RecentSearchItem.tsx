import { History, X } from "lucide-react";

export interface RecentSearchItemProps {
  query: string;
  onSelect: (query: string) => void;
  onRemove: (query: string) => void;
}

/**
 * Single row inside RecentSearchPanel (Phase 06.2).
 * Uses pointer/mouse down preventDefault so tapping a history item or remove
 * button never drops the action due to search input blur.
 */
export function RecentSearchItem({
  query,
  onSelect,
  onRemove,
}: RecentSearchItemProps) {
  return (
    <li
      data-testid="recent-search-item"
      className="flex min-w-0 items-center gap-1 border-b border-edge-subtle last:border-b-0"
    >
      <button
        type="button"
        data-testid="recent-search-select"
        onMouseDown={(e) => e.preventDefault()}
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => onSelect(query)}
        className="ds-focus-ring flex min-h-touch min-w-0 flex-1 items-center gap-2.5 px-3 py-2 text-left text-[14px] leading-5 text-fg-primary transition-colors duration-100 hover:bg-surface-hover active:bg-surface-pressed"
      >
        <History
          size={16}
          strokeWidth={1.9}
          className="shrink-0 text-fg-muted"
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1 truncate">{query}</span>
      </button>

      <button
        type="button"
        data-testid="recent-search-remove"
        aria-label={`Remove ${query} from recent searches`}
        onMouseDown={(e) => e.preventDefault()}
        onPointerDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.stopPropagation();
          onRemove(query);
        }}
        className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-muted transition-colors duration-100 hover:bg-surface-hover hover:text-fg-primary active:bg-surface-pressed"
      >
        <X size={16} strokeWidth={2} aria-hidden="true" />
      </button>
    </li>
  );
}
