import type { StockBadgeSeverity } from "../home/StockStatusBadge";

const dotColorClasses: Record<StockBadgeSeverity, string> = {
  in_stock: "bg-success-solid",
  medium: "bg-info-solid",
  low: "bg-warning-solid",
  very_low: "bg-[#c2540a]",
  out_of_stock: "bg-error-solid",
  review_required: "bg-error-solid",
  unset: "bg-neutral-solid",
};

export interface StockStatusIndicatorProps {
  severity: StockBadgeSeverity;
  className?: string;
}

/**
 * Compact semantic status dot matching approved design system tokens.
 * Always pair with text labels so status never relies on color alone.
 */
export function StockStatusIndicator({
  severity,
  className,
}: StockStatusIndicatorProps) {
  return (
    <span
      aria-hidden="true"
      className={[
        "inline-block h-2 w-2 shrink-0 rounded-full",
        dotColorClasses[severity],
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    />
  );
}
