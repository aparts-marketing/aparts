import {
  ArrowDownLeft,
  ArrowUpRight,
  ReceiptText,
  RotateCcw,
  ShoppingCart,
  type LucideIcon,
} from "lucide-react";
import type { RecentTransactionType } from "./recentTransactions";

export interface TransactionTypeIconProps {
  type: RecentTransactionType;
  className?: string;
}

const typeIconConfig: Record<
  RecentTransactionType,
  { icon: LucideIcon; classes: string }
> = {
  // SALE — Green
  sale: {
    icon: ReceiptText,
    classes: "bg-success-soft text-success-text",
  },
  // PURCHASE — Blue
  purchase: {
    icon: ShoppingCart,
    classes: "bg-info-soft text-info-text",
  },
  // PAYMENT RECEIVED — Teal (brand primary)
  payment_received: {
    icon: ArrowDownLeft,
    classes: "bg-brand-primary-soft text-fg-brand",
  },
  // PAYMENT MADE — Orange (distinct from amber)
  payment_made: {
    icon: ArrowUpRight,
    classes: "bg-[#fff1e6] text-[#9a3e04]",
  },
  // SALES RETURN — Red
  sales_return: {
    icon: RotateCcw,
    classes: "bg-error-soft text-error-text",
  },
};

/**
 * Reusable 40×40px rounded transaction type icon container with soft semantic
 * background tint.
 */
export function TransactionTypeIcon({
  type,
  className,
}: TransactionTypeIconProps) {
  const { icon: Icon, classes } = typeIconConfig[type];

  return (
    <span
      aria-hidden="true"
      className={[
        "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
        classes,
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <Icon size={19} strokeWidth={1.9} />
    </span>
  );
}
