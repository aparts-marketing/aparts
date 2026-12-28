export { StaffDashboard } from "./StaffDashboard";
export { StaffProfileView } from "./StaffProfileView";
export { StaffFormModal } from "./StaffFormModal";
export { StaffDeactivateModal } from "./StaffDeactivateModal";
export { StaffAvatar } from "./StaffAvatar";
export { ManagePermissionsView } from "./ManagePermissionsView";
export { AccessPreviewView } from "./AccessPreviewView";
export { AccountSecuritySection } from "./AccountSecuritySection";

export {
  OWNER_ONLY_PERMISSIONS,
  PERMISSION_BY_KEY,
  PERMISSION_DEFINITIONS,
  PERMISSION_GROUPS,
  PERMISSION_PRESETS,
  canAccessModule,
  canPerformAction,
  canViewFinancialField,
  createEmptyPermissionMap,
  detectPermissionPreset,
  getEffectivePermissions,
  getPermissionChanges,
  getPresetMap,
  summarizePermissionMap,
  togglePermissionWithDependencies,
} from "./permissions";

export {
  DEFAULT_STAFF_FILTERS,
  STAFF_ROLE_DESCRIPTIONS,
  STAFF_ROLE_LABELS,
  canDeactivateMember,
  computeStaffSummary,
  countActiveOwners,
  filterStaffMembers,
  formatIndianMobile,
  formatStaffDate,
  generateNextStaffRef,
  getDefaultPermissionsForRole,
  getStaffInitials,
  normalizeIndianMobile,
  validateStaffForm,
} from "./staffRules";

export {
  STAFF_PERMISSIONS_HISTORY_KEY,
  STAFF_PREVIEW_STORAGE_KEY,
  createStaffPreviewRepository,
  unavailableSessionRevocation,
} from "./staffRepository";

export { SAMPLE_STAFF_MEMBERS } from "./sampleStaffData";

export type {
  ConfigurablePermissionKey,
  FinancialFieldKey,
  GranularPermissionMap,
  LockedPermissionDefinition,
  OwnerOnlyPermissionKey,
  PermissionChangesDiff,
  PermissionDefinition,
  PermissionGroupKey,
  PermissionPresetId,
  PermissionToggleResult,
} from "./permissions";

export type {
  StaffAccountStatus,
  StaffActivitySummary,
  StaffDashboardSummary,
  StaffDeviceSession,
  StaffFilterState,
  StaffFormValues,
  StaffInvitationStatus,
  StaffMember,
  StaffModuleCallbacks,
  StaffPermissionChangeEvent,
  StaffPermissionSummary,
  StaffRole,
  StaffSessionRevocationPort,
  StaffValidationErrors,
} from "./types";
