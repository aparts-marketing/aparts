import type { LucideIcon } from "lucide-react";
import { AmountDisplay } from "./AmountDisplay";

export type PaymentAccent = "green" | "blue" | "orange";

export interface PaymentBreakdownItemProps {
  label: string;
  paise: number;
  hidden?: boolean;
  icon: LucideIcon;
  accent: PaymentAccent;
  testId?: string;
}

const accentClasses: Record<PaymentAccent, string> = {
  green: "bg-success-soft text-success-text",
  blue: "bg-info-soft text-info-text",
  orange: "bg-warning-soft text-warning-text",
};

/**
 * Single payment category column (Cash / UPI / Credit) inside PaymentBreakdown.
 * Uses flexible basis so all 3 categories stay on one equal-width row whenever
 * space allows and wrap cleanly for extreme monetary amounts.
 */
export function PaymentBreakdownItem({
  label,
  paise,
  hidden = false,
  icon: Icon,
  accent,
  testId,
}: PaymentBreakdownItemProps) {
  return (
    <div
      data-testid={testId}
      className="flex min-w-0 flex-1 basis-[30%] flex-col gap-1.5"
    >
      <div className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className={[
            "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md",
            accentClasses[accent],
          ].join(" ")}
        >
          <Icon size={14} strokeWidth={2} />
        </span>
        <span className="text-[12px] font-medium leading-4 text-fg-secondary sm:text-[13px]">
          {label}
        </span>
      </div>

      <AmountDisplay
        paise={paise}
        hidden={hidden}
        data-testid={testId ? `${testId}-amount` : undefined}
        className="text-[14px] font-semibold leading-5 text-fg-primary min-[360px]:text-[15px] sm:text-[16px]"
      />
    </div>
  );
}
