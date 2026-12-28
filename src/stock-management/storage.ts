import { sampleInventoryProducts } from "../inventory/inventoryData.ts";
import { buildMovementFromAdjustment, formatReference } from "./stockRules.ts";
import type {
  DamagePhotoItem,
  StockManagedProduct,
  StockManagementState,
  StockMovementRecord,
} from "./types.ts";

export const STOCK_MANAGEMENT_STORAGE_KEY = "aparts.stockManagement.preview.v1";

function buildInitialProducts(): StockManagedProduct[] {
  return sampleInventoryProducts
    .filter((p) => !p.archived)
    .slice(0, 14)
    .map((p) => ({
      sku: p.sku,
      name: p.name,
      category: p.category,
      photo: p.photo,
      unit: "pcs",
      stock:
        p.stock.mode === "counted"
          ? {
              mode: "counted",
              qty: p.stock.qty,
              lowStockThreshold: p.stock.lowStockThreshold,
            }
          : { mode: "manual", level: p.stock.level },
      damagedQty: p.sku === "AP-1002" ? 2 : 0,
      archived: p.archived,
    }));
}

function buildSeedExternalMovements(
  products: StockManagedProduct[],
): StockMovementRecord[] {
  const burner = products.find((p) => p.sku === "AP-1001") ?? products[0]!;
  const gasket = products.find((p) => p.sku === "AP-1002") ?? products[1] ?? burner;
  const valve = products.find((p) => p.sku === "AP-1003") ?? products[2] ?? burner;
  const manualProd =
    products.find((p) => p.stock.mode === "manual") ?? products[products.length - 1]!;

  const countedQty = (p: StockManagedProduct, fallback: number) =>
    p.stock.mode === "counted" && p.stock.qty !== null ? p.stock.qty : fallback;

  const mkCounted = (p: StockManagedProduct, qty: number) =>
    p.stock.mode === "counted"
      ? { mode: "counted" as const, qty, lowStockThreshold: p.stock.lowStockThreshold }
      : p.stock;

  return [
    {
      id: "mov-ext-opening-1",
      reference: "MOV-0001",
      sourceReference: "OPN-0001",
      operationId: "seed-op-mov-ext-1",
      type: "opening_stock",
      source: "opening",
      sku: burner.sku,
      productName: burner.name,
      category: burner.category,
      photo: burner.photo,
      unit: burner.unit,
      previousStock: mkCounted(burner, 0),
      stockIn: burner.stock.mode === "counted" ? Math.max(10, countedQty(burner, 10)) : null,
      stockOut: null,
      updatedStock: mkCounted(burner, Math.max(10, countedQty(burner, 10))),
      affectsSellableStock: burner.stock.mode === "counted",
      isSampleExternal: true,
      reason: "Initial shop opening balance",
      notes: "Sample opening stock entry (external module placeholder).",
      actor: "Shop Owner",
      actorRole: "owner",
      timestamp: "2026-12-20T04:00:00.000Z",
    },
    {
      id: "mov-ext-pur-1",
      reference: "MOV-0002",
      sourceReference: "PUR-1042",
      operationId: "seed-op-mov-ext-2",
      type: "purchase_received",
      source: "purchase",
      sku: gasket.sku,
      productName: gasket.name,
      category: gasket.category,
      photo: gasket.photo,
      unit: gasket.unit,
      previousStock: mkCounted(gasket, 4),
      stockIn: gasket.stock.mode === "counted" ? 12 : null,
      stockOut: null,
      updatedStock: mkCounted(gasket, 16),
      affectsSellableStock: gasket.stock.mode === "counted",
      isSampleExternal: true,
      reason: "ABC Distributors delivery",
      notes: "Sample purchase receipt (Phase 11 integration placeholder).",
      actor: "Shop Owner",
      actorRole: "owner",
      timestamp: "2026-12-22T06:30:00.000Z",
    },
    {
      id: "mov-ext-sale-1",
      reference: "MOV-0003",
      sourceReference: "B-1024",
      operationId: "seed-op-mov-ext-3",
      type: "sale",
      source: "sales",
      sku: burner.sku,
      productName: burner.name,
      category: burner.category,
      photo: burner.photo,
      unit: burner.unit,
      previousStock: mkCounted(burner, Math.max(4, countedQty(burner, 10) + 2)),
      stockIn: null,
      stockOut: burner.stock.mode === "counted" ? 2 : null,
      updatedStock: mkCounted(burner, Math.max(2, countedQty(burner, 8))),
      affectsSellableStock: burner.stock.mode === "counted",
      isSampleExternal: true,
      reason: "Retail counter sale",
      notes: "Sample billing deduction (future Billing module placeholder).",
      actor: "Shop Staff",
      actorRole: "employee",
      timestamp: "2026-12-24T09:15:00.000Z",
    },
    {
      id: "mov-ext-sret-1",
      reference: "MOV-0004",
      sourceReference: "SR-0012",
      operationId: "seed-op-mov-ext-4",
      type: "sales_return",
      source: "sales_return",
      sku: valve.sku,
      productName: valve.name,
      category: valve.category,
      photo: valve.photo,
      unit: valve.unit,
      previousStock: mkCounted(valve, Math.max(0, countedQty(valve, 5) - 1)),
      stockIn: valve.stock.mode === "counted" ? 1 : null,
      stockOut: null,
      updatedStock: mkCounted(valve, countedQty(valve, 5)),
      affectsSellableStock: valve.stock.mode === "counted",
      isSampleExternal: true,
      reason: "Unused part returned by customer",
      notes: "Sample sales return (external module placeholder).",
      actor: "Shop Owner",
      actorRole: "owner",
      timestamp: "2026-12-25T11:45:00.000Z",
    },
    {
      id: "mov-ext-pret-1",
      reference: "MOV-0005",
      sourceReference: "PR-0008",
      operationId: "seed-op-mov-ext-5",
      type: "purchase_return",
      source: "purchase_return",
      sku: gasket.sku,
      productName: gasket.name,
      category: gasket.category,
      photo: gasket.photo,
      unit: gasket.unit,
      previousStock: mkCounted(gasket, countedQty(gasket, 5) + 1),
      stockIn: null,
      stockOut: gasket.stock.mode === "counted" ? 1 : null,
      updatedStock: mkCounted(gasket, countedQty(gasket, 5)),
      affectsSellableStock: gasket.stock.mode === "counted",
      isSampleExternal: true,
      reason: "Wrong size supplied in carton",
      notes: "Sample purchase return (external module placeholder).",
      actor: "Shop Owner",
      actorRole: "owner",
      timestamp: "2026-12-25T13:20:00.000Z",
    },
    {
      id: "mov-ext-manual-1",
      reference: "MOV-0006",
      sourceReference: "ADJ-0000",
      operationId: "seed-op-mov-ext-6",
      type: "manual_status_change",
      source: "stock_adjustment",
      sku: manualProd.sku,
      productName: manualProd.name,
      category: manualProd.category,
      photo: manualProd.photo,
      unit: manualProd.unit,
      previousStock:
        manualProd.stock.mode === "manual"
          ? { mode: "manual", level: "Medium" }
          : manualProd.stock,
      stockIn: null,
      stockOut: null,
      updatedStock: manualProd.stock,
      affectsSellableStock: false,
      isSampleExternal: true,
      reason: "Shelf check status update",
      notes: "Sample manual status change (no piece count invented).",
      actor: "Shop Owner",
      actorRole: "owner",
      timestamp: "2026-12-26T05:30:00.000Z",
    },
  ];
}

