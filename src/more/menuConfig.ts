import {
  ChartColumn,
  CircleHelp,
  Cloud,
  DatabaseBackup,
  History,
  Info,
  PackageCheck,
  PackageX,
  RotateCcw,
  Settings,
  ShoppingCart,
  Tags,
  Truck,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type UserRole = "owner" | "admin";

export type MenuIconTone = "brand" | "neutral" | "info" | "warning";

export interface MenuItemConfig {
  id: string;
  label: string;
  /** Canonical application route path. */
  path: string;
  icon: LucideIcon;
  tone: MenuIconTone;
  /** Roles permitted to view this entry in future role-based access control. */
  allowedRoles: readonly UserRole[];
  /** Marks sensitive financial or administrative features restricted to Owner. */
  ownerOnlyFinancial?: boolean;
}

export interface MenuSectionConfig {
  id: string;
  title: string;
  items: readonly MenuItemConfig[];
}

/**
 * Centralized More menu configuration in exact display order.
 * Sensitive financial, credit, purchase, return, staff, and backup entries
 * are restricted to the "owner" role per Requirements.md Section 11.
 */
export const moreMenuSections: readonly MenuSectionConfig[] = [
  {
    id: "business",
    title: "Business",
    items: [
      {
        id: "customers",
        label: "Customers",
        path: "/customers",
        icon: Users,
        tone: "brand",
        allowedRoles: ["owner"],
        ownerOnlyFinancial: true,
      },
      {
        id: "suppliers",
        label: "Suppliers",
        path: "/suppliers",
        icon: Truck,
        tone: "brand",
        allowedRoles: ["owner"],
        ownerOnlyFinancial: true,
      },
      {
        id: "purchases",
        label: "Purchases",
        path: "/purchases",
        icon: ShoppingCart,
        tone: "brand",
        allowedRoles: ["owner"],
        ownerOnlyFinancial: true,
      },
    ],
  },
  {
    id: "inventory-management",
    title: "Inventory Management",
    items: [
      {
        id: "categories",
        label: "Categories",
        path: "/categories",
        icon: Tags,
        tone: "neutral",
        allowedRoles: ["owner", "admin"],
      },
      {
        id: "stock-adjustments",
        label: "Stock Adjustments",
        path: "/stock-adjustments",
        icon: PackageCheck,
        tone: "brand",
        allowedRoles: ["owner", "admin"],
      },
      {
        id: "damaged-stock",
        label: "Damaged Stock",
        path: "/damaged-stock",
        icon: PackageX,
        tone: "warning",
        allowedRoles: ["owner", "admin"],
      },
    ],
  },
  {
    id: "transactions",
    title: "Transactions",
    items: [
      {
        id: "sales-returns",
        label: "Sales Returns",
        path: "/sales-returns",
        icon: RotateCcw,
        tone: "warning",
        allowedRoles: ["owner"],
        ownerOnlyFinancial: true,
      },
      {
        id: "payments",
        label: "Payments",
        path: "/payments",
        icon: Wallet,
        tone: "brand",
        allowedRoles: ["owner"],
        ownerOnlyFinancial: true,
      },
    ],
  },
  {
    id: "management",
    title: "Management",
    items: [
      {
        id: "reports",
        label: "Reports",
        path: "/reports",
        icon: ChartColumn,
        tone: "brand",
        allowedRoles: ["owner"],
        ownerOnlyFinancial: true,
      },
      {
        id: "staff-management",
        label: "Staff Management",
        path: "/staff",
        icon: UserCog,
        tone: "neutral",
        allowedRoles: ["owner"],
      },
      {
        id: "activity-history",
        label: "Activity History",
        path: "/activity-history",
        icon: History,
        tone: "neutral",
        allowedRoles: ["owner"],
      },
    ],
  },
  {
    id: "system",
    title: "System",
    items: [
      {
        id: "sync-center",
        label: "Sync Center",
        path: "/sync",
        icon: Cloud,
        tone: "info",
        allowedRoles: ["owner", "admin"],
      },
      {
        id: "backup-restore",
        label: "Backup & Restore",
        path: "/backup",
        icon: DatabaseBackup,
        tone: "info",
        allowedRoles: ["owner"],
        ownerOnlyFinancial: true,
      },
      {
        id: "settings",
        label: "Settings",
        path: "/settings",
        icon: Settings,
        tone: "neutral",
        allowedRoles: ["owner"],
      },
    ],
  },
  {
    id: "support",
    title: "Support",
    items: [
      {
        id: "help-support",
        label: "Help & Support",
        path: "/help",
        icon: CircleHelp,
        tone: "neutral",
        allowedRoles: ["owner", "admin"],
      },
      {
        id: "about",
        label: "About",
        path: "/about",
        icon: Info,
        tone: "neutral",
        allowedRoles: ["owner", "admin"],
      },
    ],
  },
] as const;

/**
 * Returns only the menu items and non-empty sections permitted for a role.
 * Note: Client-side filtering is for UI structure only; real permissions
 * must be enforced on the backend once authentication is implemented.
 */
export function getMenuSectionsForRole(
  role: UserRole,
  sections: readonly MenuSectionConfig[] = moreMenuSections,
): MenuSectionConfig[] {
  return sections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => item.allowedRoles.includes(role)),
    }))
    .filter((section) => section.items.length > 0);
}
