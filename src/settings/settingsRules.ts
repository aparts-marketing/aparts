import type {
  AppSettings,
  EditableSettingsSectionKey,
  SettingsGroupId,
  SettingsSectionId,
  SettingsValidationErrors,
} from "./types.ts";

/**
 * Default sample settings.
 * - Keeps "APARTS Marketing" as the sample business name.
 * - NEVER invents real contact details, GSTIN, registration IDs, or UPI IDs.
 */
export const DEFAULT_APP_SETTINGS: AppSettings = {
  shopProfile: {
    businessName: "APARTS Marketing",
    logoDataUrl: null,
    ownerName: "",
    primaryPhone: "",
    alternatePhone: "",
    whatsappNumber: "",
    email: "",
    address: "",
    district: "",
    state: "Kerala",
    pinCode: "",
    gstin: "",
    registrationDetails: "",
  },
  billing: {
    defaultPricingMode: "retail",
    walkInBehavior: "anonymous_allowed",
    invoicePrefix: "INV",
    footerMessage: "Thank you for your business!",
    termsAndConditions:
      "Goods once sold will be exchanged only after inspection with original bill.",
    showShopLogo: true,
    showCustomerDetails: true,
    showProductSku: true,
    showDiscounts: true,
    showPaymentBreakdown: true,
    showOutstandingBalance: true,
    defaultReceiptFormat: "thermal_80mm",
  },
  print: {
    paperSize: "thermal_80mm",
    textSize: "normal",
    margins: "normal",
    copies: 1,
    autoOpenPrintDialog: false,
    showLogo: true,
    showFooter: true,
  },
  inventory: {
    defaultViewMode: "list",
    defaultSort: "default",
    defaultPriceDisplayMode: "both",
    defaultLowStockThreshold: 5,
    showLowStockAlerts: true,
    defaultStockTrackingMode: "counted",
    showProductImages: true,
  },
  payments: {
    enabledMethods: {
      cash: true,
      upi: true,
      credit: true,
      mixed: false,
    },
    defaultMethod: "cash",
    businessUpiId: "",
    upiDisplayName: "APARTS Marketing",
  },
  appearance: {
    theme: "light",
    density: "compact",
    showThumbnails: true,
    defaultLandingPage: "/",
    hideFinancialAmountsDefault: false,
  },
  notifications: {
    lowStockAlerts: true,
    outOfStockAlerts: true,
    customerPaymentReminders: false,
    supplierPaymentReminders: false,
    pendingStockReview: true,
    backupReminders: true,
    syncFailureAlerts: true,
  },
  privacySecurity: {
    hideFinancialAmounts: false,
    privacyMode: false,
    autoScreenLock: "off",
    sessionTimeout: "8h",
    confirmSensitiveActions: true,
  },
};

export interface SettingsNavItem {
  id: SettingsSectionId;
  group: SettingsGroupId;
  title: string;
  description: string;
  ownerOnly?: boolean;
  keywords: string;
}

export const SETTINGS_GROUPS: ReadonlyArray<{
  id: SettingsGroupId;
  label: string;
}> = [
  { id: "business", label: "Business" },
  { id: "application", label: "Application" },
  { id: "system", label: "System" },
  { id: "support", label: "Support" },
];

export const SETTINGS_NAV_ITEMS: readonly SettingsNavItem[] = [
  // BUSINESS
  {
    id: "personal_profile",
    group: "business",
    title: "My Profile",
    description: "Your role, staff reference & permissions",
    keywords: "user profile account role staff id",
  },
  {
    id: "shop_profile",
    group: "business",
    title: "Shop Profile",
    description: "Business name, logo, contact & address",
    ownerOnly: true,
    keywords: "logo phone address whatsapp gstin email district pin",
  },
  {
    id: "billing",
    group: "business",
    title: "Billing & Invoice",
    description: "Pricing mode, invoice prefix & receipt layout",
    ownerOnly: true,
    keywords: "invoice receipt terms footer sku discount wholesale retail",
  },
  {
    id: "print",
    group: "business",
    title: "Print Settings",
    description: "58mm, 80mm, A4 paper & test print",
    keywords: "printer thermal 58mm 80mm a4 margin copies test print",
  },
  {
    id: "inventory",
    group: "business",
    title: "Inventory",
    description: "Default view, sorting, price display & alerts",
    keywords: "list grid sort threshold stock tracking image",
  },
  {
    id: "payments",
    group: "business",
    title: "Payments",
    description: "Cash, UPI, Credit & business UPI ID",
    ownerOnly: true,
    keywords: "upi cash credit mixed payment id",
  },
  // APPLICATION
  {
    id: "appearance",
    group: "application",
    title: "Appearance",
    description: "Theme, density, thumbnails & landing page",
    keywords: "dark light system compact comfortable language timezone",
  },
  {
    id: "notifications",
    group: "application",
    title: "Notifications",
    description: "Alert & reminder preferences (UI preview)",
    keywords: "low stock out of stock reminder backup sync",
  },
  {
    id: "privacy_security",
    group: "application",
    title: "Privacy & Security",
    description: "Amount masking, screen lock & confirmations",
    keywords: "hide amount privacy lock timeout confirm",
  },
  // SYSTEM
  {
    id: "staff_permissions",
    group: "system",
    title: "Staff & Permissions",
    description: "Team accounts, roles & access control",
    ownerOnly: true,
    keywords: "employee owner roles access permissions",
  },
  {
    id: "activity_history",
    group: "system",
    title: "Activity History",
    description: "Audit trail of shop & catalog actions",
    ownerOnly: true,
    keywords: "audit log activity changes",
  },
  {
    id: "offline_sync",
    group: "system",
    title: "Offline & Sync",
    description: "Local storage status & future sync queue",
    keywords: "offline sync queue cloud",
  },
  {
    id: "backup_restore",
    group: "system",
    title: "Backup & Restore",
    description: "Export & recovery controls",
    ownerOnly: true,
    keywords: "backup export restore recovery",
  },
  // SUPPORT
  {
    id: "help_support",
    group: "support",
    title: "Help & Support",
    description: "Usage guidance & troubleshooting",
    keywords: "help faq contact support",
  },
  {
    id: "about",
    group: "support",
    title: "About APARTS",
    description: "App version, locale & demo notice",
    keywords: "version info about currency timezone",
  },
];

