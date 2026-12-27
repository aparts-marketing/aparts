import { formatINRPaise, MASKED_AMOUNT } from "./CurrencyFormatter";

export interface AmountDisplayProps {
  /** Monetary amount stored in integer paise. */
  paise: number;
  /** When true, masks the monetary figure as "₹••••" for visual privacy. */
  hidden?: boolean;
  className?: string;
  "data-testid"?: string;
}

/**
 * Renders integer paise in Indian Rupee (en-IN) format with tabular lining
 * numerals, or a masked placeholder when privacy mode is active.
 * Never truncates monetary values.
 */
export function AmountDisplay({
  paise,
  hidden = false,
  className,
  "data-testid": testId,
}: AmountDisplayProps) {
  return (
    <span
      data-testid={testId}
      aria-label={hidden ? "Amount hidden" : undefined}
      className={["ds-numeric whitespace-nowrap", className ?? ""]
        .filter(Boolean)
        .join(" ")}
    >
      {hidden ? MASKED_AMOUNT : formatINRPaise(paise)}
    </span>
  );
}
