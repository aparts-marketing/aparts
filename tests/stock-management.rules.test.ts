import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseStockLaunchParams } from "../src/stock-management/integration.ts";
import {
  applyReconciliationAtomic,
  applyStockAdjustmentAtomic,
  computeReconciliationPreview,
  filterMovements,
  recordDamagedStockAtomic,
  resolveDamagedStockAtomic,
} from "../src/stock-management/stockRules.ts";
import type { StockManagementState } from "../src/stock-management/types.ts";

function makeBaseState(): StockManagementState {
  return {
    products: [
      {
        sku: "AP-TEST-1",
        name: "Pressure Cooker Gasket 5L",
        category: "Pressure Cooker",
        photo: null,
        unit: "pcs",
        stock: { mode: "counted", qty: 12, lowStockThreshold: 5 },
        damagedQty: 0,
      },
      {
        sku: "AP-TEST-2",
        name: "Mixie Coupler Assorted",
        category: "Mixer Grinder",
        photo: null,
        unit: "pcs",
        stock: { mode: "manual", level: "Medium" },
        damagedQty: 0,
      },
      {
        sku: "AP-TEST-3",
        name: "Burner Cap Brass",
        category: "Gas Stove",
        photo: null,
        unit: "pcs",
        stock: { mode: "counted", qty: -2, lowStockThreshold: 4 },
        damagedQty: 0,
      },
    ],
    adjustments: [],
    damages: [],
    movements: [],
    processedOperationIds: [],
    nextAdjSeq: 1,
    nextDmgSeq: 1,
    nextMovSeq: 1,
  };
}

