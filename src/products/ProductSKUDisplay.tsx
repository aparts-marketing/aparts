import { Lock } from "lucide-react";

export interface ProductSKUDisplayProps {
  /** Text displayed as the SKU value ("Assigned on save" or fixed SKU in edit mode). */
  value: string;
  /** True when final SKU reservation happens on save (never consumes on cancel). */
  isAssignedOnSave?: boolean;
  /** Optional non-reserved preview candidate shown strictly as a format hint. */
  previewCandidate?: string | null;
}

/**
 * Read-only Automatic SKU display placed directly below Product Name.
 *
 * Users never type or edit SKUs manually. Opening and cancelling Add Product
 * never reserves or wastes a SKU sequence number.
 */
export function ProductSKUDisplay({
  value,
  isAssignedOnSave = true,
  previewCandidate,
}: ProductSKUDisplayProps) {
  return (
    <div className="flex w-full flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[14px] font-semibold leading-5 text-fg-primary">
          SKU
        </span>
        <span className="rounded-full bg-bg-subtle px-2 py-0.5 text-[11px] font-semibold leading-4 text-fg-secondary">
          Auto-generated
        </span>
      </div>

      <div
        role="status"
        aria-readonly="true"
        data-testid="product-sku-display"
        className="flex min-h-touch w-full items-center justify-between gap-2 rounded-md border border-edge-subtle bg-surface-subtle px-3"
      >
        <span
          data-testid="product-sku-value"
          className={[
            "min-w-0 truncate text-[15px] leading-[22px]",
            isAssignedOnSave
              ? "font-medium text-fg-secondary"
              : "ds-numeric font-mono font-semibold text-fg-primary",
          ].join(" ")}
        >
          {value}
        </span>

        <Lock
          size={15}
          strokeWidth={1.9}
          aria-hidden="true"
          className="shrink-0 text-fg-muted"
        />
      </div>

      <p
        data-testid="product-sku-helper"
        className="text-[12px] leading-[17px] text-fg-muted"
      >
        {isAssignedOnSave
          ? previewCandidate
            ? `Format example: ${previewCandidate}. Assigned when saved and never reused.`
            : "Assigned automatically when saved and never reused."
          : "Permanent product identifier (cannot be changed)."}
      </p>
    </div>
  );
}
