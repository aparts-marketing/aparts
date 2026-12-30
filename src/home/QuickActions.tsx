import { memo, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { UserRole } from "../more/menuConfig";
import { QuickActionCard } from "./QuickActionCard";
import {
  getQuickActionsForRole,
  quickActionsConfig,
  type QuickActionConfig,
} from "./quickActionsConfig";

export interface QuickActionsProps {
  /** Override actions list (prepared for future customization). */
  compact?: boolean;
  actions?: readonly QuickActionConfig[];
  /** Sample active role used for future RBAC filtering. */
  role?: UserRole;
  /** Optional custom navigation handler (defaults to React Router navigate). */
  onActionSelect?: (action: QuickActionConfig) => void;
}

/**
 * Responsive Home Screen Quick Actions grid:
 * - Mobile (<768px): 2×2 equal-width grid with 12px gaps
 * - Tablet & Desktop (≥768px): single 4-column equal-width row
 *
 * Includes a rapid-tap navigation guard so accidental double taps never push
 * duplicate history entries, and always preserves any existing billing draft.
 */
export const QuickActions = memo(function QuickActions({
  compact = false,
  actions = quickActionsConfig,
  role = "owner",
  onActionSelect,
}: QuickActionsProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const navLockRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    navLockRef.current = false;
    return () => {
      navLockRef.current = false;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [location.pathname]);

  function handleSelect(action: QuickActionConfig) {
    if (navLockRef.current) return;
    navLockRef.current = true;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    // Release lock quickly so rapid back-and-forth taps remain responsive while
    // still preventing accidental double taps on the same card.
    timerRef.current = window.setTimeout(() => {
      navLockRef.current = false;
      timerRef.current = null;
    }, 300);

    if (onActionSelect) {
      onActionSelect(action);
      return;
    }

    // Navigate without resetting/discarding any in-progress draft state.
    navigate(action.to, {
      state: action.preserveDraft ? { preserveDraft: true } : undefined,
      replace: location.pathname === action.to,
    });
  }

  const visibleActions = getQuickActionsForRole(role, actions);

  return (
    <div
      data-testid="quick-actions-grid"
      className={
        visibleActions.length === 1
          ? "grid"
          : compact
            ? "grid grid-cols-2 gap-2 md:grid-cols-4"
            : "grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4"
      }
    >
      {visibleActions.map((action) => (
        <QuickActionCard
          key={action.id}
          compact={compact}
          action={action}
          onSelect={handleSelect}
        />
      ))}
    </div>
  );
});
