import { PackagePlus, ShoppingCart } from "lucide-react";
import {
  moreMenuSections,
  type MenuItemConfig,
  type UserRole,
} from "../more/menuConfig";
import type { NavItemId } from "../layout/MobileBottomNav";

export interface AppRouteMeta {
  id: string;
  path: string;
  title: string;
  documentTitle: string;
  /** Primary tab highlighted in MobileBottomNav & DesktopSidebarNav. */
  primaryTab: NavItemId;
  /** Secondary feature item when visiting a route under More / sidebar groups. */
  featureItem?: MenuItemConfig;
  /** Allowed roles prepared for future RBAC (not enforced yet). */
  allowedRoles: readonly UserRole[];
  /** Fallback route when a secondary page is opened without internal history. */
  backFallback?: string;
}

export const PRIMARY_ROUTE_PATHS: Record<NavItemId, string> = {
  home: "/",
  inventory: "/inventory",
  billing: "/billing",
  sales: "/sales",
  more: "/more",
};

const primaryRoutes: readonly AppRouteMeta[] = [
  {
    id: "home",
    path: "/",
    title: "Home",
    documentTitle: "Home | APARTS Marketing",
    primaryTab: "home",
    allowedRoles: ["owner", "admin"],
  },
  {
    id: "inventory",
    path: "/inventory",
    title: "Inventory",
    documentTitle: "Inventory | APARTS Marketing",
    primaryTab: "inventory",
    allowedRoles: ["owner", "admin"],
  },
  {
    id: "billing",
    path: "/billing",
    title: "Billing",
    documentTitle: "Billing | APARTS Marketing",
    primaryTab: "billing",
    allowedRoles: ["owner"],
  },
  {
    id: "sales",
    path: "/sales",
    title: "Sales",
    documentTitle: "Sales | APARTS Marketing",
    primaryTab: "sales",
    allowedRoles: ["owner"],
  },
  {
    id: "more",
    path: "/more",
    title: "More",
    documentTitle: "More | APARTS Marketing",
    primaryTab: "more",
    allowedRoles: ["owner", "admin"],
  },
];

export const secondaryMenuItems: readonly MenuItemConfig[] =
  moreMenuSections.flatMap((section) => section.items);

export const secondaryRoutes: readonly AppRouteMeta[] = secondaryMenuItems.map(
  (item) => ({
    id: item.id,
    path: item.path,
    title: item.label,
    documentTitle: `${item.label} | APARTS Marketing`,
    primaryTab: "more" as const,
    featureItem: item,
    allowedRoles: item.allowedRoles,
    backFallback: "/more",
  }),
);

/**
 * Temporary placeholder sub-routes linked from Home Quick Actions until their
 * dedicated feature screens are built in upcoming phases.
 */
export const quickActionPlaceholderRoutes: readonly (AppRouteMeta & {
  featureItem: MenuItemConfig;
  backFallback: string;
})[] = [
  {
    id: "add-product",
    path: "/inventory/new",
    title: "Add Product",
    documentTitle: "Add Product | APARTS Marketing",
    primaryTab: "inventory",
    allowedRoles: ["owner", "admin"],
    backFallback: "/inventory",
    featureItem: {
      id: "add-product",
      label: "Add Product",
      path: "/inventory/new",
      icon: PackagePlus,
      tone: "info",
      allowedRoles: ["owner", "admin"],
    },
  },
  {
    id: "new-purchase",
    path: "/purchases/new",
    title: "New Purchase",
    documentTitle: "New Purchase | APARTS Marketing",
    primaryTab: "more",
    allowedRoles: ["owner"],
    backFallback: "/purchases",
    featureItem: {
      id: "new-purchase",
      label: "New Purchase",
      path: "/purchases/new",
      icon: ShoppingCart,
      tone: "warning",
      allowedRoles: ["owner"],
      ownerOnlyFinancial: true,
    },
  },
];

export const customerPaths = {
  customers: "/customers",
  outstanding: "/customers/outstanding",
  collections: "/customers/collections",
} as const;

const customerMenuItem = secondaryMenuItems.find(
  (item) => item.id === "customers",
);

export const appRoutes: readonly AppRouteMeta[] = [
  ...primaryRoutes,
  ...secondaryRoutes,
  ...quickActionPlaceholderRoutes,
  ...(["outstanding", "collections"] as const).map((section): AppRouteMeta => {
    const title = section === "outstanding" ? "Outstanding" : "Collections";
    return {
      id: section,
      path: customerPaths[section],
      title,
      documentTitle: title + " | APARTS Marketing",
      primaryTab: "more",
      featureItem: customerMenuItem,
      allowedRoles: ["owner"],
      backFallback: customerPaths.customers,
    };
  }),
  {
    id: "transactions",
    path: "/transactions",
    title: "Transactions",
    documentTitle: "Transaction History | APARTS Marketing",
    primaryTab: "sales",
    allowedRoles: ["owner"],
    backFallback: "/",
  },
  {
    id: "stock-movements",
    path: "/stock-movements",
    title: "Stock Movements",
    documentTitle: "Stock Movements | APARTS Marketing",
    primaryTab: "more",
    featureItem: secondaryMenuItems.find(
      (item) => item.id === "stock-adjustments",
    ),
    allowedRoles: ["owner", "admin"],
    backFallback: "/stock-adjustments",
  },
  {
    id: "stock-reconciliation",
    path: "/stock-reconciliation",
    title: "Stock Reconciliation",
    documentTitle: "Stock Reconciliation | APARTS Marketing",
    primaryTab: "more",
    featureItem: secondaryMenuItems.find(
      (item) => item.id === "stock-adjustments",
    ),
    allowedRoles: ["owner", "admin"],
    backFallback: "/stock-adjustments",
  },
];

const routeByPath = new Map<string, AppRouteMeta>(
  appRoutes.map((r) => [r.path, r]),
);

export function normalizePathname(pathname: string): string {
  if (pathname === "/") return "/";
  return pathname.replace(/\/+$/, "") || "/";
}

export function getRouteMeta(pathname: string): AppRouteMeta | undefined {
  const normalized = normalizePathname(pathname);
  const exact = routeByPath.get(normalized);
  if (exact) return exact;

  if (normalized.startsWith("/inventory/") && normalized !== "/inventory/new") {
    const rest = normalized.slice("/inventory/".length);
    if (!rest.includes("/")) {
      const sku = decodeURIComponent(rest);
      return {
        id: `product-${sku}`,
        path: normalized,
        title: sku,
        documentTitle: `${sku} | APARTS Marketing`,
        primaryTab: "inventory",
        allowedRoles: ["owner", "admin"],
        backFallback: "/inventory",
      };
    }
  }

  if (normalized.startsWith("/categories/")) {
    const rest = normalized.slice("/categories/".length);
    if (rest && !rest.includes("/")) {
      const catItem = secondaryMenuItems.find((i) => i.id === "categories");
      return {
        id: "category-details",
        path: normalized,
        title: "Categories",
        documentTitle: "Category Details | APARTS Marketing",
        primaryTab: "more",
        featureItem: catItem,
        allowedRoles: ["owner", "admin"],
        backFallback: "/categories",
      };
    }
  }

  return undefined;
}

export function getPrimaryPath(tab: NavItemId): string {
  return PRIMARY_ROUTE_PATHS[tab];
}

/**
 * Checks whether React Router has a prior in-app history entry to pop back to.
 */
export function hasInternalHistory(): boolean {
  const idx = (window.history.state as { idx?: number } | null)?.idx;
  return typeof idx === "number" && idx > 0;
}
