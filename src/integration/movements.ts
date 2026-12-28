import type {
  StockManagementState,
  StockMovementRecord,
} from "../stock-management/types.ts";
import { loadPostingStore } from "../billing/postingService.ts";
import { loadSalesOverlay } from "../sales/salesRepositoryAdapter.ts";
import { loadSalesReturnsStore } from "../sales-returns/resolutionService.ts";
import { readPurchases } from "./records.ts";

// Walk backwards from current quantities. External entries are never persisted
// to the adjustment store, so reopening history cannot apply a movement twice.
export function movementHistory(state: StockManagementState) {
  type Movement = Pick<
    StockMovementRecord,
    | "sku"
    | "type"
    | "source"
    | "timestamp"
    | "id"
    | "sourceReference"
    | "operationId"
    | "reason"
  > & { delta: number };
  const entries: Movement[] = [];
  for (const m of readPurchases()?.stockMovements ?? [])
    entries.push({
      id: m.id,
      sku: m.productSku,
      type: "purchase_received",
      source: "purchase",
      sourceReference: m.supplierRef,
      timestamp: m.timestamp,
      operationId: m.operationId,
      reason: "Goods received",
      delta: m.receivedQty,
    });
  const overlay = loadSalesOverlay();
  for (const m of loadPostingStore().stockMovements) {
    entries.push({
      id: m.id,
      sku: m.sku,
      type: "sale",
      source: "sales",
      sourceReference: m.invoiceNumber,
      timestamp: m.createdAt,
      operationId: m.operationId,
      reason: "Sale",
      delta: m.quantityDelta,
    });
    const cancel = overlay.cancellations[m.invoiceId];
    if (cancel)
      entries.push({
        id: "cancel-" + m.id,
        sku: m.sku,
        type: "stock_restoration",
        source: "sales",
        sourceReference: m.invoiceNumber,
        timestamp: cancel.timestamp,
        operationId: cancel.operationId,
        reason: "Invoice cancelled",
        delta: -m.quantityDelta,
      });
  }
  for (const m of loadSalesReturnsStore().stockMovements)
    entries.push({
      id: m.id,
      sku: m.sku,
      type: m.kind === "exchange_sale_out" ? "sale" : "sales_return",
      source: "sales_return",
      sourceReference: m.returnRef,
      timestamp: m.createdAt,
      operationId: m.operationId,
      reason: m.note,
      delta: m.sellableQtyDelta ?? 0,
    });
  if (!entries.length) return state.movements;
  const products = new Map(state.products.map((p) => [p.sku, p]));
  const results: StockMovementRecord[] = [];
  for (const row of [...entries, ...state.movements].sort(
    (a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp),
  )) {
    if ("updatedStock" in row) {
      results.push(row);
      if (!row.isSampleExternal && !row.operationId.startsWith("seed-")) {
        const p = products.get(row.sku);
        if (p) products.set(row.sku, { ...p, stock: row.previousStock });
      }
      continue;
    }
    const p = products.get(row.sku);
    if (!p) continue;
    const { delta, ...entry } = row;
    const updatedStock = p.stock;
    const n =
      updatedStock.mode === "counted" && updatedStock.qty !== null ? delta : 0;
    const previousStock =
      updatedStock.mode === "counted" && updatedStock.qty !== null
        ? { ...updatedStock, qty: updatedStock.qty - n }
        : updatedStock;
    products.set(p.sku, { ...p, stock: previousStock });
    results.push({
      ...entry,
      reference: row.sourceReference,
      productName: p.name,
      category: p.category,
      photo: p.photo,
      unit: p.unit,
      previousStock,
      updatedStock,
      stockIn: n > 0 ? n : null,
      stockOut: n < 0 ? -n : null,
      affectsSellableStock: n !== 0,
      notes: "",
      actor: "Shop Owner",
      actorRole: "owner",
    });
  }
  return results;
}
