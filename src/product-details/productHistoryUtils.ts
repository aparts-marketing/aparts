import { formatINRPaise, MASKED_AMOUNT } from "../home/CurrencyFormatter.ts";
import type { UserRole } from "../more/menuConfig.ts";
import type { EditProductFormValues } from "./editProductTypes.ts";
import type {
  ProductActivityType,
  ProductHistoryDatePreset,
  ProductHistoryEntry,
  ProductHistoryFieldDiff,
  ProductHistoryFilterResult,
  ProductHistoryFilterState,
  ProductHistoryTab,
  ProductPriceHistoryType,
} from "./productHistoryTypes.ts";
import type { ProductDetailsRecord } from "./types.ts";

export const HISTORY_TAB_OPTIONS: ReadonlyArray<{
  value: ProductHistoryTab;
  label: string;
}> = [
  { value: "all", label: "All Activity" },
  { value: "purchases", label: "Purchases" },
  { value: "sales", label: "Sales" },
  { value: "stock_movements", label: "Stock Movements" },
  { value: "price_changes", label: "Price Changes" },
  { value: "product_updates", label: "Product Updates" },
];

export const HISTORY_DATE_PRESETS: ReadonlyArray<{
  value: ProductHistoryDatePreset;
  label: string;
}> = [
  { value: "all", label: "All Dates" },
  { value: "today", label: "Today" },
  { value: "last_7_days", label: "Last 7 Days" },
  { value: "last_30_days", label: "Last 30 Days" },
  { value: "custom", label: "Custom Range" },
];

export const DEFAULT_HISTORY_FILTERS: ProductHistoryFilterState = {
  tab: "all",
  activityType: "all",
  searchQuery: "",
  datePreset: "all",
  customStartDate: "",
  customEndDate: "",
  sortOrder: "newest",
};

export type ActivityTone =
  "brand" | "success" | "warning" | "danger" | "info" | "neutral";

export interface ActivityTypeMeta {
  label: string;
  shortLabel: string;
  tone: ActivityTone;
  tabs: readonly ProductHistoryTab[];
}

export const ACTIVITY_TYPE_META: Record<ProductActivityType, ActivityTypeMeta> =
  {
    product_created: {
      label: "Product created",
      shortLabel: "Created",
      tone: "info",
      tabs: ["all", "product_updates"],
    },
    product_updated: {
      label: "Product updated",
      shortLabel: "Updated",
      tone: "info",
      tabs: ["all", "product_updates"],
    },
    opening_stock: {
      label: "Opening stock",
      shortLabel: "Opening Stock",
      tone: "brand",
      tabs: ["all", "stock_movements"],
    },
    purchase_received: {
      label: "Purchase received",
      shortLabel: "Purchase",
      tone: "success",
      tabs: ["all", "purchases", "stock_movements"],
    },
    sale_completed: {
      label: "Sale completed",
      shortLabel: "Sale",
      tone: "brand",
      tabs: ["all", "sales", "stock_movements"],
    },
    sales_return: {
      label: "Sales return",
      shortLabel: "Sales Return",
      tone: "info",
      tabs: ["all", "sales", "stock_movements"],
    },
    purchase_return: {
      label: "Purchase return",
      shortLabel: "Purchase Return",
      tone: "warning",
      tabs: ["all", "purchases", "stock_movements"],
    },
    stock_adjustment: {
      label: "Stock adjustment",
      shortLabel: "Adjustment",
      tone: "neutral",
      tabs: ["all", "stock_movements"],
    },
    damaged_stock: {
      label: "Damaged stock",
      shortLabel: "Damaged",
      tone: "danger",
      tabs: ["all", "stock_movements"],
    },
    price_updated: {
      label: "Price updated",
      shortLabel: "Price Update",
      tone: "warning",
      tabs: ["all", "price_changes"],
    },
    product_archived: {
      label: "Product archived",
      shortLabel: "Archived",
      tone: "warning",
      tabs: ["all", "product_updates"],
    },
    product_restored: {
      label: "Product restored",
      shortLabel: "Restored",
      tone: "success",
      tabs: ["all", "product_updates"],
    },
  };

export const PRICE_TYPE_LABELS: Record<ProductPriceHistoryType, string> = {
  retail: "Retail Price",
  wholesale: "Wholesale Price",
  mrp: "MRP",
  purchase: "Purchase Price",
};

const OWNER_ONLY_DIFF_FIELDS = new Set([
  "purchasePricePaise",
  "internalNotes",
  "purchasePrice",
  "profitMargin",
]);

/**
 * Formats an ISO timestamp into an Indian local date key (YYYY-MM-DD, Asia/Kolkata).
 */
export function toIndianDateKey(isoOrDate: string | Date): string | null {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return null;
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utc = Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays);
  return new Date(utc).toISOString().slice(0, 10);
}

