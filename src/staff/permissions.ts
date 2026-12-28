import type {
  StaffMember,
  StaffPermissionSummary,
  StaffRole,
} from "./types.ts";

export type PermissionGroupKey =
  "inventory" | "billing" | "sales" | "customers" | "suppliers" | "reports";

export type ConfigurablePermissionKey =
  // Inventory
  | "inventory.view_products"
  | "inventory.add_products"
  | "inventory.edit_products"
  | "inventory.archive_products"
  | "inventory.view_wholesale_price"
  | "inventory.edit_selling_price"
  | "inventory.adjust_stock"
  | "inventory.manage_damaged_stock"
  // Billing
  | "billing.create_bill"
  | "billing.apply_discount"
  | "billing.override_selling_price"
  | "billing.create_credit_bill"
  | "billing.cancel_bill"
  | "billing.reprint_invoice"
  // Sales
  | "sales.view_own_sales"
  | "sales.view_all_sales"
  | "sales.process_sales_returns"
  | "sales.process_refunds"
  | "sales.product_exchange"
  // Customers
  | "customers.view_customers"
  | "customers.add_customers"
  | "customers.edit_customers"
  | "customers.view_outstanding"
  | "customers.receive_payments"
  | "customers.view_customer_ledger"
  // Suppliers & Purchases
  | "suppliers.view_suppliers"
  | "suppliers.add_suppliers"
  | "suppliers.create_purchase"
  | "suppliers.receive_goods"
  | "suppliers.record_supplier_payments"
  // Reports
  | "reports.view_permitted_sales_reports"
  | "reports.view_stock_reports"
  | "reports.export_permitted_reports";

export type OwnerOnlyPermissionKey =
  | "restricted.purchase_cost"
  | "restricted.profit_and_margin"
  | "restricted.sensitive_financial_reports"
  | "restricted.staff_management"
  | "restricted.permission_management"
  | "restricted.business_settings"
  | "restricted.backup_and_restore"
  | "restricted.security_settings";

export type FinancialFieldKey =
  | "purchase_cost"
  | "profit_margin"
  | "wholesale_price"
  | "customer_outstanding"
  | "sensitive_financial_report";

export type PermissionPresetId =
  "basic_employee" | "billing_staff" | "inventory_staff" | "custom";

export type GranularPermissionMap = Record<ConfigurablePermissionKey, boolean>;

export interface PermissionDefinition {
  key: ConfigurablePermissionKey;
  group: PermissionGroupKey;
  label: string;
  description: string;
  sensitive?: boolean;
  /** All listed keys must be ON when this permission is enabled. */
  requires?: readonly ConfigurablePermissionKey[];
  /** At least one of these keys must be ON (for composite dependencies like Export). */
  requiresAny?: readonly ConfigurablePermissionKey[];
}

export interface LockedPermissionDefinition {
  key: OwnerOnlyPermissionKey;
  label: string;
  reason: string;
}

export const PERMISSION_GROUPS: ReadonlyArray<{
  key: PermissionGroupKey;
  label: string;
}> = [
  { key: "inventory", label: "Inventory" },
  { key: "billing", label: "Billing" },
  { key: "sales", label: "Sales" },
  { key: "customers", label: "Customers" },
  { key: "suppliers", label: "Suppliers & Purchases" },
  { key: "reports", label: "Reports" },
];

