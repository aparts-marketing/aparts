import { Check, Eye, EyeOff } from "lucide-react";
import { BottomSheet } from "../layout/Overlay";
import {
  PRICE_DISPLAY_OPTIONS,
  type PriceDisplayMode,
} from "./priceVisibility";

export interface PriceDisplaySheetProps {
  open: boolean;
  mode: PriceDisplayMode;
  onSelect: (mode: PriceDisplayMode) => void;
  onClose: () => void;
}

/**
 * Mobile bottom sheet for choosing Inventory price display mode.
 * Applies selection immediately and closes without requiring a Save button.
 */
export function PriceDisplaySheet({
  open,
  mode,
  onSelect,
  onClose,
}: PriceDisplaySheetProps) {
  return (
    <BottomSheet open={open} title="Price Display" onClose={onClose}>
      <div
        role="radiogroup"
        aria-label="Price Display"
        data-testid="price-display-sheet"
        className="flex flex-col gap-2"
      >
        {PRICE_DISPLAY_OPTIONS.map((option) => {
          const selected = option.value === mode;
          const OptionIcon = option.value === "hidden" ? EyeOff : Eye;

          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              data-testid={`price-mode-option-${option.value}`}
              onClick={() => onSelect(option.value)}
              className={[
                "ds-focus-ring flex min-h-[60px] w-full items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors duration-100 motion-reduce:transition-none",
                selected
                  ? "border-brand-primary-border bg-brand-primary-soft/75 text-fg-primary"
                  : "border-edge-subtle bg-surface text-fg-primary hover:border-edge-default hover:bg-surface-subtle active:bg-bg-subtle",
              ].join(" ")}
            >
              {/* Radio indicator */}
              <span
                aria-hidden="true"
                className={[
                  "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-100",
                  selected
                    ? "border-brand-primary bg-brand-primary text-white"
                    : "border-edge-strong bg-surface",
                ].join(" ")}
              >
                {selected && <Check size={12} strokeWidth={3} />}
              </span>

              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[14px] font-semibold leading-5 text-fg-primary">
                  {option.label}
                </span>
                <span className="text-[12px] leading-4 text-fg-secondary">
                  {option.description}
                </span>
              </div>

              <OptionIcon
                size={18}
                strokeWidth={1.85}
                aria-hidden="true"
                className={
                  selected ? "shrink-0 text-fg-brand" : "shrink-0 text-fg-muted"
                }
              />
            </button>
          );
        })}
      </div>
    </BottomSheet>
  );
}
