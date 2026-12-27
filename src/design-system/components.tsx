import {
  useId,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { ChevronDown, Search, X } from "lucide-react";

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

/* ── Button ───────────────────────────────────────────────────────────────── */

export type ButtonVariant = "primary" | "secondary" | "outline";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  fullWidth?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
}

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-primary text-fg-inverse border border-brand-primary shadow-xs hover:bg-brand-primary-hover active:bg-brand-primary-active",
  secondary:
    "bg-secondary text-fg-inverse border border-secondary shadow-xs hover:bg-secondary-hover active:bg-secondary-active",
  outline:
    "bg-surface text-fg-primary border border-edge-default shadow-xs hover:bg-surface-subtle hover:border-edge-strong active:bg-bg-subtle",
};

export function Button({
  variant = "primary",
  fullWidth = false,
  leadingIcon,
  trailingIcon,
  className,
  disabled,
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={cx(
        "ds-focus-ring inline-flex min-h-touch min-w-touch items-center justify-center gap-2 rounded-md px-4 text-[14px] font-semibold leading-none whitespace-nowrap transition-colors duration-150",
        buttonVariants[variant],
        fullWidth && "w-full",
        disabled &&
          "cursor-not-allowed border-edge-default bg-surface-disabled text-fg-muted shadow-none hover:border-edge-default hover:bg-surface-disabled",
        className,
      )}
      {...props}
    >
      {leadingIcon && (
        <span className="inline-flex shrink-0 items-center justify-center [&>svg]:h-[18px] [&>svg]:w-[18px] [&>svg]:stroke-[1.9]">
          {leadingIcon}
        </span>
      )}
      <span>{children}</span>
      {trailingIcon && (
        <span className="inline-flex shrink-0 items-center justify-center [&>svg]:h-[18px] [&>svg]:w-[18px] [&>svg]:stroke-[1.9]">
          {trailingIcon}
        </span>
      )}
    </button>
  );
}

/* ── Text Input ───────────────────────────────────────────────────────────── */

export interface TextInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "prefix"
> {
  label?: string;
  helperText?: string;
  error?: string;
  prefix?: ReactNode;
  suffix?: ReactNode;
}

