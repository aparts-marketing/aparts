import type { UserRole } from "../more/menuConfig.ts";
import type {
  GranularPermissionMap,
  PermissionPresetId,
} from "./permissions.ts";

/**
 * Reuses existing project role identifiers ("owner" | "admin") without
 * introducing additional production roles.
 * - "owner" -> Display label: "Owner"
 * - "admin" -> Display label: "Employee"
 */
export type StaffRole = UserRole;

export type StaffAccountStatus = "active" | "inactive";

export type StaffInvitationStatus = "none" | "pending" | "accepted";

/**
 * Reusable permission summary prepared for Phase 17.2 granular Permissions.
 * Does NOT allow self-assigned permissions on client.
 */
export interface StaffPermissionSummary {
  canManageProducts: boolean;
  canEditSellingPrices: boolean;
  canManageStock: boolean;
  canViewPurchaseCosts: boolean;
  canAccessBilling: boolean;
  canAccessCustomers: boolean;
  canAccessSuppliers: boolean;
  canViewReports: boolean;
  canManageStaff: boolean;
}

/**
 * Clearly marked fictional/demo activity metrics prepared for Phase 18 Activity History.
 * Never fabricates online presence or live login sessions.
 */
export interface StaffActivitySummary {
  billsCreated: number;
  salesHandled: number;
  /** Optional total sales value in integer INR paise (owner/financial permission only). */
  salesHandledAmountPaise: number | null;
  paymentsCollected: number;
  /** Optional total collected value in integer INR paise (owner/financial permission only). */
  paymentsCollectedAmountPaise: number | null;
  stockAdjustments: number;
  productUpdates: number;
  /** True when metrics come from demo fixtures rather than a live backend audit log. */
  isDemoData: boolean;
}

export interface StaffMember {
  /** Stable internal ID — never changes on edit or deactivation. */
  id: string;
  /** Human-readable unique reference (e.g. STF-0001). Never reused. */
  staffRef: string;
  fullName: string;
  /** Normalized 10-digit Indian mobile number when available (digits only). */
  mobile: string;
  email: string | null;
  /** Optional local photo data URL (small thumbnail only; zero external uploads). */
  profilePhotoUrl: string | null;
  role: StaffRole;
  status: StaffAccountStatus;
  invitationStatus: StaffInvitationStatus;
  /** ISO YYYY-MM-DD local joining date. */
  joiningDate: string;
  notes: string;
  /** Last genuinely recorded activity ISO timestamp, or null if none recorded. */
  lastActivityAt: string | null;
  /** Short description of the last recorded activity, or null. */
  lastActivityLabel: string | null;
  deactivatedAt: string | null;
  deactivationReason: string | null;
  permissions: StaffPermissionSummary;
  /** Optional Phase 17.2 granular permission map for Employee accounts. */
  permissionMap?: GranularPermissionMap;
  permissionPreset?: PermissionPresetId;
  /** Optional sample device/session records (never real auth tokens). */
  sampleSessions?: StaffDeviceSession[];
  activitySummary: StaffActivitySummary;
  /** Marks fictional sample record for preview transparency. */
  isSampleData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StaffFormValues {
  fullName: string;
  mobile: string;
  email: string;
  profilePhotoUrl: string | null;
  staffRef: string;
  role: StaffRole;
  joiningDate: string;
  notes: string;
  status: StaffAccountStatus;
}

export interface StaffValidationErrors {
  fullName?: string;
  mobile?: string;
  email?: string;
  role?: string;
  joiningDate?: string;
}

export interface StaffFilterState {
  searchQuery: string;
  role: StaffRole | "all";
  status: StaffAccountStatus | "all";
  invitationOnly: boolean;
}

export interface StaffDashboardSummary {
  total: number;
  active: number;
  inactive: number;
  pendingInvitations: number;
}

/**
 * Future authentication / session revocation contract (Phase 19 & Backend).
 * Frontend NEVER claims real session revocation without backend acknowledgement.
 */
export interface StaffSessionRevocationPort {
  revokeSessionsForStaff(staffId: string): Promise<{
    supported: boolean;
    message: string;
  }>;
}

export interface StaffPermissionChangeEvent {
  id: string;
  staffId: string;
  staffName: string;
  actorName: string;
  timestamp: string;
  presetId: PermissionPresetId;
  grantedLabels: string[];
  revokedLabels: string[];
  isDemoData: true;
}

export interface StaffDeviceSession {
  id: string;
  deviceName: string;
  platform: string;
  lastActiveAt: string;
  locationLabel: string;
  isCurrentDemo: boolean;
}

/**
 * Integration callbacks prepared for Phase 17.2 (Permissions), Phase 18 (Activity History),
 * and Phase 19 (Settings).
 */
export interface StaffModuleCallbacks {
  onManagePermissions?: (member: StaffMember) => void;
  onViewActivityHistory?: (member: StaffMember) => void;
  onOpenSettings?: () => void;
}
