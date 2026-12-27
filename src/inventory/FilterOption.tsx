import { Check } from "lucide-react";

export interface FilterOptionProps {
  label: string;
  count?: number;
  selected: boolean;
  onToggle: () => void;
  type?: "checkbox" | "radio";
  disabled?: boolean;
  testId?: string;
}

/**
 * Accessible checkbox or radio filter row with optional real product count
 * and minimum 44px touch target (Phase 06.3).
 */
export function FilterOption({
  label,
  count,
  selected,
  onToggle,
  type = "checkbox",
  disabled = false,
  testId,
}: FilterOptionProps) {
  return (
    <button
      type="button"
      role={type}
      aria-checked={selected}
      disabled={disabled}
      data-testid={testId}
      onClick={onToggle}
      className={[
        "ds-focus-ring flex min-h-touch w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors duration-100 motion-reduce:transition-none",
        selected
          ? "bg-brand-primary-soft/70 text-fg-brand"
          : "text-fg-primary hover:bg-surface-subtle active:bg-bg-subtle",
        disabled ? "cursor-not-allowed opacity-50" : "",
      ].join(" ")}
    >
      <span
        aria-hidden="true"
        className={[
          "inline-flex h-5 w-5 shrink-0 items-center justify-center border transition-colors duration-100",
          type === "radio" ? "rounded-full" : "rounded-[5px]",
          selected
            ? "border-brand-primary bg-brand-primary text-fg-inverse"
            : "border-edge-strong bg-surface",
        ].join(" ")}
      >
        {selected &&
          (type === "radio" ? (
            <span className="h-2 w-2 rounded-full bg-fg-inverse" />
          ) : (
            <Check size={13} strokeWidth={2.75} />
          ))}
      </span>

      <span className="min-w-0 flex-1 truncate text-[14px] font-medium leading-5">
        {label}
      </span>

      {typeof count === "number" && (
        <span
          className={[
            "ds-numeric shrink-0 text-[12px] font-medium leading-4",
            selected ? "text-fg-brand" : "text-fg-muted",
          ].join(" ")}
        >
          {count.toLocaleString("en-IN")}
        </span>
      )}
    </button>
  );
}
