import type { ReactNode } from "react";

export function SettingsToggleRow({
  label,
  description,
  checked,
  disabled = false,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex min-h-[54px] items-center justify-between gap-3 px-3.5 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-fg-primary">{label}</p>
        {description && (
          <p className="text-[11px] leading-4 text-fg-muted">{description}</p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="ds-focus-ring inline-flex h-11 w-14 shrink-0 items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-55"
      >
        <span
          className={[
            "relative inline-flex h-7 w-12 items-center rounded-full transition-colors",
            checked ? "bg-brand-primary" : "bg-edge-default",
          ].join(" ")}
        >
          <span
            className={[
              "inline-block h-5 w-5 rounded-full bg-white shadow transition-transform",
              checked ? "translate-x-6" : "translate-x-1",
            ].join(" ")}
          />
        </span>
      </button>
    </div>
  );
}

export function SettingsField({
  label,
  error,
  hint,
  required = false,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[12px] font-semibold text-fg-secondary">
        {label}
        {required && <span className="ml-0.5 text-error-solid">*</span>}
      </span>
      {children}
      {error ? (
        <span className="text-[11px] font-medium text-error-text">{error}</span>
      ) : hint ? (
        <span className="text-[11px] text-fg-muted">{hint}</span>
      ) : null}
    </label>
  );
}

export function SettingsInput({
  value,
  onChange,
  placeholder,
  type = "text",
  inputMode,
  hasError = false,
  disabled = false,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  type?: string;
  inputMode?: "text" | "tel" | "email" | "numeric";
  hasError?: boolean;
  disabled?: boolean;
}) {
  return (
    <input
      type={type}
      inputMode={inputMode}
      value={value}
      disabled={disabled}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={[
        "ds-focus-ring min-h-touch w-full rounded-md border bg-surface px-3 text-[15px] text-fg-primary placeholder:text-fg-muted disabled:bg-surface-subtle",
        hasError ? "border-error-border" : "border-edge-default",
      ].join(" ")}
    />
  );
}

export function SettingsSelect<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (val: T) => void;
  options: ReadonlyArray<{ value: T; label: string }>;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-2.5 text-[14px] text-fg-primary"
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}
