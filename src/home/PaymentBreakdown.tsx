import { Banknote, Clock, Smartphone } from "lucide-react";
import { PaymentBreakdownItem } from "./PaymentBreakdownItem";

export interface PaymentBreakdownProps {
  cashPaise: number;
  upiPaise: number;
  creditPaise: number;
  hidden?: boolean;
}

/**
 * Horizontal three-category breakdown for Cash, UPI, and Credit checkout
 * amounts with subtle design-system accents and graceful narrow wrapping.
 */
export function PaymentBreakdown({
  cashPaise,
  upiPaise,
  creditPaise,
  hidden = false,
}: PaymentBreakdownProps) {
  return (
    <div
      data-testid="summary-payment-breakdown"
      className="flex flex-wrap items-start gap-x-2 gap-y-3 sm:gap-x-4"
    >
      <PaymentBreakdownItem
        label="Cash"
        paise={cashPaise}
        hidden={hidden}
        icon={Banknote}
        accent="green"
        testId="summary-cash"
      />
      <PaymentBreakdownItem
        label="UPI"
        paise={upiPaise}
        hidden={hidden}
        icon={Smartphone}
        accent="blue"
        testId="summary-upi"
      />
      <PaymentBreakdownItem
        label="Credit"
        paise={creditPaise}
        hidden={hidden}
        icon={Clock}
        accent="orange"
        testId="summary-credit"
      />
    </div>
  );
}
