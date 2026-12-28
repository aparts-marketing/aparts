import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canAccessModule,
  canPerformAction,
  canViewFinancialField,
  createEmptyPermissionMap,
  detectPermissionPreset,
  getEffectivePermissions,
  getPermissionChanges,
  getPresetMap,
  togglePermissionWithDependencies,
} from "../src/staff/permissions.ts";
import { createStaffPreviewRepository } from "../src/staff/staffRepository.ts";
import {
  canDeactivateMember,
  generateNextStaffRef,
  normalizeIndianMobile,
  validateStaffForm,
} from "../src/staff/staffRules.ts";

function memStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      m.set(k, v);
    },
    removeItem: (k: string) => {
      m.delete(k);
    },
  };
}

describe("Phase 17.1 & 17.2 — Staff Management & Permission Engine", () => {
  it("denies unknown permissions, inactive accounts, and owner-only financial fields for employees", () => {
    const activeEmp = {
      role: "admin" as const,
      status: "active" as const,
      permissionMap: getPresetMap("billing_staff"),
    };
    const inactiveEmp = {
      role: "admin" as const,
      status: "inactive" as const,
      permissionMap: getPresetMap("billing_staff"),
    };
    const owner = {
      role: "owner" as const,
      status: "active" as const,
    };

    assert.equal(canPerformAction(activeEmp, "billing.create_bill"), true);
    assert.equal(canPerformAction(activeEmp, "unknown.future_perm"), false);
    assert.equal(
      canPerformAction(activeEmp, "restricted.purchase_cost"),
      false,
    );
    assert.equal(canAccessModule(activeEmp, "staff"), false);
    assert.equal(canViewFinancialField(activeEmp, "purchase_cost"), false);
    assert.equal(canViewFinancialField(activeEmp, "profit_margin"), false);
    assert.equal(canViewFinancialField(activeEmp, "wholesale_price"), true);

    assert.equal(canPerformAction(inactiveEmp, "billing.create_bill"), false);
    assert.equal(canAccessModule(inactiveEmp, "inventory"), false);

    assert.equal(canPerformAction(owner, "restricted.purchase_cost"), true);
    assert.equal(canAccessModule(owner, "security"), true);
    assert.equal(canViewFinancialField(owner, "profit_margin"), true);
  });

  it("enforces logical permission dependencies on enable and disable", () => {
    const empty = createEmptyPermissionMap(false);
    const on = togglePermissionWithDependencies(
      empty,
      "customers.receive_payments",
      true,
    );
    assert.equal(on.next["customers.receive_payments"], true);
    assert.equal(on.next["customers.view_customers"], true);
    assert.equal(on.next["customers.view_outstanding"], true);

    // Turning off View Customers disables dependent permissions cleanly
    const off = togglePermissionWithDependencies(
      on.next,
      "customers.view_customers",
      false,
    );
    assert.equal(off.next["customers.receive_payments"], false);
    assert.equal(off.next["customers.view_outstanding"], false);

    // Export Reports auto-enables a permitted report view
    const exp = togglePermissionWithDependencies(
      empty,
      "reports.export_permitted_reports",
      true,
    );
    assert.equal(
      exp.next["reports.view_permitted_sales_reports"] ||
        exp.next["reports.view_stock_reports"],
      true,
    );
  });

  it("detects presets, calculates diffs, persists permission history, and enforces owner guards", () => {
    const storage = memStorage();
    const repo = createStaffPreviewRepository({ storage });
    const all = repo.listStaff();

    assert.equal(normalizeIndianMobile("+91 98470 00099"), "9847000099");
    assert.equal(generateNextStaffRef(all), "STF-0007");
    assert.equal(
      canDeactivateMember(
        all.find((m) => m.role === "owner")!,
        all,
        "owner",
      ).allowed,
      false,
    );

    const emp = all.find((m) => m.role === "admin" && m.status === "active")!;
    const billingMap = getPresetMap("billing_staff");
    assert.equal(detectPermissionPreset(billingMap), "billing_staff");

    // Employee cannot update own permissions
    assert.throws(() =>
      repo.updateStaffPermissions(emp.id, billingMap, "admin"),
    );

    // Owner updates permissions -> history recorded & persists on reload
    const diff = getPermissionChanges(getEffectivePermissions(emp), billingMap);
    assert.ok(diff.granted.length > 0 || diff.revoked.length > 0);
    const saved = repo.updateStaffPermissions(emp.id, billingMap, "owner");
    assert.ok(saved.event);
    const reloaded = createStaffPreviewRepository({ storage });
    assert.equal(reloaded.listPermissionHistory(emp.id).length, 1);

    // Duplicate inactive phone rejected
    const dup = validateStaffForm(
      {
        fullName: "Test Staff",
        mobile: "9847000045",
        email: "",
        profilePhotoUrl: null,
        staffRef: "STF-0007",
        role: "admin",
        joiningDate: "2026-12-28",
        notes: "",
        status: "active",
      },
      all,
      "owner",
      null,
    );
    assert.equal(dup.valid, false);
  });
});
