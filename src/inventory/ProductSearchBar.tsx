import { SearchInput } from "../design-system/components";

export interface ProductSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

/**
 * Prominent reusable inventory search bar reusing Phase 01 SearchInput
 * (search icon inside, clear button when text is entered, 44px touch height).
 */
export function ProductSearchBar({
  value,
  onChange,
  placeholder = "Search products or SKU",
  className,
}: ProductSearchBarProps) {
  return (
    <div
      className={["min-w-0 flex-1", className ?? ""].filter(Boolean).join(" ")}
    >
      <SearchInput
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        aria-label={placeholder}
        data-testid="inventory-search-input"
      />
    </div>
  );
}
