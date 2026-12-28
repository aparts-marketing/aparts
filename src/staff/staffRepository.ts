import {
  detectPermissionPreset,
  getEffectivePermissions,
  getPermissionChanges,
  summarizePermissionMap,
  type GranularPermissionMap,
} from "./permissions.ts";
import { SAMPLE_STAFF_MEMBERS } from "./sampleStaffData.ts";
import {
  canDeactivateMember,
  generateNextStaffRef,
  getDefaultPermissionsForRole,
  normalizeIndianMobile,
  validateStaffForm,
} from "./staffRules.ts";
import type {
  StaffFormValues,
  StaffMember,
  StaffPermissionChangeEvent,
  StaffRole,
  StaffSessionRevocationPort,
} from "./types.ts";

/**
 * Isolated localStorage namespaces for Phase 17 preview ONLY.
 * Never modifies Dexie `aparts-prototype` or existing application data.
 * Never stores passwords, PINs, tokens, or real authentication credentials.
 */
export const STAFF_PREVIEW_STORAGE_KEY = "aparts.staff.preview.v1";
export const STAFF_PERMISSIONS_HISTORY_KEY =
  "aparts.staff.permissionsHistory.v1";

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Honest stub for future backend session revocation.
 * Never claims real session revocation without backend support.
 */
export const unavailableSessionRevocation: StaffSessionRevocationPort = {
  async revokeSessionsForStaff() {
    return {
      supported: false,
      message:
        "Live session revocation will be available once backend authentication is connected.",
    };
  },
};

export interface StaffPreviewRepository {
  listStaff(): StaffMember[];
  getStaffById(id: string): StaffMember | null;
  createStaff(values: StaffFormValues, actorRole: StaffRole): StaffMember;
  updateStaff(
    id: string,
    values: StaffFormValues,
    actorRole: StaffRole,
  ): StaffMember;
  deactivateStaff(
    id: string,
    reason: string,
    actorRole: StaffRole,
  ): StaffMember;
  reactivateStaff(id: string, actorRole: StaffRole): StaffMember;
  updateStaffPermissions(
    id: string,
    nextMap: GranularPermissionMap,
    actorRole: StaffRole,
    actorName?: string,
  ): { member: StaffMember; event: StaffPermissionChangeEvent | null };
  listPermissionHistory(staffId?: string): StaffPermissionChangeEvent[];
  resetDemoData(): void;
}