function buildSeedMovementsFromState(
  state: Pick<StockManagementState, "products" | "adjustments" | "damages">,
): { movements: StockMovementRecord[]; nextMovSeq: number } {
  const external = buildSeedExternalMovements(state.products);
  let seq = external.length + 1;
  const fromAdj = state.adjustments.map((adj) =>
    buildMovementFromAdjustment(adj, seq++),
  );
  const fromDmg: StockMovementRecord[] = [];
  for (const d of state.damages) {
    const manualFallback = { mode: "manual" as const, level: "Low" as const };
    fromDmg.push({
      id: `mov-dmg-${d.id}`,
      reference: formatReference("MOV", seq++),
      sourceReference: d.reference,
      operationId: d.operationId,
      type: "damaged_stock",
      source: "damaged_stock",
      sku: d.sku,
      productName: d.productName,
      category: d.category,
      photo: d.photo,
      unit: d.unit,
      previousStock:
        d.trackingMode === "manual"
          ? manualFallback
          : { mode: "counted", qty: d.quantity + 3, lowStockThreshold: 5 },
      stockIn: null,
      stockOut: d.trackingMode === "counted" ? d.quantity : null,
      updatedStock:
        d.trackingMode === "manual"
          ? manualFallback
          : { mode: "counted", qty: 3, lowStockThreshold: 5 },
      affectsSellableStock: d.trackingMode === "counted",
      reason: d.reason,
      notes: d.notes,
      actor: d.actor,
      actorRole: d.actorRole,
      timestamp: d.timestamp,
    });
    for (const h of d.history) {
      fromDmg.push({
        id: `mov-res-${h.id}`,
        reference: formatReference("MOV", seq++),
        sourceReference: d.reference,
        operationId: h.operationId,
        type:
          h.action === "repair"
            ? "stock_restoration"
            : h.action === "supplier_return"
              ? "purchase_return"
              : "damaged_stock",
        source: h.action === "supplier_return" ? "purchase_return" : "damaged_stock",
        sku: d.sku,
        productName: d.productName,
        category: d.category,
        photo: d.photo,
        unit: d.unit,
        previousStock:
          d.trackingMode === "manual"
            ? manualFallback
            : { mode: "counted", qty: 3, lowStockThreshold: 5 },
        stockIn: h.action === "repair" && d.trackingMode === "counted" ? h.quantity : null,
        stockOut: null,
        updatedStock:
          d.trackingMode === "manual"
            ? manualFallback
            : {
                mode: "counted",
                qty: h.action === "repair" ? 3 + h.quantity : 3,
                lowStockThreshold: 5,
              },
        affectsSellableStock: h.action === "repair" && d.trackingMode === "counted",
        reason:
          h.action === "repair"
            ? "Restored after inspection"
            : h.action === "supplier_return"
              ? "Supplier return dispatch (quarantine cleared)"
              : "Dispose / Write off (quarantine cleared)",
        notes: h.notes || `${h.quantity} ${d.unit} settled from quarantine (no second sellable deduction).`,
        actor: h.actor,
        actorRole: h.actorRole,
        timestamp: h.timestamp,
      });
    }
  }

  const all = [...fromAdj, ...fromDmg, ...external].sort((a, b) =>
    b.timestamp.localeCompare(a.timestamp),
  );
  return { movements: all, nextMovSeq: seq };
}

