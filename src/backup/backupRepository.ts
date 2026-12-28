import { sampleInventoryProducts } from "../inventory/inventoryData.ts";
import { SAMPLE_BILLING_CUSTOMERS } from "../billing/checkoutLogic.ts";
import {
  SAMPLE_RETURNABLE_INVOICES,
  SAMPLE_SALES_RETURNS,
} from "../sales-returns/sampleData.ts";
import { DEMO_AUDIT_EVENTS } from "../activity-history/sampleData.ts";
import {
  DEMO_DAMAGED_STOCK,
  DEMO_STOCK_ADJUSTMENTS,
} from "../reports/phase162Data.ts";
import { DEMO_REPORTS_DATASET } from "../reports/sampleData.ts";
import type {
  BackupHistoryEntry,
  BackupModuleDescriptor,
  BackupModuleId,
  BackupPendingSyncAdapter,
  BackupSummarySnapshot,
} from "./backupTypes.ts";

/** Isolated localStorage key for backup metadata history only (never raw business data). */
export const BACKUP_HISTORY_STORAGE_KEY = "aparts.backup.history.v1";

function estimateJsonBytes(value: unknown): number {
  try {
    return JSON.stringify(value).length;
  } catch {
    return 0;
  }
}

export function loadBackupHistory(): BackupHistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(BACKUP_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as BackupHistoryEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBackupHistoryEntry(entry: BackupHistoryEntry): BackupHistoryEntry[] {
  const next = [entry, ...loadBackupHistory()].slice(0, 20);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(BACKUP_HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues; download already succeeded.
    }
  }
  return next;
}

export interface CollectedBackupDataset {
  modules: BackupModuleDescriptor[];
  recordsByModule: Partial<Record<BackupModuleId, readonly Record<string, unknown>[]>>;
  unsyncedCount: number | null;
}

/**
 * Collects read-only data from existing public module exports and optional adapters.
 * Never mutates or deletes any business data and marks unavailable modules honestly.
 */
