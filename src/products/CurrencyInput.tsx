import { AlertCircle, AlertTriangle } from "lucide-react";
import { useId } from "react";

export interface CurrencyInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  placeholder: string;
  helperText: string;
  error?: string;
  warning?: string;
  testId?: string;
  id?: string;
}

/**
 * Mobile-first INR decimal input with ₹ prefix, 16px readable text, and
 * non-blocking cost warnings. Keeps empty inputs empty (never coerced to 0).
 */
export function CurrencyInput({
  label,
  value,
  onChange,
  onBlur,
  placeholder,
  helperText,
  error,
  warning,
  testId,
  id,
}: CurrencyInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const noteId = `${inputId}-note`;

  return (
    <div className="flex w-full flex-col gap-1.5">
      <label
        htmlFor={inputId}
        className="text-[13px] font-semibold leading-[18px] text-fg-primary"
      >
        {label}
      </label>

      <div
        className={[
          "flex min-h-touch w-full items-center gap-2 rounded-md border bg-surface px-3 transition-colors duration-150",
          error
            ? "border-error-solid focus-within:border-error-solid focus-within:shadow-[var(--ds-focus-ring-error)]"
            : warning
              ? "border-warning-solid focus-within:border-warning-solid focus-within:shadow-[var(--ds-focus-ring)]"
              : "border-edge-default focus-within:border-edge-focus focus-within:shadow-[var(--ds-focus-ring)]",
        ].join(" ")}
      >
        <span
          aria-hidden="true"
          className="shrink-0 select-none text-[16px] font-semibold text-fg-secondary"
        >
          ₹
        </span>
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          value={value}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={noteId}
          data-testid={testId}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          className="ds-numeric min-h-touch w-full min-w-0 bg-transparent text-[16px] leading-[22px] text-fg-primary placeholder:text-fg-muted focus:outline-none"
        />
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
      ) : warning ? (
        <p
          id={noteId}
          role="status"
          data-testid={testId ? `${testId}-warning` : undefined}
          className="flex items-start gap-1 text-[12px] font-medium leading-4 text-warning-text"
        >
          <AlertTriangle
            size={14}
            strokeWidth={2}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />
          <span>{warning}</span>
        </p>
      ) : (
        <p id={noteId} className="text-[12px] leading-4 text-fg-muted">
          {helperText}
        </p>
      )}
    </div>
  );
}
