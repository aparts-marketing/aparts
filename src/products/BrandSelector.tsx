import { SearchableOptionField } from "./SearchableOptionField";

export interface BrandSelectorProps {
  options: readonly string[];
  value: string;
  onChange: (brand: string) => void;
}

/**
 * Optional searchable Brand selector supporting temporary new brand entry.
 * New brands stay in form state until successful product submission.
 */
export function BrandSelector({
  options,
  value,
  onChange,
}: BrandSelectorProps) {
  return (
    <SearchableOptionField
      label="Brand"
      placeholder="Select brand"
      searchPlaceholder="Search or type a new brand"
      options={options}
      value={value}
      allowCustom
      customLabelPrefix="Add brand"
      testId="spec-brand"
      onChange={onChange}
    />
  );
}