export function collectAvailableBackupData(
  pendingSyncAdapter?: BackupPendingSyncAdapter,
): CollectedBackupDataset {
  const products = sampleInventoryProducts.map((p) => ({
    sku: p.sku,
    name: p.name,
    category: p.category,
    retailPricePaise: p.retailPricePaise,
    wholesalePricePaise: p.wholesalePricePaise,
    archived: Boolean(p.archived),
  }));

  const stockItems = [
    ...sampleInventoryProducts.map((p) => ({
      recordType: "stock_state",
      sku: p.sku,
      stock: p.stock,
    })),
    ...DEMO_STOCK_ADJUSTMENTS.map((a) => ({
      recordType: "stock_adjustment",
      ...a,
    })),
  ];

  const customersPayments = [
    ...SAMPLE_BILLING_CUSTOMERS.map((c) => ({
      recordType: "customer",
      ...c,
    })),
    ...DEMO_REPORTS_DATASET.customerCollections.map((p) => ({
      recordType: "customer_payment",
      ...p,
    })),
  ];

  const suppliersPurchases = [
    ...DEMO_REPORTS_DATASET.purchases.map((p) => ({
      recordType: "purchase_bill",
      ...p,
    })),
    ...DEMO_REPORTS_DATASET.supplierPayments.map((sp) => ({
      recordType: "supplier_payment",
      ...sp,
    })),
  ];

  const salesAndReturns = [
    ...SAMPLE_RETURNABLE_INVOICES.map((s) => ({
      recordType: "sale_invoice",
      ...s,
    })),
    ...SAMPLE_SALES_RETURNS.map((r) => ({
      recordType: "sales_return",
      ...r,
    })),
  ];

  const damagedStock = DEMO_DAMAGED_STOCK.map((d) => ({ ...d }));

  const shopSettings = [
    {
      key: "appProfile",
      businessName: "APARTS Marketing",
      timezone: "Asia/Kolkata",
      currency: "INR",
      isDemoConfig: true,
    },
  ];

  const activityHistory = DEMO_AUDIT_EVENTS.map((ev) => ({ ...ev }));

  const hasSyncAdapter = Boolean(pendingSyncAdapter);
  const pendingRecords = pendingSyncAdapter
    ? pendingSyncAdapter.getPendingRecords()
    : [];
  const unsyncedCount = pendingSyncAdapter
    ? pendingSyncAdapter.getPendingCount()
    : null;

  const recordsByModule: Partial<Record<BackupModuleId, readonly Record<string, unknown>[]>> = {
    products_categories: products,
    inventory_stock: stockItems,
    customers_payments: customersPayments,
    suppliers_purchases: suppliersPurchases,
    sales_returns: salesAndReturns,
    damaged_stock: damagedStock,
    shop_settings: shopSettings,
    activity_history: activityHistory,
    ...(hasSyncAdapter ? { pending_sync: pendingRecords } : {}),
  };

  const modules: BackupModuleDescriptor[] = [
    {
      id: "products_categories",
      label: "Products & Categories",
      description: "Catalog items, SKUs, categories & selling prices",
      available: true,
      recordCount: products.length,
      estimatedBytes: estimateJsonBytes(products),
    },
    {
      id: "inventory_stock",
      label: "Inventory & Stock Movements",
      description: "Current stock states & sample adjustment history",
      available: true,
      recordCount: stockItems.length,
      estimatedBytes: estimateJsonBytes(stockItems),
    },
    {
      id: "customers_payments",
      label: "Customers & Credit Payments",
      description: "Customer directory & recorded credit collections",
      available: true,
      recordCount: customersPayments.length,
      estimatedBytes: estimateJsonBytes(customersPayments),
    },
    {
      id: "suppliers_purchases",
      label: "Suppliers & Purchases",
      description: "Sample purchase bills & supplier payment records",
      available: true,
      recordCount: suppliersPurchases.length,
      estimatedBytes: estimateJsonBytes(suppliersPurchases),
    },
    {
      id: "sales_returns",
      label: "Sales & Returns",
      description: "Posted sample invoices & sales return records",
      available: true,
      recordCount: salesAndReturns.length,
      estimatedBytes: estimateJsonBytes(salesAndReturns),
    },
    {
      id: "damaged_stock",
      label: "Damaged Stock",
      description: "Damaged & quarantined stock records",
      available: true,
      recordCount: damagedStock.length,
      estimatedBytes: estimateJsonBytes(damagedStock),
    },
    {
      id: "shop_settings",
      label: "Shop Settings",
      description: "Non-sensitive timezone, currency & app metadata",
      available: true,
      recordCount: shopSettings.length,
      estimatedBytes: estimateJsonBytes(shopSettings),
    },
    {
      id: "activity_history",
      label: "Activity History",
      description: "Read-only audit trail events (secrets stripped)",
      available: true,
      recordCount: activityHistory.length,
      estimatedBytes: estimateJsonBytes(activityHistory),
    },
    {
      id: "pending_sync",
      label: "Pending Sync Operations",
      description: "Queued offline records via optional Phase 20 adapter",
      available: hasSyncAdapter,
      recordCount: pendingRecords.length,
      estimatedBytes: hasSyncAdapter ? estimateJsonBytes(pendingRecords) : 0,
      unavailableReason: hasSyncAdapter
        ? undefined
        : "Optional sync adapter not connected in this view.",
    },
  ];

  return { modules, recordsByModule, unsyncedCount };
}

export function buildBackupSummarySnapshot(
  dataset: CollectedBackupDataset,
  history: readonly BackupHistoryEntry[],
): BackupSummarySnapshot {
  const available = dataset.modules.filter((m) => m.available);
  const latest = history[0] ?? null;

  return {
    lastBackupAt: latest ? latest.createdAt : null,
    lastBackupStatus: latest ? latest.status : "never",
    totalAvailableRecords: available.reduce((s, m) => s + m.recordCount, 0),
    totalEstimatedBytes: available.reduce((s, m) => s + m.estimatedBytes, 0),
    unsyncedCount: dataset.unsyncedCount,
    modules: dataset.modules,
    history,
  };
}