/**
 * Deduplicates history entries by stable `id`, preserving the first occurrence.
 */
export function dedupeHistoryEntries(
  entries: readonly ProductHistoryEntry[],
): ProductHistoryEntry[] {
  const seen = new Set<string>();
  const result: ProductHistoryEntry[] = [];
  for (const entry of entries) {
    if (!entry?.id || seen.has(entry.id)) continue;
    seen.add(entry.id);
    result.push(entry);
  }
  return result;
}

/**
 * Strictly strips owner-only financial history before rendering, searching,
 * filtering, tooltips, or accessibility labels are produced.
 *
 * Employee ("admin") rules:
 * - Purchase price change entries (`priceType === "purchase"`) are dropped completely.
 * - Purchase receipt / return entries keep stock quantity & supplier reference,
 *   but strip purchase rate, discount, and total monetary values completely.
 * - Product update diffs strip `purchasePricePaise` and `internalNotes`;
 *   if no non-sensitive diffs remain, the entry is dropped completely.
 */
export function projectHistoryEntryForRole(
  entry: ProductHistoryEntry,
  role: UserRole,
): ProductHistoryEntry | null {
  if (role === "owner") return entry;

  if (
    entry.activityType === "price_updated" &&
    entry.priceType === "purchase"
  ) {
    return null;
  }

  if (entry.activityType === "product_updated" && entry.changes) {
    const safeChanges = entry.changes.filter(
      (c) => !OWNER_ONLY_DIFF_FIELDS.has(c.field),
    );
    if (safeChanges.length === 0) return null;
    if (safeChanges.length !== entry.changes.length) {
      return {
        ...entry,
        changes: safeChanges,
      };
    }
  }

  if (
    entry.isOwnerOnlyFinancial ||
    entry.activityType === "purchase_received" ||
    entry.activityType === "purchase_return"
  ) {
    return {
      ...entry,
      unitRatePaise: null,
      discountPaise: null,
      totalAmountPaise: null,
      isOwnerOnlyFinancial: false,
    };
  }

  return entry;
}

export function hasActiveHistoryFilters(
  filters: ProductHistoryFilterState,
): boolean {
  return (
    filters.tab !== "all" ||
    filters.activityType !== "all" ||
    filters.searchQuery.trim().length > 0 ||
    filters.datePreset !== "all" ||
    filters.customStartDate.trim().length > 0 ||
    filters.customEndDate.trim().length > 0 ||
    filters.sortOrder !== "newest"
  );
}

/**
 * Applies RBAC projection FIRST (so restricted values can never be inferred
 * via search or counts), then filters by tab, activity type, reference search,
 * Indian local date range, and deterministic chronological sort.
 */
