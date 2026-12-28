import { SearchInput } from "../../design-system";

export interface CustomerSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

/**
 * Reusable customer search bar reusing APARTS SearchInput.
 * Searches name, shop, contact person, phone (normalized / +91 / last 4 digits),
 * location, and customer reference (CUS-0001).
 */
export function CustomerSearch({
  value,
  onChange,
  placeholder = "Search name, phone, location or ID",
  className,
}: CustomerSearchProps) {
  return (
    <SearchInput
      data-testid="customer-search-input"
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint="search"
      className={className}
    />
  );
}