export const PERMISSION_DEFINITIONS: readonly PermissionDefinition[] = [
  // Inventory
  {
    key: "inventory.view_products",
    group: "inventory",
    label: "View Products",
    description: "Browse product list, grid, photos, and stock status.",
  },
  {
    key: "inventory.add_products",
    group: "inventory",
    label: "Add Products",
    description: "Create new catalog items with required name and photo.",
    requires: ["inventory.view_products"],
  },
  {
    key: "inventory.edit_products",
    group: "inventory",
    label: "Edit Products",
    description: "Update product details, specs, and photos.",
    requires: ["inventory.view_products"],
  },
  {
    key: "inventory.archive_products",
    group: "inventory",
    label: "Archive Products",
    description: "Archive discontinued products without deleting history.",
    sensitive: true,
    requires: ["inventory.view_products"],
  },
  {
    key: "inventory.view_wholesale_price",
    group: "inventory",
    label: "View Wholesale Price",
    description: "Show wholesale selling prices where permitted.",
    requires: ["inventory.view_products"],
  },
  {
    key: "inventory.edit_selling_price",
    group: "inventory",
    label: "Edit Selling Price",
    description: "Update retail and wholesale selling prices.",
    sensitive: true,
    requires: ["inventory.view_products", "inventory.edit_products"],
  },
  {
    key: "inventory.adjust_stock",
    group: "inventory",
    label: "Adjust Stock",
    description: "Record counted stock adjustments or manual stock levels.",
    sensitive: true,
    requires: ["inventory.view_products"],
  },
  {
    key: "inventory.manage_damaged_stock",
    group: "inventory",
    label: "Manage Damaged Stock",
    description: "Mark and review damaged stock items.",
    sensitive: true,
    requires: ["inventory.view_products"],
  },

  // Billing
  {
    key: "billing.create_bill",
    group: "billing",
    label: "Create Bill",
    description: "Create standard paid retail/counter bills.",
    requires: ["inventory.view_products"],
  },
  {
    key: "billing.apply_discount",
    group: "billing",
    label: "Apply Discount",
    description: "Apply line-item or bill-level discounts.",
    sensitive: true,
    requires: ["billing.create_bill"],
  },
  {
    key: "billing.override_selling_price",
    group: "billing",
    label: "Override Selling Price",
    description: "Temporarily change item selling price during billing.",
    sensitive: true,
    requires: ["billing.create_bill"],
  },
  {
    key: "billing.create_credit_bill",
    group: "billing",
    label: "Create Credit Bill",
    description: "Save unpaid or partially paid credit bills for customers.",
    sensitive: true,
    requires: ["billing.create_bill", "customers.view_customers"],
  },
  {
    key: "billing.cancel_bill",
    group: "billing",
    label: "Cancel Bill",
    description: "Cancel completed bills with audit reason.",
    sensitive: true,
    requires: ["sales.view_own_sales"],
  },
  {
    key: "billing.reprint_invoice",
    group: "billing",
    label: "Reprint Invoice",
    description: "Reprint or share previously issued invoice copies.",
    requiresAny: ["sales.view_own_sales", "sales.view_all_sales"],
  },

  // Sales
  {
    key: "sales.view_own_sales",
    group: "sales",
    label: "View Own Sales",
    description: "View invoices created by this staff member.",
  },
  {
    key: "sales.view_all_sales",
    group: "sales",
    label: "View All Sales",
    description: "View all shop invoices across staff.",
    sensitive: true,
    requires: ["sales.view_own_sales"],
  },
  {
    key: "sales.process_sales_returns",
    group: "sales",
    label: "Process Sales Returns",
    description: "Record customer item returns against invoices.",
    sensitive: true,
    requiresAny: ["sales.view_own_sales", "sales.view_all_sales"],
  },
  {
    key: "sales.process_refunds",
    group: "sales",
    label: "Process Refunds",
    description: "Issue cash/UPI refunds for eligible returns.",
    sensitive: true,
    requires: ["sales.process_sales_returns"],
  },
  {
    key: "sales.product_exchange",
    group: "sales",
    label: "Product Exchange",
    description: "Exchange returned items for replacement parts.",
    requires: ["sales.process_sales_returns", "inventory.view_products"],
  },

  // Customers
  {
    key: "customers.view_customers",
    group: "customers",
    label: "View Customers",
    description: "Search and view customer directory details.",
  },
  {
    key: "customers.add_customers",
    group: "customers",
    label: "Add Customers",
    description: "Register new retail or wholesale customers.",
    requires: ["customers.view_customers"],
  },
  {
    key: "customers.edit_customers",
    group: "customers",
    label: "Edit Customers",
    description: "Update customer contact and address details.",
    requires: ["customers.view_customers"],
  },
  {
    key: "customers.view_outstanding",
    group: "customers",
    label: "View Outstanding",
    description: "View customer credit balances and due bills.",
    sensitive: true,
    requires: ["customers.view_customers"],
  },
  {
    key: "customers.receive_payments",
    group: "customers",
    label: "Receive Payments",
    description: "Collect Cash/UPI payments against customer dues.",
    sensitive: true,
    requires: ["customers.view_customers", "customers.view_outstanding"],
  },
  {
    key: "customers.view_customer_ledger",
    group: "customers",
    label: "View Customer Ledger",
    description: "Read chronological customer debit/receipt history.",
    sensitive: true,
    requires: ["customers.view_customers", "customers.view_outstanding"],
  },

  // Suppliers & Purchases
  {
    key: "suppliers.view_suppliers",
    group: "suppliers",
    label: "View Suppliers",
    description: "View supplier contacts and active status.",
  },
  {
    key: "suppliers.add_suppliers",
    group: "suppliers",
    label: "Add Suppliers",
    description: "Create new supplier records.",
    requires: ["suppliers.view_suppliers"],
  },
  {
    key: "suppliers.create_purchase",
    group: "suppliers",
    label: "Create Purchase",
    description: "Draft purchase orders without exposing profit margins.",
    sensitive: true,
    requires: ["suppliers.view_suppliers", "inventory.view_products"],
  },
  {
    key: "suppliers.receive_goods",
    group: "suppliers",
    label: "Receive Goods",
    description: "Mark incoming stock quantities received from suppliers.",
    sensitive: true,
    requires: ["suppliers.view_suppliers", "inventory.view_products"],
  },
  {
    key: "suppliers.record_supplier_payments",
    group: "suppliers",
    label: "Record Supplier Payments",
    description: "Record outgoing payments to suppliers.",
    sensitive: true,
    requires: ["suppliers.view_suppliers"],
  },

  // Reports
  {
    key: "reports.view_permitted_sales_reports",
    group: "reports",
    label: "View Permitted Sales Reports",
    description: "View non-confidential sales counts and summaries.",
  },
  {
    key: "reports.view_stock_reports",
    group: "reports",
    label: "View Stock Reports",
    description: "View low-stock, out-of-stock, and movement summaries.",
  },
  {
    key: "reports.export_permitted_reports",
    group: "reports",
    label: "Export Permitted Reports",
    description: "Download permitted CSV/summary exports.",
    sensitive: true,
    requiresAny: [
      "reports.view_permitted_sales_reports",
      "reports.view_stock_reports",
    ],
  },
];

