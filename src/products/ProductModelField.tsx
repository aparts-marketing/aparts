import { useId } from "react";

export interface ProductModelFieldProps {
  value: string;
  onChange: (value: string) => void;
  id?: string;
}

/**
 * Optional spare-part Model Number field preserving meaningful casing,
 * hyphens, dots, slashes, and technical characters without auto-correction.
 * Kept strictly separate from compatible appliance models.
 */
export function ProductModelField({
  value,
  onChange,
  id,
}: ProductModelFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;

  return (
    <div className="flex w-full flex-col gap-1.5">
      <label
        htmlFor={inputId}
        className="text-[13px] font-semibold leading-[18px] text-fg-primary"
      >
        Model Number
      </label>

      <div className="flex min-h-touch w-full items-center rounded-md border border-edge-default bg-surface px-3 transition-colors duration-150 focus-within:border-edge-focus focus-within:shadow-[var(--ds-focus-ring)]">
        <input
          id={inputId}
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          value={value}
          placeholder="Enter product model number"
          data-testid="spec-model-input"
          onChange={(e) => onChange(e.target.value)}
          className="min-h-touch w-full min-w-0 bg-transparent text-[16px] leading-[22px] text-fg-primary placeholder:text-fg-muted focus:outline-none"
        />
      </div>

      <p className="text-[12px] leading-4 text-fg-muted">
        Part’s own model code (e.g. DC62-00233D, FR-220V).
      </p>
    </div>
  );
}
