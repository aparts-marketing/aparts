import { AlertCircle, ChevronDown } from "lucide-react";
import { useId } from "react";
import type { MeasurementValue } from "./CategoryAttributeConfig";

export interface MeasurementInputProps {
  label: string;
  value: MeasurementValue;
  units: readonly string[];
  allowFractions?: boolean;
  placeholder?: string;
  helperText?: string;
  error?: string;
  testId?: string;
  onChange: (next: MeasurementValue) => void;
}

/**
 * Reusable measurement input combining a 16px numeric/fractional value box
 * and an optional unit selector (e.g. Capacity [5] [L]).
 * Never rounds technical measurements silently.
 */
export function MeasurementInput({
  label,
  value,
  units,
  allowFractions = false,
  placeholder = "Enter value",
  helperText,
  error,
  testId,
  onChange,
}: MeasurementInputProps) {
  const inputId = useId();
  const unitId = useId();
  const noteId = `${inputId}-note`;
  const hasMultipleUnits = units.length > 1;
  const activeUnit = value.unit || units[0] || "";

  return (
    <div className="flex w-full flex-col gap-1.5">
      <label
        htmlFor={inputId}
        className="text-[13px] font-semibold leading-[18px] text-fg-primary"
      >
        {label}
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
            inputMode={allowFractions ? "text" : "decimal"}
            autoComplete="off"
            spellCheck={false}
            value={value.value}
            placeholder={placeholder}
            aria-invalid={error ? true : undefined}
            aria-describedby={error || helperText ? noteId : undefined}
            data-testid={testId ? `${testId}-value` : undefined}
            onChange={(e) =>
              onChange({ value: e.target.value, unit: activeUnit })
            }
            className="ds-numeric min-h-touch w-full min-w-0 bg-transparent text-[16px] leading-[22px] text-fg-primary placeholder:text-fg-muted focus:outline-none"
          />
        </div>

        {hasMultipleUnits ? (
          <div className="relative w-[96px] shrink-0 sm:w-[108px]">
            <select
              id={unitId}
              aria-label={`${label} unit`}
              data-testid={testId ? `${testId}-unit` : undefined}
              value={activeUnit}
              onChange={(e) =>
                onChange({ value: value.value, unit: e.target.value })
              }
              className="ds-focus-ring min-h-touch w-full appearance-none rounded-md border border-edge-default bg-surface pl-2.5 pr-7 text-[15px] font-medium text-fg-primary transition-colors duration-150 focus:border-edge-focus focus:outline-none"
            >
              {units.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
            <ChevronDown
              size={16}
              strokeWidth={2}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-fg-muted"
            />
          </div>
        ) : (
          activeUnit && (
            <span className="inline-flex min-h-touch min-w-[48px] shrink-0 items-center justify-center rounded-md border border-edge-subtle bg-surface-subtle px-2.5 text-[14px] font-semibold text-fg-secondary">
              {activeUnit}
            </span>
          )
        )}
      </div>

      {error ? (
        <p
          id={noteId}
          role="alert"
          data-testid={testId ? `${testId}-error` : undefined}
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
        helperText && (
          <p id={noteId} className="text-[12px] leading-4 text-fg-muted">
            {helperText}
          </p>
        )
      )}
    </div>
  );
}
