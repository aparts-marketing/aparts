import type {
  StaffDashboardSummary,
  StaffFilterState,
  StaffFormValues,
  StaffMember,
  StaffPermissionSummary,
  StaffRole,
  StaffValidationErrors,
} from "./types.ts";

export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  owner: "Owner",
  admin: "Employee",
};

export const STAFF_ROLE_DESCRIPTIONS: Record<StaffRole, string> = {
  owner:
    "Full business management, staff & permissions, sensitive financials, settings, and backup controls.",
  admin:
    "Access according to assigned permissions. Restricted financial information; no unauthorized admin actions.",
};

export const DEFAULT_STAFF_FILTERS: StaffFilterState = {
  searchQuery: "",
  role: "all",
  status: "all",
  invitationOnly: false,
};

export function getDefaultPermissionsForRole(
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
    canManageProducts: true,
    canEditSellingPrices: true,
    canManageStock: true,
    canViewPurchaseCosts: false,
    canAccessBilling: false,
    canAccessCustomers: false,
    canAccessSuppliers: false,
    canViewReports: false,
    canManageStaff: false,
  };
}

export function getStaffInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

/**
 * Normalizes Indian mobile numbers by stripping spaces, hyphens, +91, 91, or leading 0.
 * Returns normalized 10-digit string if valid Indian mobile (starts with 6-9), else null.
 */
export function normalizeIndianMobile(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  let core = digits;
  if (core.length === 12 && core.startsWith("91")) {
    core = core.slice(2);
  } else if (core.length === 11 && core.startsWith("0")) {
    core = core.slice(1);
  }
  if (/^[6-9]\d{9}$/.test(core)) {
    return core;
  }
  return null;
}

export function formatIndianMobile(mobile: string): string {
  const norm = normalizeIndianMobile(mobile);
  if (!norm) return mobile;
  return `+91 ${norm.slice(0, 5)} ${norm.slice(5)}`;
}

/**
 * Generates next collision-safe staff reference (STF-0001, STF-0002, ...).
 * Never uses array length alone and never reuses deactivated/existing refs.
 */