export function createSeedStockManagementState(): StockManagementState {
  const products = buildInitialProducts();
  const gasket = products.find((p) => p.sku === "AP-1002") ?? products[0]!;
  const burner = products.find((p) => p.sku === "AP-1001") ?? products[1]!;
  const inletValve = products.find((p) => p.sku === "AP-1003") ?? products[2]!;

  const base = {
    products,
    adjustments: [
      {
        id: "adj-seed-1",
        reference: "ADJ-0001",
        operationId: "seed-op-adj-1",
        sku: burner.sku,
        productName: burner.name,
        category: burner.category,
        photo: burner.photo,
        unit: burner.unit,
        type: "add" as const,
        reason: "Found Stock",
        notes: "Extra pieces located in top shelf bin.",
        beforeStock:
          burner.stock.mode === "counted" && burner.stock.qty !== null
            ? {
                mode: "counted" as const,
                qty: Math.max(0, burner.stock.qty - 4),
                lowStockThreshold: burner.stock.lowStockThreshold,
              }
            : burner.stock,
        afterStock: burner.stock,
        quantityDelta: burner.stock.mode === "counted" ? 4 : null,
        actor: "Shop Owner",
        actorRole: "owner" as const,
        timestamp: "2026-12-27T10:15:00.000Z",
        isNegativeResult: false,
      },
      {
        id: "adj-seed-2",
        reference: "ADJ-0002",
        operationId: "seed-op-adj-2",
        sku: inletValve.sku,
        productName: inletValve.name,
        category: inletValve.category,
        photo: inletValve.photo,
        unit: inletValve.unit,
        type: "set_count" as const,
        reason: "Physical Count",
        notes: "Weekly Sunday rack verification.",
        beforeStock:
          inletValve.stock.mode === "counted" && inletValve.stock.qty !== null
            ? {
                mode: "counted" as const,
                qty: inletValve.stock.qty + 1,
                lowStockThreshold: inletValve.stock.lowStockThreshold,
              }
            : inletValve.stock,
        afterStock: inletValve.stock,
        quantityDelta: inletValve.stock.mode === "counted" ? -1 : null,
        actor: "Shop Owner",
        actorRole: "owner" as const,
        timestamp: "2026-12-26T14:40:00.000Z",
        isNegativeResult: false,
      },
    ],
    damages: [
      {
        id: "dmg-seed-1",
        reference: "DMG-0001",
        operationId: "seed-op-dmg-1",
        sku: gasket.sku,
        productName: gasket.name,
        category: gasket.category,
        photo: gasket.photo,
        unit: gasket.unit,
        trackingMode: gasket.stock.mode,
        quantity: 3,
        remainingDamagedQty: 2,
        repairedQty: 0,
        scrappedQty: 1,
        returnedQty: 0,
        damageDate: "2026-12-26",
        reason: "Transit Damage",
        notes: "Outer carton crushed during delivery; 1 seal torn beyond repair.",
        photos: [],
        status: "partially_resolved" as const,
        history: [
          {
            id: "res-seed-1",
            operationId: "seed-op-res-1",
            action: "scrap" as const,
            quantity: 1,
            date: "2026-12-27",
            notes: "Torn gasket scrapped after check.",
            actor: "Shop Owner",
            actorRole: "owner" as const,
            timestamp: "2026-12-27T09:10:00.000Z",
          },
        ],
        actor: "Shop Owner",
        actorRole: "owner" as const,
        timestamp: "2026-12-26T11:20:00.000Z",
      },
    ],
  };

  const { movements, nextMovSeq } = buildSeedMovementsFromState(base);

  return {
    ...base,
    movements,
    processedOperationIds: [
      "seed-op-adj-1",
      "seed-op-adj-2",
      "seed-op-dmg-1",
      "seed-op-res-1",
    ],
    nextAdjSeq: 3,
    nextDmgSeq: 2,
    nextMovSeq,
  };
}

