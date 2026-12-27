import {
  PackagePlus,
  ReceiptText,
  ShoppingCart,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { UserRole } from "../more/menuConfig";

export type QuickActionVariant = "primary" | "blue" | "orange" | "purple";

export interface QuickActionConfig {
  id: string;
  label: string;
  /** Accessible label for screen readers. */
  ariaLabel: string;
  icon: LucideIcon;
  /** Target application route path. */
  to: string;
  /** Visual variant (primary = high-priority solid teal card). */
  variant: QuickActionVariant;
  /** Roles permitted to see this action in future RBAC (not enforced yet). */
  allowedRoles: readonly UserRole[];
  /** Preserves any existing in-progress draft when navigating. */
  preserveDraft?: boolean;
}

/**
 * Centralized Home Screen Quick Actions configuration in exact display order.
 * Structured for future role-based visibility and user customization without
 * enabling customization settings in Phase 04.2.
 */
export const quickActionsConfig: readonly QuickActionConfig[] = [
  {
    id: "new-bill",
    label: "New Bill",
    ariaLabel: "New Bill — open Billing",
    icon: ReceiptText,
    to: "/billing",
    variant: "primary",
    allowedRoles: ["owner"],
    preserveDraft: true,
  },
  {
    id: "add-product",
    label: "Add Product",
    ariaLabel: "Add Product — open product creation",
    icon: PackagePlus,
    to: "/inventory/new",
    variant: "blue",
    allowedRoles: ["owner", "admin"],
  },
  {
    id: "new-purchase",
    label: "New Purchase",
    ariaLabel: "New Purchase — record supplier purchase",
    icon: ShoppingCart,
    to: "/purchases/new",
    variant: "orange",
    allowedRoles: ["owner"],
  },
  {
    id: "payment",
    label: "Payment",
    ariaLabel: "Payment — open Payments",
    icon: Wallet,
    to: "/payments",
    variant: "purple",
    allowedRoles: ["owner"],
  },
] as const;

/**
 * Filters quick actions by role for future RBAC support.
 * Note: Client-side filtering is structural only; real permissions must be
 * enforced on the backend once authentication is added.
 */
export function getQuickActionsForRole(
  role: UserRole,
  actions: readonly QuickActionConfig[] = quickActionsConfig,
): QuickActionConfig[] {
  return actions.filter((action) => action.allowedRoles.includes(role));
}
