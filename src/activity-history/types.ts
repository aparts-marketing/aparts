import type { UserRole } from "../more/menuConfig.ts";

export type { UserRole };

export type AuditModule =
  | "inventory"
  | "billing_sales"
  | "customers_payments"
  | "suppliers_purchases"
  | "staff_security"
  | "system";

export const AUDIT_MODULE_LABELS: Record<AuditModule, string> = {
  inventory: "Inventory",
  billing_sales: "Billing & Sales",
  customers_payments: "Customers & Payments",
  suppliers_purchases: "Suppliers & Purchases",
  staff_security: "Staff & Security",
  system: "System",
};

export type AuditActionType =
  // Inventory
  | "product_created"
  | "product_edited"
  | "product_archived"
  | "product_restored"
  | "price_changed"
  | "category_changed"
  | "opening_stock"
  | "stock_adjustment"
  | "damaged_stock"
  // Billing & Sales
  | "bill_created"
  | "discount_applied"
  | "price_overridden"
  | "invoice_cancelled"
  | "sales_return"
  | "refund_exchange"
  // Customers & Payments
  | "customer_created"
  | "customer_updated"
  | "credit_sale"
  | "payment_received"
  | "opening_balance_adjusted"
  // Suppliers & Purchases
  | "supplier_created"
  | "supplier_updated"
  | "purchase_recorded"
  | "goods_received"
  | "supplier_payment"
  // Staff & Security
  | "staff_created"
  | "staff_deactivated"
  | "permission_changed"
  | "login_event"
  | "logout_event"
  | "security_changed"
  // System
  | "settings_changed"
  | "backup_event"
  | "restore_event"
  | "sync_conflict_resolved";

export const AUDIT_ACTION_LABELS: Record<AuditActionType, string> = {
  product_created: "Product Created",
  product_edited: "Product Edited",
  product_archived: "Product Archived",
  product_restored: "Product Restored",
  price_changed: "Price Changed",
  category_changed: "Category Changed",
  opening_stock: "Opening Stock",
  stock_adjustment: "Stock Adjustment",
  damaged_stock: "Damaged Stock",
  bill_created: "Bill Created",
  discount_applied: "Discount Applied",
  price_overridden: "Selling Price Overridden",
  invoice_cancelled: "Invoice Cancelled",
  sales_return: "Sales Return",
  refund_exchange: "Refund & Exchange",
  customer_created: "Customer Created",
  customer_updated: "Customer Updated",
  credit_sale: "Credit Sale",
  payment_received: "Payment Received",
  opening_balance_adjusted: "Opening Balance Adjustment",
  supplier_created: "Supplier Created",
  supplier_updated: "Supplier Updated",
  purchase_recorded: "Purchase Recorded",
  goods_received: "Goods Received",
  supplier_payment: "Supplier Payment",
  staff_created: "Staff Created",
  staff_deactivated: "Staff Deactivated",
  permission_changed: "Permission Changed",
  login_event: "Login",
  logout_event: "Logout",
  security_changed: "Security Change",
  settings_changed: "Settings Changed",
  backup_event: "Backup Created",
  restore_event: "Backup Restored",
  sync_conflict_resolved: "Sync Conflict Resolved",
};

export type SensitiveCategory =
  | "price_override"
  | "discount"
  | "stock_reduction"
  | "invoice_cancellation"
  | "refund"
  | "permission_change"
  | "account_deactivation"
  | "backup_restore";

export type AuditDatePreset =
  "all" | "today" | "yesterday" | "last_7_days" | "this_month" | "custom";

export const AUDIT_DATE_PRESET_LABELS: Record<AuditDatePreset, string> = {
  all: "All Dates",
  today: "Today",
  yesterday: "Yesterday",
  last_7_days: "Last 7 Days",
  this_month: "This Month",
  custom: "Custom Range",
};

export interface AuditFieldChange {
  field: string;
  previous: string | null;
  updated: string | null;
  /** Optional difference summary (e.g. "-5", "+₹100") */
  difference?: string;
  /** True when the field holds sensitive purchase cost/profit info */
  isFinancialCost?: boolean;
}

/**
 * Immutable read-only audit event record.
 * Passwords, PINs, tokens, and secrets MUST never be stored in any field.
 */
export interface AuditEvent {
  readonly id: string;
  readonly eventKey: string;
  readonly timestampIso: string;
  /** YYYY-MM-DD in shop local timezone (Asia/Kolkata) */
  readonly date: string;
  /** Display time (e.g. "11:42 AM") */
  readonly timeLabel: string;
  readonly staffId: string;
  readonly staffName: string;
  readonly staffRole: UserRole | "system";
  readonly module: AuditModule;
  readonly action: AuditActionType;
  /** Related entity label (e.g. "Gas Lighter", "Malabar Home Care") */
  readonly entityName: string;
  /** Optional SKU or identifier for searching */
  readonly entitySku?: string;
  /** Transaction / invoice / record reference (e.g. "INV-2046") */
  readonly reference: string;
  /** Short one-line change summary for timeline rows */
  readonly summary: string;
  /** Structured before/after values highlighted in the details sheet */
  readonly changes: readonly AuditFieldChange[];
  /** Optional business reason recorded for the event */
  readonly reason?: string;
  /** Optional device / sync metadata (never raw IP or secrets) */
  readonly deviceLabel?: string;
  readonly syncStatus?: "local_only" | "synced" | "conflict_resolved";
  /** True when the event involves a sensitive review category */
  readonly isSensitive: boolean;
  readonly sensitiveCategory?: SensitiveCategory;
  /** True when the event references purchase cost / profit / supplier dues */
  readonly containsSensitiveFinancials?: boolean;
  /** Optional callback target route for future integration */
  readonly relatedTarget?: {
    module: AuditModule;
    reference: string;
  };
}

export interface AuditFilters {
  query: string;
  staffId: string; // "all" or specific staffId
  module: AuditModule | "all";
  action: AuditActionType | "all";
  sensitiveOnly: boolean;
  datePreset: AuditDatePreset;
  customStart: string;
  customEnd: string;
  sortOrder: "newest" | "oldest";
}

export interface AuditStaffOption {
  id: string;
  name: string;
  role: UserRole | "system";
}

/** Read-only integration adapter for Phase 17 permission history and all modules. */
export interface ActivityHistoryAdapters {
  events?: readonly AuditEvent[];
  permissionChangeEvents?: readonly AuditEvent[];
  referenceToday?: string;
  isDemoData?: boolean;
  onNavigateToRecord?: (target: {
    module: AuditModule;
    reference: string;
  }) => void;
}