export function TextInput({
  label,
  helperText,
  error,
  prefix,
  suffix,
  required,
  disabled,
  id,
  className,
  ...props
}: TextInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const noteId = error || helperText ? `${inputId}-note` : undefined;

  return (
    <div className={cx("flex w-full flex-col gap-1.5", className)}>
      {label && (
        <label
          htmlFor={inputId}
          className="text-[13px] font-medium leading-[18px] text-fg-primary"
        >
          {label}
          {required && (
            <span className="ml-0.5 text-error-solid" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <div
        className={cx(
          "flex min-h-touch w-full items-center gap-2 rounded-md border bg-surface px-3 shadow-xs transition-colors duration-150",
          error
            ? "border-error-solid focus-within:border-error-solid focus-within:shadow-[var(--ds-focus-ring-error)]"
            : "border-edge-default focus-within:border-edge-focus focus-within:shadow-[var(--ds-focus-ring)]",
          disabled &&
            "cursor-not-allowed border-edge-subtle bg-surface-disabled shadow-none",
        )}
      >
        {prefix && (
          <span
            className={cx(
              "shrink-0 text-[15px] font-medium select-none",
              disabled ? "text-fg-disabled" : "text-fg-secondary",
            )}
          >
            {prefix}
          </span>
        )}
        <input
          id={inputId}
          required={required}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={noteId}
          className={cx(
            "min-h-touch w-full min-w-0 bg-transparent text-[16px] leading-[22px] text-fg-primary placeholder:text-fg-muted focus:outline-none sm:text-[14px]",
            disabled && "cursor-not-allowed text-fg-disabled",
          )}
          {...props}
        />
        {suffix && (
          <span
            className={cx(
              "shrink-0 text-[13px] font-medium select-none",
              disabled ? "text-fg-disabled" : "text-fg-muted",
            )}
          >
            {suffix}
          </span>
        )}
      </div>
      {error ? (
        <p
          id={noteId}
          role="alert"
          className="text-[12px] font-medium leading-4 text-error-text"
        >
          {error}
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

/* ── Search Input ─────────────────────────────────────────────────────────── */

export interface SearchInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "value" | "onChange"
> {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  onClear?: () => void;
  inputClassName?: string;
}

export function SearchInput({
  label,
  value,
  onChange,
  placeholder = "Search product name or SKU",
  disabled,
  id,
  className,
  inputRef,
  onClear,
  inputClassName,
  ...props
}: SearchInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;

  return (
    <div className={cx("flex w-full flex-col gap-1.5", className)}>
      {label && (
        <label
          htmlFor={inputId}
          className="text-[13px] font-medium leading-[18px] text-fg-primary"
        >
          {label}
        </label>
      )}
      <div
        className={cx(
          "flex min-h-touch w-full items-center gap-2 rounded-md border border-edge-default bg-surface pl-3 shadow-xs transition-colors duration-150 focus-within:border-edge-focus focus-within:shadow-[var(--ds-focus-ring)]",
          value ? "pr-0" : "pr-3",
          disabled &&
            "cursor-not-allowed border-edge-subtle bg-surface-disabled shadow-none",
        )}
      >
        <Search
          className={cx(
            "h-[18px] w-[18px] shrink-0 stroke-[1.9]",
            disabled ? "text-fg-disabled" : "text-fg-muted",
          )}
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          disabled={disabled}
          value={value}
          placeholder={placeholder}
          aria-label={label ? undefined : placeholder}
          onChange={(e) => onChange(e.target.value)}
          className={cx(
            "min-h-touch w-full min-w-0 bg-transparent text-[16px] leading-[22px] text-fg-primary placeholder:text-fg-muted focus:outline-none [&::-webkit-search-cancel-button]:hidden",
            inputClassName ?? "sm:text-[14px]",
          )}
          {...props}
        />
        {value && !disabled && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              onChange("");
              onClear?.();
            }}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-r-md text-fg-muted hover:text-fg-primary"
          >
            <X className="h-[18px] w-[18px] stroke-[2]" />
          </button>
        )}
      </div>
    </div>
  );
}

/* ── Dropdown (Select) ────────────────────────────────────────────────────── */

export interface DropdownOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface DropdownProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helperText?: string;
  error?: string;
  options: readonly DropdownOption[];
}

export function Dropdown({
  label,
  helperText,
  error,
  options,
  required,
  disabled,
  id,
  className,
  ...props
}: DropdownProps) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const noteId = error || helperText ? `${selectId}-note` : undefined;

  return (
    <div className={cx("flex w-full flex-col gap-1.5", className)}>
      {label && (
        <label
          htmlFor={selectId}
          className="text-[13px] font-medium leading-[18px] text-fg-primary"
        >
          {label}
          {required && (
            <span className="ml-0.5 text-error-solid" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <div className="relative w-full">
        <select
          id={selectId}
          required={required}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={noteId}
          className={cx(
            "min-h-touch w-full appearance-none rounded-md border bg-surface pl-3 pr-10 text-[16px] leading-[22px] text-fg-primary shadow-xs transition-colors duration-150 focus:outline-none sm:text-[14px]",
            error
              ? "border-error-solid focus:border-error-solid focus:shadow-[var(--ds-focus-ring-error)]"
              : "border-edge-default focus:border-edge-focus focus:shadow-[var(--ds-focus-ring)]",
            disabled &&
              "cursor-not-allowed border-edge-subtle bg-surface-disabled text-fg-disabled shadow-none",
          )}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className={cx(
            "pointer-events-none absolute top-1/2 right-3 h-[18px] w-[18px] -translate-y-1/2 stroke-[1.9]",
            disabled ? "text-fg-disabled" : "text-fg-muted",
          )}
        />
      </div>
      {error ? (
        <p
          id={noteId}
          role="alert"
          className="text-[12px] font-medium leading-4 text-error-text"
        >
          {error}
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

/* ── Status Badge ─────────────────────────────────────────────────────────── */

export type BadgeVariant = "success" | "warning" | "error" | "info" | "neutral";

export interface StatusBadgeProps {
  variant?: BadgeVariant;
  dot?: boolean;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

const badgeVariants: Record<BadgeVariant, { box: string; dot: string }> = {
  success: {
    box: "bg-success-soft text-success-text border-success-border",
    dot: "bg-success-solid",
  },
  warning: {
    box: "bg-warning-soft text-warning-text border-warning-border",
    dot: "bg-warning-solid",
  },
  error: {
    box: "bg-error-soft text-error-text border-error-border",
    dot: "bg-error-solid",
  },
  info: {
    box: "bg-info-soft text-info-text border-info-border",
    dot: "bg-info-solid",
  },
  neutral: {
    box: "bg-neutral-soft text-neutral-text border-neutral-border",
    dot: "bg-neutral-solid",
  },
};

export function StatusBadge({
  variant = "neutral",
  dot = false,
  icon,
  children,
  className,
}: StatusBadgeProps) {
  const style = badgeVariants[variant];
  return (
    <span
      className={cx(
        "ds-numeric inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-semibold leading-none whitespace-nowrap",
        style.box,
        className,
      )}
    >
      {icon ? (
        <span className="inline-flex shrink-0 items-center [&>svg]:h-3.5 [&>svg]:w-3.5 [&>svg]:stroke-[2.2]">
          {icon}
        </span>
      ) : (
        dot && (
          <span
            aria-hidden="true"
            className={cx("h-1.5 w-1.5 shrink-0 rounded-full", style.dot)}
          />
        )
      )}
      <span>{children}</span>
    </span>
  );
}

/* ── Card ─────────────────────────────────────────────────────────────────── */

export type CardVariant = "default" | "subtle" | "outlined";
export type CardPadding = "none" | "sm" | "md" | "lg";

export interface CardProps {
  variant?: CardVariant;
  padding?: CardPadding;
  className?: string;
  children: ReactNode;
}

const cardVariants: Record<CardVariant, string> = {
  default: "bg-surface border border-edge-subtle shadow-sm",
  subtle: "bg-surface-subtle border border-edge-subtle shadow-none",
  outlined: "bg-surface border border-edge-default shadow-none",
};

const cardPaddings: Record<CardPadding, string> = {
  none: "",
  sm: "p-3",
  md: "p-4 sm:p-5",
  lg: "p-5 sm:p-6",
};

export function Card({
  variant = "default",
  padding = "md",
  className,
  children,
}: CardProps) {
  return (
    <div
      className={cx(
        "rounded-lg",
        cardVariants[variant],
        cardPaddings[padding],
        className,
      )}
    >
      {children}
    </div>
  );
}