export function createStaffPreviewRepository(
  options: {
    storage?: StorageLike | null;
    seed?: readonly StaffMember[];
  } = {},
): StaffPreviewRepository {
  const storage =
    options.storage === undefined ? getDefaultStorage() : options.storage;
  const seed = options.seed ?? SAMPLE_STAFF_MEMBERS;

  function loadAll(): StaffMember[] {
    if (!storage) return seed.map((m) => ({ ...m }));
    try {
      const raw = storage.getItem(STAFF_PREVIEW_STORAGE_KEY);
      if (!raw) return seed.map((m) => ({ ...m }));
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed) || parsed.length === 0) {
        return seed.map((m) => ({ ...m }));
      }
      return parsed as StaffMember[];
    } catch {
      return seed.map((m) => ({ ...m }));
    }
  }

  function persistAll(members: readonly StaffMember[]): void {
    if (!storage) return;
    storage.setItem(STAFF_PREVIEW_STORAGE_KEY, JSON.stringify(members));
  }

  function loadPermHistory(): StaffPermissionChangeEvent[] {
    if (!storage) return [];
    try {
      const raw = storage.getItem(STAFF_PERMISSIONS_HISTORY_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed)
        ? (parsed as StaffPermissionChangeEvent[])
        : [];
    } catch {
      return [];
    }
  }

  function persistPermHistory(events: readonly StaffPermissionChangeEvent[]) {
    if (!storage) return;
    storage.setItem(STAFF_PERMISSIONS_HISTORY_KEY, JSON.stringify(events));
  }

  function requireOwner(actorRole: StaffRole): void {
    if (actorRole !== "owner") {
      throw new Error("Only the shop owner can manage staff accounts.");
    }
  }

  return {
    listStaff(): StaffMember[] {
      return loadAll();
    },

    getStaffById(id: string): StaffMember | null {
      return loadAll().find((m) => m.id === id) ?? null;
    },

    createStaff(values: StaffFormValues, actorRole: StaffRole): StaffMember {
      requireOwner(actorRole);
      const all = loadAll();
      const check = validateStaffForm(values, all, actorRole, null);
      if (!check.valid) {
        const firstErr =
          check.errors.fullName ??
          check.errors.mobile ??
          check.errors.email ??
          check.errors.role ??
          check.errors.joiningDate ??
          "Please fix the highlighted errors.";
        throw new Error(firstErr);
      }

      const now = new Date().toISOString();
      const staffRef = generateNextStaffRef(all);
      const normalizedMobile = normalizeIndianMobile(values.mobile)!;
      const newMember: StaffMember = {
        id: `staff-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        staffRef,
        fullName: values.fullName.trim(),
        mobile: normalizedMobile,
        email: values.email.trim() || null,
        profilePhotoUrl: values.profilePhotoUrl,
        role: values.role,
        status: values.status,
        invitationStatus: "pending",
        joiningDate: values.joiningDate,
        notes: values.notes.trim(),
        lastActivityAt: null,
        lastActivityLabel: null,
        deactivatedAt: values.status === "inactive" ? now : null,
        deactivationReason:
          values.status === "inactive" ? "Created as inactive" : null,
        permissions: getDefaultPermissionsForRole(values.role),
        permissionPreset:
          values.role === "owner" ? undefined : "basic_employee",
        activitySummary: {
          billsCreated: 0,
          salesHandled: 0,
          salesHandledAmountPaise: null,
          paymentsCollected: 0,
          paymentsCollectedAmountPaise: null,
          stockAdjustments: 0,
          productUpdates: 0,
          isDemoData: true,
        },
        isSampleData: true,
        createdAt: now,
        updatedAt: now,
      };

      persistAll([...all, newMember]);
      return newMember;
    },

    updateStaff(
      id: string,
      values: StaffFormValues,
      actorRole: StaffRole,
    ): StaffMember {
      requireOwner(actorRole);
      const all = loadAll();
      const idx = all.findIndex((m) => m.id === id);
      if (idx === -1) throw new Error("Staff record not found.");

      const check = validateStaffForm(values, all, actorRole, id);
      if (!check.valid) {
        const firstErr =
          check.errors.fullName ??
          check.errors.mobile ??
          check.errors.email ??
          check.errors.role ??
          check.errors.joiningDate ??
          "Please fix the highlighted errors.";
        throw new Error(firstErr);
      }

      const existing = all[idx]!;
      const now = new Date().toISOString();
      const updated: StaffMember = {
        ...existing,
        id: existing.id,
        staffRef: existing.staffRef,
        createdAt: existing.createdAt,
        activitySummary: existing.activitySummary,
        fullName: values.fullName.trim(),
        mobile: normalizeIndianMobile(values.mobile)!,
        email: values.email.trim() || null,
        profilePhotoUrl: values.profilePhotoUrl,
        role: values.role,
        status: values.status,
        joiningDate: values.joiningDate,
        notes: values.notes.trim(),
        permissions:
          existing.role === values.role
            ? existing.permissions
            : getDefaultPermissionsForRole(values.role),
        deactivatedAt:
          values.status === "inactive" ? (existing.deactivatedAt ?? now) : null,
        deactivationReason:
          values.status === "inactive" ? existing.deactivationReason : null,
        updatedAt: now,
      };

      const next = [...all];
      next[idx] = updated;
      persistAll(next);
      return updated;
    },

    deactivateStaff(
      id: string,
      reason: string,
      actorRole: StaffRole,
    ): StaffMember {
      requireOwner(actorRole);
      const all = loadAll();
      const idx = all.findIndex((m) => m.id === id);
      if (idx === -1) throw new Error("Staff record not found.");

      const target = all[idx]!;
      const guard = canDeactivateMember(target, all, actorRole);
      if (!guard.allowed) {
        throw new Error(guard.reason ?? "Cannot deactivate this account.");
      }

      const now = new Date().toISOString();
      const updated: StaffMember = {
        ...target,
        status: "inactive",
        deactivatedAt: now,
        deactivationReason: reason.trim() || "Deactivated by owner",
        updatedAt: now,
      };
      const next = [...all];
      next[idx] = updated;
      persistAll(next);
      return updated;
    },

    reactivateStaff(id: string, actorRole: StaffRole): StaffMember {
      requireOwner(actorRole);
      const all = loadAll();
      const idx = all.findIndex((m) => m.id === id);
      if (idx === -1) throw new Error("Staff record not found.");

      const target = all[idx]!;
      const now = new Date().toISOString();
      const updated: StaffMember = {
        ...target,
        status: "active",
        deactivatedAt: null,
        deactivationReason: null,
        updatedAt: now,
      };
      const next = [...all];
      next[idx] = updated;
      persistAll(next);
      return updated;
    },

    updateStaffPermissions(
      id: string,
      nextMap: GranularPermissionMap,
      actorRole: StaffRole,
      actorName = "Shop Owner",
    ) {
      requireOwner(actorRole);
      const all = loadAll();
      const idx = all.findIndex((m) => m.id === id);
      if (idx === -1) throw new Error("Staff record not found.");

      const target = all[idx]!;
      if (target.role === "owner") {
        throw new Error("Owner permissions are permanently full access.");
      }

      const prevEffective = getEffectivePermissions(target);
      const diff = getPermissionChanges(prevEffective, nextMap);
      if (diff.granted.length === 0 && diff.revoked.length === 0) {
        return { member: target, event: null };
      }

      const now = new Date().toISOString();
      const presetId = detectPermissionPreset(nextMap);
      const updated: StaffMember = {
        ...target,
        permissionMap: { ...nextMap },
        permissionPreset: presetId,
        permissions: summarizePermissionMap(nextMap, target.role),
        updatedAt: now,
      };

      const event: StaffPermissionChangeEvent = {
        id: `perm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        staffId: target.id,
        staffName: target.fullName,
        actorName,
        timestamp: now,
        presetId,
        grantedLabels: diff.granted.map((g) => g.label),
        revokedLabels: diff.revoked.map((r) => r.label),
        isDemoData: true,
      };

      const nextList = [...all];
      nextList[idx] = updated;
      persistAll(nextList);
      persistPermHistory([event, ...loadPermHistory()]);
      return { member: updated, event };
    },

    listPermissionHistory(staffId?: string): StaffPermissionChangeEvent[] {
      const all = loadPermHistory();
      return staffId ? all.filter((e) => e.staffId === staffId) : all;
    },

    resetDemoData(): void {
      if (!storage) return;
      if (typeof storage.removeItem === "function") {
        storage.removeItem(STAFF_PREVIEW_STORAGE_KEY);
        storage.removeItem(STAFF_PERMISSIONS_HISTORY_KEY);
      } else {
        storage.setItem(STAFF_PREVIEW_STORAGE_KEY, "[]");
        storage.setItem(STAFF_PERMISSIONS_HISTORY_KEY, "[]");
      }
    },
  };
}
