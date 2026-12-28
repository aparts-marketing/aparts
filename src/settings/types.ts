import type { InventoryViewMode } from "../inventory/InventoryPreferences.ts";
import type { PriceDisplayMode } from "../inventory/priceVisibility.ts";
import type { UserRole } from "../more/menuConfig.ts";

export type SettingsSectionId =
  | "personal_profile"
  | "shop_profile"
  | "billing"
  | "print"
  | "inventory"
  | "payments"
  | "appearance"
  | "notifications"
  | "privacy_security"
  | "staff_permissions"
  | "activity_history"
  | "offline_sync"
  | "backup_restore"
  | "help_support"
  | "about";

export type SettingsGroupId = "business" | "application" | "system" | "support";

export interface ShopProfileSettings {
  businessName: string;
  logoDataUrl: string | null;
  ownerName: string;
  primaryPhone: string;
  alternatePhone: string;
  whatsappNumber: string;
  email: string;
  address: string;
  district: string;
  state: string;
  pinCode: string;
  gstin: string;
  registrationDetails: string;
}

export type DefaultBillingMode = "retail" | "wholesale";
export type WalkInCustomerBehavior = "anonymous_allowed" | "prompt_optional";
export type ReceiptFormat = "thermal_58mm" | "thermal_80mm" | "a4_invoice";

export interface BillingInvoiceSettings {
  defaultPricingMode: DefaultBillingMode;
  walkInBehavior: WalkInCustomerBehavior;
  invoicePrefix: string;
  footerMessage: string;
  termsAndConditions: string;
  showShopLogo: boolean;
  showCustomerDetails: boolean;
  showProductSku: boolean;
  showDiscounts: boolean;
  showPaymentBreakdown: boolean;
  showOutstandingBalance: boolean;
  defaultReceiptFormat: ReceiptFormat;
}

export type DefaultInventorySort =
  "default" | "name_asc" | "price_low" | "price_high" | "stock_low";

export interface InventoryModuleSettings {
  defaultViewMode: InventoryViewMode;
  defaultSort: DefaultInventorySort;
  defaultPriceDisplayMode: PriceDisplayMode;
  defaultLowStockThreshold: number;
  showLowStockAlerts: boolean;
  defaultStockTrackingMode: "counted" | "manual";
  showProductImages: boolean;
}

export type PaymentMethodId = "cash" | "upi" | "credit" | "mixed";

export interface PaymentSettings {
  enabledMethods: Record<PaymentMethodId, boolean>;
  defaultMethod: PaymentMethodId;
  businessUpiId: string;
  upiDisplayName: string;
}

export type ThemePreference = "light" | "dark" | "system";
export type DisplayDensity = "compact" | "comfortable";
export type DefaultLandingPage = "/" | "/inventory" | "/billing" | "/customers";

export interface AppearanceSettings {
  theme: ThemePreference;
  density: DisplayDensity;
  showThumbnails: boolean;
  defaultLandingPage: DefaultLandingPage;
  hideFinancialAmountsDefault: boolean;
}

export interface NotificationSettings {
  lowStockAlerts: boolean;
  outOfStockAlerts: boolean;
  customerPaymentReminders: boolean;
  supplierPaymentReminders: boolean;
  pendingStockReview: boolean;
  backupReminders: boolean;
  syncFailureAlerts: boolean;
}

export type AutoLockOption = "off" | "1m" | "5m" | "15m" | "30m";
export type SessionTimeoutOption = "15m" | "1h" | "8h" | "24h";

export interface PrivacySecuritySettings {
  hideFinancialAmounts: boolean;
  privacyMode: boolean;
  autoScreenLock: AutoLockOption;
  sessionTimeout: SessionTimeoutOption;
  confirmSensitiveActions: boolean;
}

export type PrintTextSize = "small" | "normal" | "large";
export type PrintMargins = "compact" | "normal" | "wide";

export interface PrinterSettings {
  paperSize: ReceiptFormat;
  textSize: PrintTextSize;
  margins: PrintMargins;
  copies: number;
  autoOpenPrintDialog: boolean;
  showLogo: boolean;
  showFooter: boolean;
}

export interface AppSettings {
  shopProfile: ShopProfileSettings;
  billing: BillingInvoiceSettings;
  print: PrinterSettings;
  inventory: InventoryModuleSettings;
  payments: PaymentSettings;
  appearance: AppearanceSettings;
  notifications: NotificationSettings;
  privacySecurity: PrivacySecuritySettings;
}

export type EditableSettingsSectionKey = keyof AppSettings;

export type SettingsValidationErrors = Record<string, string>;

export interface SettingsCallbacks {
  onOpenBilling?: () => void;
  onOpenStaffManagement?: () => void;
  onOpenActivityHistory?: () => void;
  onOpenOfflineSync?: () => void;
  onOpenBackupRestore?: () => void;
}

export interface SettingsAppProps {
  role: UserRole;
  settings: AppSettings;
  onSaveSection: <K extends EditableSettingsSectionKey>(
    section: K,
    nextValue: AppSettings[K],
  ) => void;
  onResetSection: (section: EditableSettingsSectionKey) => void;
  callbacks?: SettingsCallbacks;
}