export const OWNER_ONLY_PERMISSIONS: readonly LockedPermissionDefinition[] = [
  {
    key: "restricted.purchase_cost",
    label: "Purchase Cost",
    reason: "Purchase prices and landing costs remain permanently owner-only.",
  },
  {
    key: "restricted.profit_and_margin",
    label: "Profit & Margin Information",
    reason: "Profit amounts and gross margins are restricted to the Owner.",
  },
  {
    key: "restricted.sensitive_financial_reports",
    label: "Sensitive Financial Reports",
    reason: "Owner-only financial summaries cannot be delegated.",
  },
  {
    key: "restricted.staff_management",
    label: "Staff Management",
    reason: "Only the Owner can add, edit, deactivate, or reactivate staff.",
  },
  {
    key: "restricted.permission_management",
    label: "Permission Management",
    reason: "Employees cannot modify or escalate their own permissions.",
  },
  {
    key: "restricted.business_settings",
    label: "Business Settings",
    reason: "Shop identity, billing defaults, and global rules are owner-only.",
  },
  {
    key: "restricted.backup_and_restore",
    label: "Backup & Restore",
    reason: "Database backups and recovery controls require Owner authority.",
  },
  {
    key: "restricted.security_settings",
    label: "Security Settings",
    reason: "Session revocation and account security settings are owner-only.",
  },
];

export const PERMISSION_BY_KEY: Record<
  ConfigurablePermissionKey,
  PermissionDefinition
> = Object.fromEntries(PERMISSION_DEFINITIONS.map((d) => [d.key, d])) as Record<
  ConfigurablePermissionKey,
  PermissionDefinition
>;

export function createEmptyPermissionMap(value = false): GranularPermissionMap {
  return Object.fromEntries(
    PERMISSION_DEFINITIONS.map((d) => [d.key, value]),
  ) as GranularPermissionMap;
}

export const PERMISSION_PRESETS: ReadonlyArray<{
  id: Exclude<PermissionPresetId, "custom">;
  label: string;
  description: string;
  build: () => GranularPermissionMap;
}> = [
  {
    id: "basic_employee",
    label: "Basic Employee",
    description:
      "Least-privilege access: view products, view customers, and view own sales.",
    build: () => ({
      ...createEmptyPermissionMap(false),
      "inventory.view_products": true,
      "sales.view_own_sales": true,
      "customers.view_customers": true,
    }),
  },
  {
    id: "billing_staff",
    label: "Billing Staff",
    description:
      "Counter billing, reprints, customer registration, and own sales history.",
    build: () => ({
      ...createEmptyPermissionMap(false),
      "inventory.view_products": true,
      "inventory.view_wholesale_price": true,
      "billing.create_bill": true,
      "billing.reprint_invoice": true,
      "sales.view_own_sales": true,
      "customers.view_customers": true,
      "customers.add_customers": true,
      "reports.view_permitted_sales_reports": true,
    }),
  },
  {
    id: "inventory_staff",
    label: "Inventory Staff",
    description:
      "Catalog updates, stock adjustments, damaged stock, goods receipt, and stock reports.",
    build: () => ({
      ...createEmptyPermissionMap(false),
      "inventory.view_products": true,
      "inventory.add_products": true,
      "inventory.edit_products": true,
      "inventory.adjust_stock": true,
      "inventory.manage_damaged_stock": true,
      "suppliers.view_suppliers": true,
      "suppliers.receive_goods": true,
      "reports.view_stock_reports": true,
    }),
  },
];

