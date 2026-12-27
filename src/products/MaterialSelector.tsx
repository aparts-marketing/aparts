import { SearchableOptionField } from "./SearchableOptionField";

export interface MaterialSelectorProps {
  options: readonly string[];
  value: string;
  onChange: (material: string) => void;
}

/**
 * Optional searchable Material selector supporting additional custom values.
 */
export function MaterialSelector({
  options,
  value,
  onChange,
}: MaterialSelectorProps) {
  return (
    <SearchableOptionField
      label="Material"
      placeholder="Select material"
      searchPlaceholder="Search or type a material"
      options={options}
      value={value}
      allowCustom
      customLabelPrefix="Use material"
      testId="spec-material"
      onChange={onChange}
    />
  );
}