export function isValidUpiId(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true; // Optional
  return /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/.test(trimmed);
}

export function isValidIndianPhone(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true; // Optional
  const digits = trimmed.replace(/\D/g, "");
  const core =
    digits.length === 12 && digits.startsWith("91")
      ? digits.slice(2)
      : digits.length === 11 && digits.startsWith("0")
        ? digits.slice(1)
        : digits;
  return /^[6-9]\d{9}$/.test(core);
}

export function validateSettingsSection<K extends EditableSettingsSectionKey>(
  section: K,
  value: AppSettings[K],
): SettingsValidationErrors {
  const errors: SettingsValidationErrors = {};

  if (section === "shopProfile") {
    const s = value as AppSettings["shopProfile"];
    if (!s.businessName.trim()) {
      errors.businessName = "Business name is required.";
    }
    if (!isValidIndianPhone(s.primaryPhone)) {
      errors.primaryPhone = "Enter a valid 10-digit Indian mobile number.";
    }
    if (!isValidIndianPhone(s.alternatePhone)) {
      errors.alternatePhone = "Enter a valid 10-digit Indian mobile number.";
    }
    if (!isValidIndianPhone(s.whatsappNumber)) {
      errors.whatsappNumber = "Enter a valid 10-digit WhatsApp number.";
    }
    if (s.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email.trim())) {
      errors.email = "Enter a valid email address.";
    }
    if (s.pinCode.trim() && !/^\d{6}$/.test(s.pinCode.trim())) {
      errors.pinCode = "PIN code must be exactly 6 digits.";
    }
    if (s.gstin.trim() && !/^[0-9A-Z]{15}$/i.test(s.gstin.trim())) {
      errors.gstin = "GSTIN must be 15 alphanumeric characters.";
    }
  }

  if (section === "billing") {
    const b = value as AppSettings["billing"];
    if (!b.invoicePrefix.trim()) {
      errors.invoicePrefix = "Invoice prefix is required.";
    } else if (!/^[A-Za-z0-9/-]{1,10}$/.test(b.invoicePrefix.trim())) {
      errors.invoicePrefix = "Use 1–10 letters, numbers, / or -.";
    }
  }

  if (section === "inventory") {
    const inv = value as AppSettings["inventory"];
    if (
      !Number.isInteger(inv.defaultLowStockThreshold) ||
      inv.defaultLowStockThreshold < 0
    ) {
      errors.defaultLowStockThreshold = "Enter a whole number (0 or greater).";
    }
  }

  if (section === "payments") {
    const p = value as AppSettings["payments"];
    const anyEnabled = Object.values(p.enabledMethods).some(Boolean);
    if (!anyEnabled) {
      errors.enabledMethods = "Enable at least one payment method.";
    } else if (!p.enabledMethods[p.defaultMethod]) {
      errors.defaultMethod = "Default payment method must be enabled.";
    }
    if (!isValidUpiId(p.businessUpiId)) {
      errors.businessUpiId = "Enter a valid UPI ID (e.g. name@bank).";
    }
  }

  return errors;
}

export function extractChangedFields<K extends EditableSettingsSectionKey>(
  previous: AppSettings[K],
  next: AppSettings[K],
): Partial<AppSettings[K]> {
  const patch: Partial<AppSettings[K]> = {};
  for (const key of Object.keys(next) as Array<keyof AppSettings[K]>) {
    if (JSON.stringify(previous[key]) !== JSON.stringify(next[key])) {
      patch[key] = next[key];
    }
  }
  return patch;
}

export function getSettingsSummaryValue(
  id: SettingsSectionId,
  settings: AppSettings,
): string | null {
  switch (id) {
    case "shop_profile":
      return settings.shopProfile.businessName;
    case "billing":
      return settings.billing.defaultPricingMode === "wholesale"
        ? "Wholesale"
        : "Retail";
    case "inventory":
      return settings.inventory.defaultViewMode === "grid" ? "Grid" : "List";
    case "payments":
      return settings.payments.defaultMethod.toUpperCase();
    case "appearance":
      return (
        settings.appearance.theme.charAt(0).toUpperCase() +
        settings.appearance.theme.slice(1)
      );
    case "privacy_security":
      return settings.privacySecurity.hideFinancialAmounts
        ? "Amounts Hidden"
        : "Standard";
    default:
      return null;
  }
}