export function getPresetMap(
  presetId: Exclude<PermissionPresetId, "custom">,
): GranularPermissionMap {
  const found = PERMISSION_PRESETS.find((p) => p.id === presetId);
  return found ? found.build() : createEmptyPermissionMap(false);
}

export function detectPermissionPreset(
  map: GranularPermissionMap,
): PermissionPresetId {
  for (const preset of PERMISSION_PRESETS) {
    const template = preset.build();
    const matches = PERMISSION_DEFINITIONS.every(
      (def) => Boolean(map[def.key]) === Boolean(template[def.key]),
    );
    if (matches) return preset.id;
  }
  return "custom";
}

/**
 * Derives a compact Phase 17.1 summary from a granular permission map.
 */
export function summarizePermissionMap(
  map: GranularPermissionMap,
  role: StaffRole,
): StaffPermissionSummary {
  if (role === "owner") {
    return {
      canManageProducts: true,
      canEditSellingPrices: true,
      canManageStock: true,
      canViewPurchaseCosts: true,
      canAccessBilling: true,
      canAccessCustomers: true,
      canAccessSuppliers: true,
      canViewReports: true,
      canManageStaff: true,
    };
  }
  return {
    canManageProducts:
      Boolean(map["inventory.add_products"]) ||
      Boolean(map["inventory.edit_products"]),
    canEditSellingPrices: Boolean(map["inventory.edit_selling_price"]),
    canManageStock:
      Boolean(map["inventory.adjust_stock"]) ||
      Boolean(map["inventory.manage_damaged_stock"]),
    canViewPurchaseCosts: false, // Permanently owner-only
    canAccessBilling: Boolean(map["billing.create_bill"]),
    canAccessCustomers: Boolean(map["customers.view_customers"]),
    canAccessSuppliers: Boolean(map["suppliers.view_suppliers"]),
    canViewReports:
      Boolean(map["reports.view_permitted_sales_reports"]) ||
      Boolean(map["reports.view_stock_reports"]),
    canManageStaff: false, // Permanently owner-only
  };
}

/**
 * Safely returns effective permissions for a member:
 * - Inactive accounts receive ZERO permissions.
 * - Owners receive all configurable permissions.
 * - Employees receive their explicit granular map (defaults to Basic Employee if missing).
 */
export function getEffectivePermissions(
  member: Pick<StaffMember, "role" | "status" | "permissionMap">,
): GranularPermissionMap {
  if (member.status !== "active") {
    return createEmptyPermissionMap(false);
  }
  if (member.role === "owner") {
    return createEmptyPermissionMap(true);
  }
  const base = createEmptyPermissionMap(false);
  const stored = member.permissionMap;
  if (!stored) {
    return getPresetMap("basic_employee");
  }
  for (const def of PERMISSION_DEFINITIONS) {
    base[def.key] = Boolean(stored[def.key]);
  }
  return base;
}

/**
 * Checks whether a member can perform a specific action key.
 * - Denies unknown keys by default.
 * - Denies inactive accounts.
 * - Enforces permanently owner-only keys.
 */
export function canPerformAction(
  member: Pick<StaffMember, "role" | "status" | "permissionMap">,
  permissionKey: string,
): boolean {
  if (member.status !== "active") return false;
  if (OWNER_ONLY_PERMISSIONS.some((p) => p.key === permissionKey)) {
    return member.role === "owner";
  }
  if (!(permissionKey in PERMISSION_BY_KEY)) {
    return false; // Deny unknown permissions by default!
  }
  if (member.role === "owner") return true;
  const eff = getEffectivePermissions(member);
  return Boolean(eff[permissionKey as ConfigurablePermissionKey]);
}

