import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  CircleDot,
  TrendingDown,
} from "lucide-react";
import type { StockAlertSeverity } from "./stockAlerts";

export type StockBadgeSeverity =
  StockAlertSeverity | "in_stock" | "medium" | "unset" | "review_required";

export interface StockStatusBadgeProps {
  severity: StockBadgeSeverity;
  label: string;
  /** Optional subtle tracking method tag for manually tracked items. */
  manualIndicator?: boolean;
  className?: string;
}

const severityStyles: Record<
  StockBadgeSeverity,
  { badge: string; icon: typeof AlertCircle }
> = {
  // Soft green / dark green — Counted above threshold and Manual High
  in_stock: {
    badge: "border-success-border bg-success-soft text-success-text",
    icon: CheckCircle2,
  },
  // Soft blue / dark blue — Manual Medium
  medium: {
    badge: "border-info-border bg-info-soft text-info-text",
    icon: CircleDot,
  },
  // Soft red / dark red — Out of Stock
  out_of_stock: {
    badge: "border-error-border bg-error-soft text-error-text",
    icon: AlertCircle,
  },
  // Strong soft red / dark red — Negative stock conflict review warning
  review_required: {
    badge: "border-[#e38f8c] bg-error-soft text-error-text",
    icon: AlertOctagon,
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
  // Soft neutral grey — Unconfigured opening stock (Stock not set)
  unset: {
    badge: "border-neutral-border bg-neutral-soft text-neutral-text",
    icon: CircleDashed,
  },
};

/**
 * High-contrast stock status badge pairing readable label text with both
 * semantic color and an icon so status never relies on color alone.
 */
export function StockStatusBadge({
  severity,
  label,
  manualIndicator = false,
  className,
}: StockStatusBadgeProps) {
  const { badge, icon: Icon } = severityStyles[severity];
  const isReview = severity === "review_required";

  return (
    <span
      data-severity={severity}
      className={[
        "ds-numeric inline-flex max-w-full shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-4 sm:px-2.5 sm:text-[12px]",
        isReview ? "whitespace-normal text-left" : "whitespace-nowrap",
        badge,
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <Icon
        size={12}
        strokeWidth={2.2}
        className="shrink-0"
        aria-hidden="true"
      />
      <span>{label}</span>
      {manualIndicator && (
        <span
          aria-hidden="true"
          className="ml-0.5 rounded-sm bg-black/5 px-1 text-[9px] font-bold uppercase tracking-wide opacity-75"
        >
          M
        </span>
      )}
    </span>
  );
}
