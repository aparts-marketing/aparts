import { AlertCircle, Search, X } from "lucide-react";
import { useId, useMemo, useState } from "react";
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
 * text, textarea, number, decimal, dropdown, multiselect, boolean, or measurement.
 *
 * Reused both inside Add Product and inside the Custom Field Live Preview.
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
  const helperId = `${inputId}-help`;
  const testId = `spec-field-${definition.id}`;
  const [multiSearch, setMultiSearch] = useState("");

  const activeOptions = useMemo(() => {
    if (optionsOverride) return [...optionsOverride];
    if (definition.optionItems) {
      return definition.optionItems
        .filter((o) => !o.archived)
        .map((o) => o.label);
    }
    return [...(definition.options ?? [])];
  }, [definition.optionItems, definition.options, optionsOverride]);

  const archivedLabelSet = useMemo(() => {
    const set = new Set<string>();
    if (definition.optionItems) {
      for (const item of definition.optionItems) {
        if (item.archived) set.add(item.label.trim().toLowerCase());
      }
    }
    return set;
  }, [definition.optionItems]);

  if (definition.type === "measurement") {
    const units =
      definition.units && definition.units.length > 0
        ? definition.units
        : definition.unit
          ? [definition.unit]
          : [];
    const mv: MeasurementValue =
      value && typeof value === "object" && !Array.isArray(value)
        ? value
        : { value: "", unit: units[0] ?? "" };

    return (
      <MeasurementInput
        label={definition.label}
        value={mv}
        units={units}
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
      strVal && !activeOptions.includes(strVal)
        ? [...activeOptions, strVal]
        : activeOptions;

    return (
      <div className="flex w-full flex-col gap-1">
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
        {strVal && archivedLabelSet.has(strVal.trim().toLowerCase()) && (
          <p className="text-[11px] font-medium text-warning-text">
            Previously saved archived option retained.
          </p>
        )}
        {definition.helperText && (
          <p id={helperId} className="text-[12px] leading-4 text-fg-muted">
            {definition.helperText}
          </p>
        )}
      </div>
    );
  }

  if (definition.type === "multiselect") {
    const selected = Array.isArray(value) ? value : [];
    const mergedOptions = [...activeOptions];
    for (const sel of selected) {
      if (!mergedOptions.includes(sel)) mergedOptions.push(sel);
    }
    const showSearch = mergedOptions.length >= 6;
    const normalizedQuery = multiSearch.trim().toLowerCase();
    const visibleOptions = normalizedQuery
      ? mergedOptions.filter((opt) =>
          opt.toLowerCase().includes(normalizedQuery),
        )
      : mergedOptions;

    const toggle = (opt: string) => {
      if (selected.includes(opt)) {
        onChange(selected.filter((item) => item !== opt));
      } else {
        onChange([...selected, opt]);
      }
    };

    return (
      <fieldset
        data-testid={testId}
        className="flex w-full flex-col gap-1.5 sm:col-span-2"
      >
        <legend className="text-[13px] font-semibold leading-[18px] text-fg-primary">
          {definition.label}
        </legend>
        {showSearch && (
          <div className="relative">
            <Search
              size={15}
              strokeWidth={1.9}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-muted"
            />
            <input
              type="text"
              value={multiSearch}
              onChange={(e) => setMultiSearch(e.target.value)}
              placeholder={`Search ${definition.label.toLowerCase()}...`}
              aria-label={`Search ${definition.label}`}
              className="ds-focus-ring min-h-[40px] w-full rounded-md border border-edge-default bg-surface py-1.5 pr-8 pl-9 text-[14px] text-fg-primary placeholder:text-fg-muted"
            />
            {multiSearch && (
              <button
                type="button"
                aria-label="Clear option search"
                onClick={() => setMultiSearch("")}
                className="ds-focus-ring absolute top-1/2 right-1.5 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
              >
                <X size={14} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-2 pt-0.5">
          {visibleOptions.length === 0 ? (
            <p className="text-[12px] text-fg-muted">
              {mergedOptions.length === 0
                ? "No options configured yet."
                : "No matching options."}
            </p>
          ) : (
            visibleOptions.map((opt) => {
              const active = selected.includes(opt);
              const isArchived = archivedLabelSet.has(opt.trim().toLowerCase());
              return (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggle(opt)}
                  className={[
                    "ds-focus-ring inline-flex min-h-touch items-center gap-1 rounded-full border px-3.5 text-[14px] font-medium transition-colors",
                    active
                      ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                      : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
                  ].join(" ")}
                >
                  <span>{opt}</span>
                  {isArchived && (
                    <span className="text-[11px] font-normal text-fg-muted">
                      (Archived)
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
        {definition.helperText && (
          <p id={helperId} className="text-[12px] leading-4 text-fg-muted">
            {definition.helperText}
          </p>
        )}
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
                data-testid={`${testId}-${choice.label.toLowerCase()}`}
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
        {definition.helperText && (
          <p id={helperId} className="text-[12px] leading-4 text-fg-muted">
            {definition.helperText}
          </p>
        )}
      </fieldset>
    );
  }

  if (definition.type === "textarea") {
    const textVal = typeof value === "string" ? value : "";
    return (
      <div className="flex w-full flex-col gap-1.5 sm:col-span-2">
        <label
          htmlFor={inputId}
          className="text-[13px] font-semibold leading-[18px] text-fg-primary"
        >
          {definition.label}
        </label>
        <textarea
          id={inputId}
          rows={3}
          value={textVal}
          placeholder={
            definition.placeholder ?? `Enter ${definition.label.toLowerCase()}`
          }
          aria-invalid={error ? true : undefined}
          aria-describedby={
            error ? errorId : definition.helperText ? helperId : undefined
          }
          data-testid={testId}
          onChange={(e) => onChange(e.target.value)}
          className={[
            "min-h-[84px] w-full resize-y rounded-md border bg-surface px-3 py-2.5 text-[16px] leading-[22px] text-fg-primary placeholder:text-fg-muted focus:outline-none",
            error
              ? "border-error-solid focus:border-error-solid focus:shadow-[var(--ds-focus-ring-error)]"
              : "border-edge-default focus:border-edge-focus focus:shadow-[var(--ds-focus-ring)]",
          ].join(" ")}
        />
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
            <p id={helperId} className="text-[12px] leading-4 text-fg-muted">
              {definition.helperText}
            </p>
          )
        )}
      </div>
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
  const unitSuffix =
    (definition.type === "number" || definition.type === "decimal") &&
    definition.unit
      ? definition.unit
      : "";

  return (
    <div className="flex w-full flex-col gap-1.5">
      <label
        htmlFor={inputId}
        className="text-[13px] font-semibold leading-[18px] text-fg-primary"
      >
        {definition.label}
      </label>

      <div className="flex w-full items-stretch gap-2">
        <div
          className={[
            "flex min-h-touch flex-1 items-center rounded-md border bg-surface px-3 transition-colors duration-150",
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
              definition.placeholder ??
              `Enter ${definition.label.toLowerCase()}`
            }
            aria-invalid={error ? true : undefined}
            aria-describedby={
              error ? errorId : definition.helperText ? helperId : undefined
            }
            data-testid={testId}
            onChange={(e) => onChange(e.target.value)}
            className={[
              "min-h-touch w-full min-w-0 bg-transparent text-[16px] leading-[22px] text-fg-primary placeholder:text-fg-muted focus:outline-none",
              definition.type !== "text" ? "ds-numeric" : "",
            ].join(" ")}
          />
        </div>

        {unitSuffix && (
          <span
            data-testid={`${testId}-unit-suffix`}
            className="inline-flex min-h-touch min-w-[48px] shrink-0 items-center justify-center rounded-md border border-edge-subtle bg-surface-subtle px-2.5 text-[14px] font-semibold text-fg-secondary"
          >
            {unitSuffix}
          </span>
        )}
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
          <p id={helperId} className="text-[12px] leading-4 text-fg-muted">
            {definition.helperText}
          </p>
        )
      )}
    </div>
  );
}
