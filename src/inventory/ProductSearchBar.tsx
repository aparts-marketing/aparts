import { useRef } from "react";
import { SearchInput } from "../design-system/components";

export interface ProductSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  onSubmit?: (value: string) => void;
  onEscape?: () => void;
  placeholder?: string;
  className?: string;
}

/**
 * Prominent reusable inventory search bar (Phase 06.1–06.2):
 * - Placeholder: "Search by name, SKU or keyword"
 * - 16px input text, >=44px height, clear button restoring focus on tap
 * - Disables autocapitalize, autocorrect, and spellcheck
 * - Mobile search keyboard with enterKeyHint="search"; Enter dismisses keyboard
 *   while retaining search results and submitting the meaningful query
 */
export function ProductSearchBar({
  value,
  onChange,
  onFocus,
  onBlur,
  onSubmit,
  onEscape,
  placeholder = "Search by name, SKU or keyword",
  className,
}: ProductSearchBarProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div
      className={["min-w-0 flex-1", className ?? ""].filter(Boolean).join(" ")}
    >
      <SearchInput
        inputRef={inputRef}
        value={value}
        onChange={onChange}
        onFocus={onFocus}
        onBlur={onBlur}
        onClear={() => {
          requestAnimationFrame(() => inputRef.current?.focus());
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        data-testid="inventory-search-input"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        inputClassName="text-[16px]"
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onSubmit?.(value);
            e.currentTarget.blur();
          } else if (e.key === "Escape") {
            onEscape?.();
            e.currentTarget.blur();
          }
        }}
      />
    </div>
  );
}