export function filterAndSortHistoryEntries(
  rawEntries: readonly ProductHistoryEntry[],
  filters: ProductHistoryFilterState,
  role: UserRole,
  referenceNowIso?: string,
): ProductHistoryFilterResult {
  const deduped = dedupeHistoryEntries(rawEntries);
  const roleVisible: ProductHistoryEntry[] = [];
  for (const item of deduped) {
    const projected = projectHistoryEntryForRole(item, role);
    if (projected) roleVisible.push(projected);
  }

  const todayKey =
    toIndianDateKey(referenceNowIso ?? new Date().toISOString()) ??
    new Date().toISOString().slice(0, 10);

  let minDateKey: string | null = null;
  let maxDateKey: string | null = null;

  if (filters.datePreset === "today") {
    minDateKey = todayKey;
    maxDateKey = todayKey;
  } else if (filters.datePreset === "last_7_days") {
    minDateKey = shiftDateKey(todayKey, -6);
    maxDateKey = todayKey;
  } else if (filters.datePreset === "last_30_days") {
    minDateKey = shiftDateKey(todayKey, -29);
    maxDateKey = todayKey;
  } else if (filters.datePreset === "custom") {
    minDateKey = filters.customStartDate.trim() || null;
    maxDateKey = filters.customEndDate.trim() || null;
  }

  const normalizedQuery = filters.searchQuery.trim().toLowerCase();

  const filtered = roleVisible.filter((entry) => {
    const meta = ACTIVITY_TYPE_META[entry.activityType];
    if (filters.tab !== "all" && !meta.tabs.includes(filters.tab)) {
      return false;
    }
    if (
      filters.activityType !== "all" &&
      entry.activityType !== filters.activityType
    ) {
      return false;
    }
    if (normalizedQuery) {
      const haystacks = [
        entry.referenceNumber ?? "",
        entry.partyName ?? "",
        entry.notesOrReason ?? "",
        meta.label,
      ];
      const matched = haystacks.some((h) =>
        h.toLowerCase().includes(normalizedQuery),
      );
      if (!matched) return false;
    }
    if (minDateKey || maxDateKey) {
      const entryKey = toIndianDateKey(entry.timestamp);
      if (!entryKey) return false;
      if (minDateKey && entryKey < minDateKey) return false;
      if (maxDateKey && entryKey > maxDateKey) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    const tA = new Date(a.timestamp).getTime() || 0;
    const tB = new Date(b.timestamp).getTime() || 0;
    if (tA !== tB) {
      return filters.sortOrder === "newest" ? tB - tA : tA - tB;
    }
    return filters.sortOrder === "newest"
      ? b.id.localeCompare(a.id)
      : a.id.localeCompare(b.id);
  });

  return {
    entries: filtered,
    totalVisibleForRole: roleVisible.length,
    hasActiveFilters: hasActiveHistoryFilters(filters),
  };
}

/**
 * Formats an optional price value in history — never converts `null` to `₹0`.
 */
export function formatHistoryAmount(
  paise: number | null | undefined,
  hideAmounts = false,
): string {
  if (hideAmounts) return MASKED_AMOUNT;
  if (paise === null || paise === undefined) return "Not set";
  return formatINRPaise(paise);
}

/**
 * Formats signed price change difference (e.g. "+₹20", "−₹15", "₹0").
 */
export function formatPriceDifference(
  previousPaise: number | null | undefined,
  nextPaise: number | null | undefined,
  hideAmounts = false,
): string | null {
  if (hideAmounts) return MASKED_AMOUNT;
  if (
    previousPaise === null ||
    previousPaise === undefined ||
    nextPaise === null ||
    nextPaise === undefined
  ) {
    return null;
  }
  const diff = nextPaise - previousPaise;
  if (diff === 0) return "₹0";
  const sign = diff > 0 ? "+" : "−";
  return `${sign}${formatINRPaise(Math.abs(diff))}`;
}

export function formatHistoryQuantityDelta(
  entry: ProductHistoryEntry,
): string | null {
  if (entry.movementDirection === "level_change") {
    if (entry.previousManualLevel && entry.updatedManualLevel) {
      return `${entry.previousManualLevel} → ${entry.updatedManualLevel}`;
    }
    return entry.updatedManualLevel ?? null;
  }
  if (typeof entry.quantityChanged !== "number") return null;
  const unit = entry.unit ? ` ${entry.unit}` : " pcs";
  if (entry.quantityChanged > 0) return `+${entry.quantityChanged}${unit}`;
  if (entry.quantityChanged < 0)
    return `−${Math.abs(entry.quantityChanged)}${unit}`;
  return `0${unit}`;
}

export function formatHistoryTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(d);
  } catch {
    return d.toISOString();
  }
}

function summarizePhotosForHistory(
  photos: ReadonlyArray<{ id: string; alt?: string }>,
): string {
  if (photos.length === 0) return "No photos";
  const firstAlt = photos[0]?.alt?.trim();
  const countLabel = `${photos.length} ${photos.length === 1 ? "photo" : "photos"}`;
  return firstAlt ? `${countLabel} (Main: ${firstAlt})` : `${countLabel}`;
}

function formatSpecSnapshot(record: ProductDetailsRecord): string {
  const parts: string[] = [];
  if (record.product.modelNumber) {
    parts.push(`Model: ${record.product.modelNumber}`);
  }
  if (record.partNumber) {
    parts.push(`Part: ${record.partNumber}`);
  }
  for (const attr of record.dynamicAttributes) {
    if (attr.value.trim()) {
      parts.push(`${attr.label}: ${attr.value}`);
    }
  }
  return parts.length > 0 ? parts.join(", ") : "None";
}

function formatThreshold(record: ProductDetailsRecord): string {
  if (record.product.stock.mode !== "counted") return "Manual tracking";
  const t = record.product.stock.lowStockThreshold;
  return typeof t === "number" ? String(t) : "Not set";
}

/**
 * Generates concise, deduplicated history entries for a SUCCESSFUL Phase 09.2
 * product edit save.
 *
 * Rules:
 * - Never generates entries when nothing actually changed.
 * - Never embeds image blobs or Base64 data inside history records.
 * - Emits separate `price_updated` entries for each changed price type
 *   (marking `purchase` price changes as owner-only).
 * - Emits a single `product_updated` entry for all changed non-price fields.
 */