describe("Phase 10 stock management rules", () => {
  it("blocks viewer adjustments and emits movement on valid add", () => {
    const base = makeBaseState();
    const denied = applyStockAdjustmentAtomic(base, {
      operationId: "op-v1",
      sku: "AP-TEST-1",
      type: "add",
      quantityInput: "3",
      reason: "Found Stock",
      actor: "Viewer",
      actorRole: "viewer",
    });
    assert.equal(denied.ok, false);

    const added = applyStockAdjustmentAtomic(base, {
      operationId: "op-a1",
      sku: "AP-TEST-1",
      type: "add",
      quantityInput: "3",
      reason: "Found Stock",
      actor: "Shop Owner",
      actorRole: "owner",
      timestamp: "2026-12-28T06:00:00.000Z",
    });
    assert.equal(added.ok, true);
    if (!added.ok) return;
    assert.equal(added.state.products[0]?.stock.mode, "counted");
    assert.equal(
      added.state.products[0]?.stock.mode === "counted"
        ? added.state.products[0].stock.qty
        : null,
      15,
    );
    assert.equal(added.state.movements.length, 1);
    assert.equal(added.state.movements[0]?.type, "stock_added");
    assert.equal(added.state.movements[0]?.stockIn, 3);

    // Duplicate operationId is idempotent.
    const dup = applyStockAdjustmentAtomic(added.state, {
      operationId: "op-a1",
      sku: "AP-TEST-1",
      type: "add",
      quantityInput: "3",
      reason: "Found Stock",
      actor: "Shop Owner",
      actorRole: "owner",
    });
    assert.equal(dup.ok, true);
    if (!dup.ok) return;
    assert.equal(dup.duplicate, true);
    assert.equal(dup.state.movements.length, 1);
  });

  it("never invents quantities for manual stock and preserves negative stock confirmation", () => {
    const base = makeBaseState();
    const badManual = applyStockAdjustmentAtomic(base, {
      operationId: "op-m1",
      sku: "AP-TEST-2",
      type: "add",
      quantityInput: "5",
      reason: "Count",
      actor: "Owner",
      actorRole: "owner",
    });
    assert.equal(badManual.ok, false);

    const goodManual = applyStockAdjustmentAtomic(base, {
      operationId: "op-m2",
      sku: "AP-TEST-2",
      type: "set_manual",
      manualLevel: "Low",
      reason: "Shelf check",
      actor: "Owner",
      actorRole: "owner",
    });
    assert.equal(goodManual.ok, true);
    if (!goodManual.ok) return;
    assert.equal(goodManual.state.movements[0]?.type, "manual_status_change");
    assert.equal(goodManual.state.movements[0]?.stockIn, null);
    assert.equal(goodManual.state.movements[0]?.stockOut, null);

    const needsConfirm = applyStockAdjustmentAtomic(base, {
      operationId: "op-n1",
      sku: "AP-TEST-1",
      type: "remove",
      quantityInput: "20",
      reason: "Missing / Misplaced",
      actor: "Owner",
      actorRole: "owner",
    });
    assert.equal(needsConfirm.ok, false);

    const confirmedNeg = applyStockAdjustmentAtomic(base, {
      operationId: "op-n2",
      sku: "AP-TEST-1",
      type: "remove",
      quantityInput: "20",
      reason: "Missing / Misplaced",
      confirmNegative: true,
      actor: "Owner",
      actorRole: "owner",
    });
    assert.equal(confirmedNeg.ok, true);
    if (!confirmedNeg.ok) return;
    assert.equal(confirmedNeg.record.isNegativeResult, true);
  });

  it("prevents double deductions and enforces inspection & owner role on damaged stock", () => {
    const base = makeBaseState();
    const rec = recordDamagedStockAtomic(base, {
      operationId: "op-d1",
      sku: "AP-TEST-1",
      quantity: 3,
      damageDate: "2026-12-28",
      reason: "Transit Damage",
      actor: "Staff",
      actorRole: "employee",
    });
    assert.equal(rec.ok, true);
    if (!rec.ok) return;
    // Sellable: 12 -> 9, quarantined: 3.
    assert.equal(rec.state.products[0]?.damagedQty, 3);
    assert.equal(rec.state.movements[0]?.stockOut, 3);

    // Repair requires inspection confirmation.
    const noInspect = resolveDamagedStockAtomic(rec.state, {
      operationId: "op-r0",
      damageId: rec.record.id,
      action: "repair",
      quantity: 1,
      date: "2026-12-28",
      actor: "Staff",
      actorRole: "employee",
    });
    assert.equal(noInspect.ok, false);

    // Repair 1 with inspection restores sellable 9 -> 10.
    const rep = resolveDamagedStockAtomic(rec.state, {
      operationId: "op-r1",
      damageId: rec.record.id,
      action: "repair",
      quantity: 1,
      date: "2026-12-28",
      inspectionConfirmed: true,
      actor: "Staff",
      actorRole: "employee",
    });
    assert.equal(rep.ok, true);
    if (!rep.ok) return;
    assert.equal(
      rep.state.products[0]?.stock.mode === "counted"
        ? rep.state.products[0].stock.qty
        : null,
      10,
    );
    assert.equal(rep.state.movements[0]?.type, "stock_restoration");
    assert.equal(rep.state.movements[0]?.stockIn, 1);

    // Dispose / write off 1 does NOT deduct sellable again (stays 10).
    const scrap = resolveDamagedStockAtomic(rep.state, {
      operationId: "op-r2",
      damageId: rec.record.id,
      action: "scrap",
      quantity: 1,
      date: "2026-12-28",
      actor: "Staff",
      actorRole: "employee",
    });
    assert.equal(scrap.ok, true);
    if (!scrap.ok) return;
    assert.equal(
      scrap.state.products[0]?.stock.mode === "counted"
        ? scrap.state.products[0].stock.qty
        : null,
      10,
    );
    assert.equal(scrap.state.movements[0]?.stockOut, null);
    assert.equal(scrap.state.movements[0]?.affectsSellableStock, false);

    // Employee blocked from supplier return.
    const empRet = resolveDamagedStockAtomic(scrap.state, {
      operationId: "op-r3-emp",
      damageId: rec.record.id,
      action: "supplier_return",
      quantity: 1,
      date: "2026-12-28",
      actor: "Staff",
      actorRole: "employee",
    });
    assert.equal(empRet.ok, false);

    // Owner supplier return settles last unit without second deduction.
    const ownerRet = resolveDamagedStockAtomic(scrap.state, {
      operationId: "op-r3",
      damageId: rec.record.id,
      action: "supplier_return",
      quantity: 1,
      date: "2026-12-28",
      dispatchReference: "DISP-101",
      actor: "Owner",
      actorRole: "owner",
    });
    assert.equal(ownerRet.ok, true);
    if (!ownerRet.ok) return;
    assert.equal(ownerRet.record.record.status, "resolved");
    assert.equal(
      ownerRet.state.products[0]?.stock.mode === "counted"
        ? ownerRet.state.products[0].stock.qty
        : null,
      10,
    );

    // Over-resolution blocked.
    const extra = resolveDamagedStockAtomic(ownerRet.state, {
      operationId: "op-r4",
      damageId: rec.record.id,
      action: "scrap",
      quantity: 1,
      date: "2026-12-28",
      actor: "Owner",
      actorRole: "owner",
    });
    assert.equal(extra.ok, false);
  });

  it("reconciles excess, shortage, and negative stock as new movement records", () => {
    const base = makeBaseState();
    const negRow = computeReconciliationPreview(base.products[2]!, {
      countedInput: "4",
    });
    assert.equal(negRow.isNegativeRecorded, true);
    assert.equal(negRow.status, "excess");
    assert.equal(negRow.difference, 6);

    const rec = applyReconciliationAtomic(base, {
      operationId: "op-rec-1",
      entries: [
        { sku: "AP-TEST-1", countedInput: "10", reason: "Physical Count" },
        { sku: "AP-TEST-3", countedInput: "4", reason: "Physical Count" },
      ],
      actor: "Shop Owner",
      actorRole: "owner",
      timestamp: "2026-12-28T07:00:00.000Z",
    });
    assert.equal(rec.ok, true);
    if (!rec.ok) return;
    assert.equal(rec.record.adjustments.length, 2);
    assert.equal(rec.record.movements.length, 2);
    assert.equal(rec.record.movements[0]?.source, "reconciliation");
    assert.equal(
      filterMovements(rec.state.movements, {
        query: "",
        type: "physical_count_correction",
        sku: "AP-TEST-3",
      }).length,
      1,
    );
  });

  it("parses launch parameters safely", () => {
    assert.deepEqual(
      parseStockLaunchParams("?tab=movements&sku=AP-1002&action=record_damage"),
      { tab: "movements", sku: "AP-1002", action: "record_damage" },
    );
    assert.deepEqual(parseStockLaunchParams("?tab=unknown&action=bad"), {
      tab: undefined,
      sku: null,
      action: undefined,
    });
  });
});
