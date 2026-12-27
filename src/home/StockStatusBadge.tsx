import { AlertCircle, AlertTriangle, TrendingDown } from "lucide-react";
import type { StockAlertSeverity } from "./stockAlerts";

export interface StockStatusBadgeProps {
  severity: StockAlertSeverity;
  label: string;
  className?: string;
}

const severityStyles: Record<
  StockAlertSeverity,
  { badge: string; icon: typeof AlertCircle }
> = {
  // Soft red / dark red — Out of Stock
  out_of_stock: {
    badge: "border-error-border bg-error-soft text-error-text",
    icon: AlertCircle,
  },
  // Soft orange / dark orange — Very Low (kept distinct from amber Low Stock)
  very_low: {
    badge: "border-[#f5c7a3] bg-[#fff1e6] text-[#9a3e04]",
    icon: AlertTriangle,
  },
  // Soft amber / dark amber — Low Stock and counted remaining quantities
  low: {
    badge: "border-warning-border bg-warning-soft text-warning-text",
    icon: TrendingDown,
  },
};

/**
 * High-contrast stock status badge pairing readable label text with both
 * semantic color and an icon so status never relies on color alone.
 */
export function StockStatusBadge({
  severity,
  label,
  className,
}: StockStatusBadgeProps) {
  const { badge, icon: Icon } = severityStyles[severity];

  return (
    <span
      data-severity={severity}
      className={[
        "ds-numeric inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-4 sm:px-2.5 sm:text-[12px]",
        badge,
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <Icon size={12} strokeWidth={2.2} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
