import type { CustomerType } from "../types/customerTypes";

export interface CustomerTypeBadgeProps {
  type: CustomerType;
  className?: string;
}

/**
 * Clear compact badge distinguishing Wholesale and Retail customers.
 * Visual classification only — never overrides billing selling prices.
 */
export function CustomerTypeBadge({ type, className }: CustomerTypeBadgeProps) {
  const isWholesale = type === "wholesale";
  return (
    <span
      data-testid={`customer-type-badge-${type}`}
      className={[
        "inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-none whitespace-nowrap",
        isWholesale
          ? "border-info-border bg-info-soft text-info-text"
          : "border-neutral-border bg-neutral-soft text-neutral-text",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {isWholesale ? "Wholesale" : "Retail"}
    </span>
  );
}