export function loadStockManagementState(): StockManagementState {
  if (typeof window === "undefined") return createSeedStockManagementState();
  try {
    const raw = window.localStorage.getItem(STOCK_MANAGEMENT_STORAGE_KEY);
    if (!raw) {
      const seeded = createSeedStockManagementState();
      window.localStorage.setItem(
        STOCK_MANAGEMENT_STORAGE_KEY,
        JSON.stringify(seeded),
      );
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<StockManagementState>;
    if (
      !parsed ||
      !Array.isArray(parsed.products) ||
      !Array.isArray(parsed.adjustments) ||
      !Array.isArray(parsed.damages)
    ) {
      throw new Error("Invalid state");
    }
    // Safe non-destructive migration from Phase 10.1 payloads without movements.
    if (!Array.isArray(parsed.movements) || typeof parsed.nextMovSeq !== "number") {
      const { movements, nextMovSeq } = buildSeedMovementsFromState({
        products: parsed.products,
        adjustments: parsed.adjustments,
        damages: parsed.damages,
      });
      const migrated: StockManagementState = {
        products: parsed.products,
        adjustments: parsed.adjustments,
        damages: parsed.damages,
        movements,
        processedOperationIds: Array.isArray(parsed.processedOperationIds)
          ? parsed.processedOperationIds
          : [],
        nextAdjSeq: typeof parsed.nextAdjSeq === "number" ? parsed.nextAdjSeq : parsed.adjustments.length + 1,
        nextDmgSeq: typeof parsed.nextDmgSeq === "number" ? parsed.nextDmgSeq : parsed.damages.length + 1,
        nextMovSeq,
      };
      window.localStorage.setItem(
        STOCK_MANAGEMENT_STORAGE_KEY,
        JSON.stringify(migrated),
      );
      return migrated;
    }
    return parsed as StockManagementState;
  } catch {
    return createSeedStockManagementState();
  }
}

export function saveStockManagementState(
  state: StockManagementState,
): { ok: boolean; error?: string } {
  if (typeof window === "undefined") return { ok: true };
  try {
    window.localStorage.setItem(
      STOCK_MANAGEMENT_STORAGE_KEY,
      JSON.stringify(state),
    );
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Storage full on this device. Remove large damage photos and retry.",
    };
  }
}

export function resetStockManagementState(): StockManagementState {
  const seeded = createSeedStockManagementState();
  saveStockManagementState(seeded);
  return seeded;
}

export async function compressDamagePhotoFile(
  file: File,
): Promise<{ ok: true; item: DamagePhotoItem } | { ok: false; error: string }> {
  if (!file.type.startsWith("image/")) {
    return { ok: false, error: "Select a valid image file (JPEG, PNG, WebP)." };
  }
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve({ ok: false, error: "Unable to read photo." });
    reader.onload = () => {
      const img = new Image();
      img.onerror = () =>
        resolve({ ok: false, error: "Image could not be decoded." });
      img.onload = () => {
        const maxSide = 640;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve({ ok: false, error: "Canvas processing unavailable." });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.68);
        resolve({
          ok: true,
          item: {
            id: `dp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            dataUrl,
          },
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function createOperationId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