export function generateNextStaffRef(existing: readonly StaffMember[]): string {
  let maxNum = 0;
  for (const m of existing) {
    const match = /^STF-(\d+)$/i.exec(m.staffRef.trim());
    if (match) {
      const n = Number.parseInt(match[1]!, 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `STF-${String(maxNum + 1).padStart(4, "0")}`;
}

/**
 * Counts active Owner accounts. Used to prevent accidental lockout or
 * removal/demotion of the last authorized owner.
 */
export function countActiveOwners(members: readonly StaffMember[]): number {
  return members.filter((m) => m.role === "owner" && m.status === "active")
    .length;
}

export function canDeactivateMember(
  target: StaffMember,
  allMembers: readonly StaffMember[],
  actorRole: StaffRole,
): { allowed: boolean; reason: string | null } {
  if (actorRole !== "owner") {
    return {
      allowed: false,
      reason: "Only the shop owner can deactivate staff accounts.",
    };
  }
  if (target.status === "inactive") {
    return {
      allowed: false,
      reason: "This account is already inactive.",
    };
  }
  if (target.role === "owner" && countActiveOwners(allMembers) <= 1) {
    return {
      allowed: false,
      reason: "Cannot deactivate the last active Owner account.",
    };
  }
  return { allowed: true, reason: null };
}

export function validateStaffForm(
  values: StaffFormValues,
  allMembers: readonly StaffMember[],
  actorRole: StaffRole,
  editingId: string | null,
): { valid: boolean; errors: StaffValidationErrors } {
  const errors: StaffValidationErrors = {};
  const trimmedName = values.fullName.trim();
  const normalizedPhone = normalizeIndianMobile(values.mobile);
  const trimmedEmail = values.email.trim().toLowerCase();

  if (trimmedName.length < 2) {
    errors.fullName = "Enter the staff member's full name.";
  }

  if (!values.mobile.trim()) {
    errors.mobile = "Mobile number is required.";
  } else if (!normalizedPhone) {
    errors.mobile = "Enter a valid 10-digit Indian mobile number.";
  } else {
    const duplicate = allMembers.find(
      (m) =>
        m.id !== editingId &&
        normalizeIndianMobile(m.mobile) === normalizedPhone,
    );
    if (duplicate) {
      errors.mobile =
        duplicate.status === "inactive"
          ? `Phone already belongs to inactive staff "${duplicate.fullName}" (${duplicate.staffRef}). Reactivate that account instead.`
          : `Phone number is already registered to "${duplicate.fullName}" (${duplicate.staffRef}).`;
    }
  }

  if (trimmedEmail) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = "Enter a valid email address.";
    } else {
      const dupEmail = allMembers.find(
        (m) => m.id !== editingId && m.email?.toLowerCase() === trimmedEmail,
      );
      if (dupEmail) {
        errors.email =
          dupEmail.status === "inactive"
            ? `Email already belongs to inactive staff "${dupEmail.fullName}" (${dupEmail.staffRef}).`
            : `Email address is already registered to "${dupEmail.fullName}" (${dupEmail.staffRef}).`;
      }
    }
  }

  if (
    !values.joiningDate.trim() ||
    !/^\d{4}-\d{2}-\d{2}$/.test(values.joiningDate)
  ) {
    errors.joiningDate = "Select a valid joining date.";
  }

  // Prevent unauthorized role escalation or demoting the last active owner
  const existing = editingId
    ? (allMembers.find((m) => m.id === editingId) ?? null)
    : null;
  if (actorRole !== "owner") {
    errors.role = "Only an authorized Owner can assign or change roles.";
  } else if (
    existing &&
    existing.role === "owner" &&
    existing.status === "active" &&
    (values.role !== "owner" || values.status !== "active") &&
    countActiveOwners(allMembers) <= 1
  ) {
    errors.role = "Cannot demote or deactivate the last active Owner account.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function computeStaffSummary(
  members: readonly StaffMember[],
): StaffDashboardSummary {
  let active = 0;
  let inactive = 0;
  let pendingInvitations = 0;
  for (const m of members) {
    if (m.status === "active") active += 1;
    else inactive += 1;
    if (m.invitationStatus === "pending") pendingInvitations += 1;
  }
  return {
    total: members.length,
    active,
    inactive,
    pendingInvitations,
  };
}

export function filterStaffMembers(
  members: readonly StaffMember[],
  filters: StaffFilterState,
): StaffMember[] {
  const q = filters.searchQuery.trim().toLowerCase();
  const qDigits = filters.searchQuery.replace(/\D/g, "");

  return members
    .filter((m) => {
      if (filters.role !== "all" && m.role !== filters.role) return false;
      if (filters.status !== "all" && m.status !== filters.status) return false;
      if (filters.invitationOnly && m.invitationStatus !== "pending") {
        return false;
      }
      if (q) {
        const textMatch =
          m.fullName.toLowerCase().includes(q) ||
          m.staffRef.toLowerCase().includes(q) ||
          (m.email?.toLowerCase().includes(q) ?? false);
        const phoneMatch =
          qDigits.length >= 3 && m.mobile.replace(/\D/g, "").includes(qDigits);
        if (!textMatch && !phoneMatch) return false;
      }
      return true;
    })
    .sort((a, b) => {
      // Active owners first, then active employees, then inactive
      if (a.status !== b.status) return a.status === "active" ? -1 : 1;
      if (a.role !== b.role) return a.role === "owner" ? -1 : 1;
      return a.fullName.localeCompare(b.fullName);
    });
}

export function formatStaffDate(isoOrDate: string | null): string {
  if (!isoOrDate) return "Not recorded";
  const d = new Date(
    isoOrDate.length === 10 ? `${isoOrDate}T00:00:00Z` : isoOrDate,
  );
  if (Number.isNaN(d.getTime())) return isoOrDate;
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(d);
  } catch {
    return isoOrDate;
  }
}
