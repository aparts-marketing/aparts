import type { PaymentStatus } from "./recentTransactions";

export interface PaymentStatusBadgeProps {
  status: PaymentStatus;
  className?: string;
}

const statusConfig: Record<PaymentStatus, { label: string; classes: string }> =
  {
    paid: {
      label: "Paid",
      classes: "border-success-border bg-success-soft text-success-text",
    },
    partial: {
      label: "Partial",
      classes: "border-warning-border bg-warning-soft text-warning-text",
    },
    unpaid: {
      label: "Unpaid",
      classes: "border-error-border bg-error-soft text-error-text",
    },
  };

/**
 * High-contrast compact payment status badge for sales and purchases.
 */
export function PaymentStatusBadge({
  status,
  className,
}: PaymentStatusBadgeProps) {
  const { label, classes } = statusConfig[status];

  return (
    <span
      data-status={status}
      className={[
        "inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-3.5",
        classes,
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {label}
    </span>
  );
}
