import { AlertCircle } from "lucide-react";
import { useId } from "react";
import type {
  AttributeFieldDefinition,
  CustomAttributeValue,
  MeasurementValue,
} from "./CategoryAttributeConfig";
import { MeasurementInput } from "./MeasurementInput";
import { SearchableOptionField } from "./SearchableOptionField";

export interface DynamicAttributeFieldProps {
  definition: AttributeFieldDefinition;
  value: CustomAttributeValue | undefined;
  error?: string;
  optionsOverride?: readonly string[];
  onChange: (next: CustomAttributeValue) => void;
}

/**
 * Renders an individual data-driven attribute field according to its schema type:
 * text, number, decimal, dropdown, multiselect, boolean, or measurement.
 */
export function DynamicAttributeField({
  definition,
  value,
  error,
  optionsOverride,
  onChange,
}: DynamicAttributeFieldProps) {
  const inputId = useId();
  const errorId = `${inputId}-err`;
  const testId = `spec-field-${definition.id}`;
  const options = optionsOverride ?? definition.options ?? [];

  if (definition.type === "measurement") {
    const mv: MeasurementValue =
      value && typeof value === "object" && !Array.isArray(value)
        ? value
        : { value: "", unit: definition.units?.[0] ?? "" };

    return (
      <MeasurementInput
        label={definition.label}
        value={mv}
        units={definition.units ?? []}
        allowFractions={definition.allowFractions}
        placeholder={definition.placeholder}
        helperText={definition.helperText}
        error={error}
        testId={testId}
        onChange={(next) => onChange(next)}
      />
    );
  }

  if (definition.type === "dropdown") {
    const strVal = typeof value === "string" ? value : "";
    const mergedOptions =
      strVal && !options.includes(strVal) ? [...options, strVal] : options;

    return (
      <SearchableOptionField
        label={definition.label}
        placeholder={
          definition.placeholder ?? `Select ${definition.label.toLowerCase()}`
        }
        searchPlaceholder={`Search ${definition.label.toLowerCase()}`}
        options={mergedOptions}
        value={strVal}
        allowCustom={definition.allowCustomOption}
        customLabelPrefix="Use"
        testId={testId}
        onChange={(next) => onChange(next)}
      />
    );
  }

  if (definition.type === "multiselect") {
    const selected = Array.isArray(value) ? value : [];
    const toggle = (opt: string) => {
      if (selected.includes(opt)) {
        onChange(selected.filter((item) => item !== opt));
      } else {
        onChange([...selected, opt]);
      }
    };

    return (
      <fieldset data-testid={testId} className="flex w-full flex-col gap-1.5">
        <legend className="text-[13px] font-semibold leading-[18px] text-fg-primary">
          {definition.label}
        </legend>
        <div className="flex flex-wrap gap-2 pt-0.5">
          {options.map((opt) => {
            const active = selected.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                aria-pressed={active}
                onClick={() => toggle(opt)}
                className={[
                  "ds-focus-ring inline-flex min-h-touch items-center rounded-full border px-3.5 text-[14px] font-medium transition-colors",
                  active
                    ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                    : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
                ].join(" ")}
              >
                {opt}
              </button>
            );
          })}
        </div>
      </fieldset>
    );
  }

  if (definition.type === "boolean") {
    const boolVal = typeof value === "boolean" ? value : undefined;

    return (
      <fieldset data-testid={testId} className="flex w-full flex-col gap-1.5">
        <legend className="text-[13px] font-semibold leading-[18px] text-fg-primary">
          {definition.label}
        </legend>
        <div className="flex flex-wrap gap-2 pt-0.5">
          {[
            { label: "Yes", val: true },
            { label: "No", val: false },
          ].map((choice) => {
            const active = boolVal === choice.val;
            return (
              <button
                key={choice.label}
                type="button"
                aria-pressed={active}
                onClick={() => onChange(active ? "" : choice.val)}
                className={[
                  "ds-focus-ring inline-flex min-h-touch min-w-[76px] items-center justify-center rounded-md border px-4 text-[14px] font-semibold transition-colors",
                  active
                    ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                    : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
                ].join(" ")}
              >
                {choice.label}
              </button>
            );
          })}
        </div>
      </fieldset>
    );
  }

  // Default: text, number, decimal
  const textVal = typeof value === "string" ? value : "";
  const inputMode =
    definition.type === "number"
      ? "numeric"
      : definition.type === "decimal"
        ? "decimal"
        : "text";

  return (
    <div className="flex w-full flex-col gap-1.5">
      <label
        htmlFor={inputId}
        className="text-[13px] font-semibold leading-[18px] text-fg-primary"
      >
        {definition.label}
      </label>

      <div
        className={[
          "flex min-h-touch w-full items-center rounded-md border bg-surface px-3 transition-colors duration-150",
          error
            ? "border-error-solid focus-within:border-error-solid focus-within:shadow-[var(--ds-focus-ring-error)]"
            : "border-edge-default focus-within:border-edge-focus focus-within:shadow-[var(--ds-focus-ring)]",
        ].join(" ")}
      >
        <input
          id={inputId}
          type="text"
          inputMode={inputMode}
          autoComplete="off"
          spellCheck={false}
          value={textVal}
          placeholder={
            definition.placeholder ?? `Enter ${definition.label.toLowerCase()}`
          }
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          data-testid={testId}
          onChange={(e) => onChange(e.target.value)}
          className={[
            "min-h-touch w-full min-w-0 bg-transparent text-[16px] leading-[22px] text-fg-primary placeholder:text-fg-muted focus:outline-none",
            definition.type !== "text" ? "ds-numeric" : "",
          ].join(" ")}
        />
      </div>

      {error ? (
        <p
          id={errorId}
          role="alert"
          data-testid={`${testId}-error`}
          className="flex items-start gap-1 text-[12px] font-medium leading-4 text-error-text"
        >
          <AlertCircle
            size={14}
            strokeWidth={2}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />
          <span>{error}</span>
        </p>
      ) : (
        definition.helperText && (
          <p className="text-[12px] leading-4 text-fg-muted">
            {definition.helperText}
          </p>
        )
      )}
    </div>
  );
}
