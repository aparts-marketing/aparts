import { dashboardSales } from "./transactionSource";
import { useCallback } from "react";
import type { UserRole } from "../more/menuConfig";
import { HomeSection } from "./HomeSection";
import { LowStockAlerts } from "./LowStockAlerts";
import { QuickActions } from "./QuickActions";
import { RecentTransactions } from "./RecentTransactions";
import { SectionErrorBoundary } from "./SectionErrorBoundary";
import { TodaySalesSummary } from "./TodaySalesSummary";
import { useFinancialPrivacy } from "./useFinancialPrivacy";
import { WelcomeSection } from "./WelcomeSection";

export interface HomePageProps {
  /** Sample owner name passed to WelcomeSection. */
  ownerName?: string;
  /** Sample active role prepared for future RBAC (defaults to Owner). */
  role?: UserRole;
}

/**
 * APARTS Marketing Home Screen (Phases 04.1–04.6).
 *
 * Preserves exact order:
 * 1. Greeting and Date
 * 2. Quick Actions
 * 3. Today's Summary (owns shared financial privacy toggle)
 * 4. Low Stock Alerts
 * 5. Recent Transactions (shares privacy state)
 *
 * Data-dependent sections are wrapped in independent error boundaries so a
 * failure in one section never disrupts the rest of the Home Screen.
 */
export function HomePage({
  ownerName = "Owner",
  role = "owner",
}: HomePageProps) {
  const [amountsHidden, setAmountsHidden] = useFinancialPrivacy();
  const handleTogglePrivacy = useCallback(
    () => setAmountsHidden((prev) => !prev),
    [setAmountsHidden],
  );

  return (
    <div className="flex flex-col gap-5 md:gap-6">
      <WelcomeSection ownerName={ownerName} />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6">
        <HomeSection
          id="quick-actions"
          title="Quick Actions"
          plain
          className="md:col-span-2"
        >
          <QuickActions role={role} />
        </HomeSection>

        <SectionErrorBoundary
          sectionId="todays-summary"
          sectionTitle="Today's Summary"
          fallbackMessage="Unable to load today's sales summary."
          className="md:col-span-2"
        >
          <TodaySalesSummary
            transactions={role === "owner" ? dashboardSales() : undefined}
            role={role}
            amountsHidden={amountsHidden}
            onToggleAmountsHidden={handleTogglePrivacy}
          />
        </SectionErrorBoundary>

        <SectionErrorBoundary
          sectionId="low-stock-alerts"
          sectionTitle="Low Stock Alerts"
          fallbackMessage="Unable to load low stock alerts."
        >
          <LowStockAlerts />
        </SectionErrorBoundary>

        <SectionErrorBoundary
          sectionId="recent-transactions"
          sectionTitle="Recent Transactions"
          fallbackMessage="Unable to load recent transactions."
        >
          <RecentTransactions role={role} amountsHidden={amountsHidden} />
        </SectionErrorBoundary>
      </div>
    </div>
  );
}