export function canAccessModule(
  member: Pick<StaffMember, "role" | "status" | "permissionMap">,
  moduleId:
    | PermissionGroupKey
    | "staff"
    | "permissions"
    | "settings"
    | "backup"
    | "security",
): boolean {
  if (member.status !== "active") return false;
  if (
    moduleId === "staff" ||
    moduleId === "permissions" ||
    moduleId === "settings" ||
    moduleId === "backup" ||
    moduleId === "security"
  ) {
    return member.role === "owner";
  }
  if (member.role === "owner") return true;
  const eff = getEffectivePermissions(member);
  return PERMISSION_DEFINITIONS.some((d) => d.group === moduleId && eff[d.key]);
}

export function canViewFinancialField(
  member: Pick<StaffMember, "role" | "status" | "permissionMap">,
  field: FinancialFieldKey,
): boolean {
  if (member.status !== "active") return false;
  if (member.role === "owner") return true;
  const eff = getEffectivePermissions(member);
  switch (field) {
    case "purchase_cost":
    case "profit_margin":
    case "sensitive_financial_report":
      return false; // Permanently owner-only!
    case "wholesale_price":
      return eff["inventory.view_wholesale_price"];
    case "customer_outstanding":
      return eff["customers.view_outstanding"];
    default:
      return false;
  }
}

export interface PermissionToggleResult {
  next: GranularPermissionMap;
  autoEnabled: ConfigurablePermissionKey[];
  autoDisabled: ConfigurablePermissionKey[];
  notes: string[];
}

/**
 * Toggles a permission while enforcing logical dependencies.
 * - Enabling a permission automatically enables its required prerequisites.
 * - Disabling a prerequisite automatically disables permissions that depend on it.
 * - Never enables unrelated sensitive permissions automatically.
 */
export function togglePermissionWithDependencies(
  current: GranularPermissionMap,
  targetKey: ConfigurablePermissionKey,
  enabled: boolean,
): PermissionToggleResult {
  const next: GranularPermissionMap = { ...current, [targetKey]: enabled };
  const autoEnabled: ConfigurablePermissionKey[] = [];
  const autoDisabled: ConfigurablePermissionKey[] = [];
  const notes: string[] = [];

  if (enabled) {
    const queue: ConfigurablePermissionKey[] = [targetKey];
    while (queue.length > 0) {
      const k = queue.shift()!;
      const def = PERMISSION_BY_KEY[k];
      for (const req of def.requires ?? []) {
        if (!next[req]) {
          next[req] = true;
          autoEnabled.push(req);
          notes.push(
            `Enabled "${PERMISSION_BY_KEY[req].label}" (required by "${def.label}").`,
          );
          queue.push(req);
        }
      }
      if (def.requiresAny && def.requiresAny.length > 0) {
        const hasAny = def.requiresAny.some((rk) => next[rk]);
        if (!hasAny) {
          const fallback = def.requiresAny[0]!;
          next[fallback] = true;
          autoEnabled.push(fallback);
          notes.push(
            `Enabled "${PERMISSION_BY_KEY[fallback].label}" (required by "${def.label}").`,
          );
          queue.push(fallback);
        }
      }
    }
  } else {
    let changed = true;
    while (changed) {
      changed = false;
      for (const def of PERMISSION_DEFINITIONS) {
        if (!next[def.key]) continue;
        const missingReq = (def.requires ?? []).some((req) => !next[req]);
        const missingAny =
          def.requiresAny &&
          def.requiresAny.length > 0 &&
          !def.requiresAny.some((rk) => next[rk]);
        if (missingReq || missingAny) {
          next[def.key] = false;
          autoDisabled.push(def.key);
          notes.push(
            `Disabled "${def.label}" because a required permission was turned off.`,
          );
          changed = true;
        }
      }
    }
  }

  return { next, autoEnabled, autoDisabled, notes };
}

export interface PermissionChangesDiff {
  granted: PermissionDefinition[];
  revoked: PermissionDefinition[];
  hasSensitiveChanges: boolean;
}

export function getPermissionChanges(
  previous: GranularPermissionMap,
  next: GranularPermissionMap,
): PermissionChangesDiff {
  const granted: PermissionDefinition[] = [];
  const revoked: PermissionDefinition[] = [];
  for (const def of PERMISSION_DEFINITIONS) {
    const before = Boolean(previous[def.key]);
    const after = Boolean(next[def.key]);
    if (!before && after) granted.push(def);
    if (before && !after) revoked.push(def);
  }
  const hasSensitiveChanges = [...granted, ...revoked].some((d) => d.sensitive);
  return { granted, revoked, hasSensitiveChanges };
}