export function buildProductUpdateHistoryEntries(options: {
  original: ProductDetailsRecord;
  updated: ProductDetailsRecord;
  values: EditProductFormValues;
  role: UserRole;
  staffMember: string;
  timestamp: string;
  operationId: string;
}): ProductHistoryEntry[] {
  const { original, updated, role, staffMember, timestamp, operationId } =
    options;
  const sku = updated.product.sku;
  const isOwner = role === "owner";
  const entries: ProductHistoryEntry[] = [];

  // 1. Track Price Changes individually
  const priceChecks: ReadonlyArray<{
    priceType: ProductPriceHistoryType;
    prev: number | null;
    next: number | null;
    ownerOnly: boolean;
  }> = [
    {
      priceType: "retail",
      prev: original.product.retailPricePaise ?? null,
      next: updated.product.retailPricePaise ?? null,
      ownerOnly: false,
    },
    {
      priceType: "wholesale",
      prev: original.product.wholesalePricePaise ?? null,
      next: updated.product.wholesalePricePaise ?? null,
      ownerOnly: false,
    },
    {
      priceType: "mrp",
      prev: original.mrpPaise ?? null,
      next: updated.mrpPaise ?? null,
      ownerOnly: false,
    },
    ...(isOwner
      ? [
          {
            priceType: "purchase" as const,
            prev: original.ownerOnly?.purchasePricePaise ?? null,
            next: updated.ownerOnly?.purchasePricePaise ?? null,
            ownerOnly: true,
          },
        ]
      : []),
  ];

  for (const check of priceChecks) {
    if (check.prev !== check.next) {
      entries.push({
        id: `rec-price-${operationId}-${check.priceType}`,
        sku,
        activityType: "price_updated",
        timestamp,
        referenceNumber: `PRC-${operationId.slice(-6).toUpperCase()}`,
        source: "recorded",
        staffMember,
        notesOrReason: `Updated ${PRICE_TYPE_LABELS[check.priceType]}`,
        priceType: check.priceType,
        previousPricePaise: check.prev,
        newPricePaise: check.next,
        isOwnerOnlyFinancial: check.ownerOnly,
      });
    }
  }

  // 2. Track Non-Price Product Field Updates (readable values only, no blobs!)
  const diffs: ProductHistoryFieldDiff[] = [];

  const pushDiff = (
    field: string,
    label: string,
    prevVal: string,
    nextVal: string,
  ) => {
    if (prevVal !== nextVal) {
      diffs.push({
        field,
        label,
        previousValue: prevVal || "Not set",
        nextValue: nextVal || "Not set",
      });
    }
  };

  pushDiff("name", "Product Name", original.product.name, updated.product.name);
  pushDiff(
    "category",
    "Category",
    original.product.category ?? "Not set",
    updated.product.category ?? "Not set",
  );
  pushDiff(
    "subcategory",
    "Subcategory",
    original.product.subcategory ?? "Not set",
    updated.product.subcategory ?? "Not set",
  );
  pushDiff(
    "brand",
    "Brand",
    original.product.brand ?? "Not set",
    updated.product.brand ?? "Not set",
  );
  pushDiff(
    "specifications",
    "Specifications",
    formatSpecSnapshot(original),
    formatSpecSnapshot(updated),
  );
  const formatCompatibleModels = (
    models: string | readonly string[] | undefined,
  ): string => {
    if (!models) return "None";
    if (Array.isArray(models)) {
      return models.length > 0 ? models.join(", ") : "None";
    }
    return String(models).trim() || "None";
  };

  pushDiff(
    "compatibleModels",
    "Compatible Models",
    formatCompatibleModels(original.product.compatibleModels),
    formatCompatibleModels(updated.product.compatibleModels),
  );

  const prevPhotoIds = original.photos.map((p) => p.id).join("|");
  const nextPhotoIds = updated.photos.map((p) => p.id).join("|");
  if (prevPhotoIds !== nextPhotoIds) {
    diffs.push({
      field: "photos",
      label: "Product Images",
      previousValue: summarizePhotosForHistory(original.photos),
      nextValue: summarizePhotosForHistory(updated.photos),
    });
  }

  if (
    original.product.stock.mode === "counted" &&
    formatThreshold(original) !== formatThreshold(updated)
  ) {
    diffs.push({
      field: "lowStockThreshold",
      label: "Low Stock Threshold",
      previousValue: formatThreshold(original),
      nextValue: formatThreshold(updated),
    });
  }

  pushDiff(
    "description",
    "Description",
    original.description ?? "Not set",
    updated.description ?? "Not set",
  );
  pushDiff(
    "publicNotes",
    "Notes",
    original.publicNotes ?? "Not set",
    updated.publicNotes ?? "Not set",
  );

  if (isOwner) {
    pushDiff(
      "internalNotes",
      "Owner Notes",
      original.ownerOnly?.internalNotes ?? "Not set",
      updated.ownerOnly?.internalNotes ?? "Not set",
    );
  }

  if (diffs.length > 0) {
    entries.push({
      id: `rec-upd-${operationId}`,
      sku,
      activityType: "product_updated",
      timestamp,
      referenceNumber: `UPD-${operationId.slice(-6).toUpperCase()}`,
      source: "recorded",
      staffMember,
      notesOrReason: `Updated ${diffs.length} ${diffs.length === 1 ? "field" : "fields"}`,
      changes: diffs,
    });
  }

  return entries;
}
