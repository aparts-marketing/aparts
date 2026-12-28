import { Camera, Info, Lock, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { processProductPhotoFile } from "../products/ImageCompressionService";
import {
  SettingsField,
  SettingsInput,
  SettingsSelect,
  SettingsToggleRow,
} from "./SettingsControls";
import type {
  AppearanceSettings,
  BillingInvoiceSettings,
  InventoryModuleSettings,
  NotificationSettings,
  PaymentMethodId,
  PaymentSettings,
  PrivacySecuritySettings,
  SettingsValidationErrors,
  ShopProfileSettings,
} from "./types";

/* ── Shop Profile ─────────────────────────────────────────────────────────── */

export function ShopProfileEditor({
  value,
  errors,
  onChange,
}: {
  value: ShopProfileSettings;
  errors: SettingsValidationErrors;
  onChange: (next: ShopProfileSettings) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const patch = (p: Partial<ShopProfileSettings>) =>
    onChange({ ...value, ...p });

  const handleLogoUpload = async (file: File | undefined) => {
    if (!file) return;
    setLogoError(null);
    setProcessing(true);
    try {
      const processed = await processProductPhotoFile(file);
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          patch({ logoDataUrl: reader.result });
        }
      };
      reader.readAsDataURL(processed.thumbnailBlob);
    } catch (err) {
      setLogoError(
        err instanceof Error ? err.message : "Could not process logo image.",
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 rounded-xl border border-edge-subtle bg-surface p-3">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-edge-subtle bg-surface-subtle">
          {value.logoDataUrl ? (
            <img
              src={value.logoDataUrl}
              alt="Shop logo preview"
              className="h-full w-full object-contain p-1"
            />
          ) : (
            <span className="text-[11px] font-bold text-fg-muted">LOGO</span>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={processing}
              onClick={() => inputRef.current?.click()}
              className="ds-focus-ring inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-edge-default bg-surface px-2.5 text-[12px] font-semibold text-fg-primary"
            >
              <Camera size={14} />
              <span>
                {processing
                  ? "Processing..."
                  : value.logoDataUrl
                    ? "Replace Logo"
                    : "Upload Logo"}
              </span>
            </button>
            {value.logoDataUrl && (
              <button
                type="button"
                aria-label="Remove shop logo"
                onClick={() => patch({ logoDataUrl: null })}
                className="ds-focus-ring inline-flex h-[38px] w-[38px] items-center justify-center rounded-md border border-error-border bg-error-soft/70 text-error-text"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
          {logoError && (
            <p className="text-[11px] text-error-text">{logoError}</p>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              void handleLogoUpload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      <section className="flex flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-3.5">
        <SettingsField
          label="Business Name"
          required
          error={errors.businessName}
        >
          <SettingsInput
            value={value.businessName}
            hasError={Boolean(errors.businessName)}
            onChange={(v) => patch({ businessName: v })}
          />
        </SettingsField>

        <SettingsField label="Owner Name">
          <SettingsInput
            value={value.ownerName}
            placeholder="Optional"
            onChange={(v) => patch({ ownerName: v })}
          />
        </SettingsField>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <SettingsField label="Primary Phone" error={errors.primaryPhone}>
            <SettingsInput
              type="tel"
              inputMode="tel"
              value={value.primaryPhone}
              placeholder="10-digit mobile"
              hasError={Boolean(errors.primaryPhone)}
              onChange={(v) => patch({ primaryPhone: v })}
            />
          </SettingsField>
          <SettingsField label="Alternate Phone" error={errors.alternatePhone}>
            <SettingsInput
              type="tel"
              inputMode="tel"
              value={value.alternatePhone}
              placeholder="Optional"
              hasError={Boolean(errors.alternatePhone)}
              onChange={(v) => patch({ alternatePhone: v })}
            />
          </SettingsField>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <SettingsField label="WhatsApp Number" error={errors.whatsappNumber}>
            <SettingsInput
              type="tel"
              inputMode="tel"
              value={value.whatsappNumber}
              placeholder="Optional"
              hasError={Boolean(errors.whatsappNumber)}
              onChange={(v) => patch({ whatsappNumber: v })}
            />
          </SettingsField>
          <SettingsField label="Email Address" error={errors.email}>
            <SettingsInput
              type="email"
              inputMode="email"
              value={value.email}
              placeholder="Optional"
              hasError={Boolean(errors.email)}
              onChange={(v) => patch({ email: v })}
            />
          </SettingsField>
        </div>

        <SettingsField label="Shop Address">
          <textarea
            rows={2}
            value={value.address}
            placeholder="Building, street, town"
            onChange={(e) => patch({ address: e.target.value })}
            className="ds-focus-ring w-full rounded-md border border-edge-default bg-surface px-3 py-2 text-[14px] text-fg-primary"
          />
        </SettingsField>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <SettingsField label="District">
            <SettingsInput
              value={value.district}
              placeholder="Optional"
              onChange={(v) => patch({ district: v })}
            />
          </SettingsField>
          <SettingsField label="State">
            <SettingsInput
              value={value.state}
              onChange={(v) => patch({ state: v })}
            />
          </SettingsField>
          <SettingsField label="PIN Code" error={errors.pinCode}>
            <SettingsInput
              inputMode="numeric"
              value={value.pinCode}
              placeholder="6 digits"
              hasError={Boolean(errors.pinCode)}
              onChange={(v) => patch({ pinCode: v })}
            />
          </SettingsField>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <SettingsField label="GSTIN (optional)" error={errors.gstin}>
            <SettingsInput
              value={value.gstin}
              placeholder="15 characters if applicable"
              hasError={Boolean(errors.gstin)}
              onChange={(v) => patch({ gstin: v.toUpperCase() })}
            />
          </SettingsField>
          <SettingsField label="Registration Details">
            <SettingsInput
              value={value.registrationDetails}
              placeholder="Optional"
              onChange={(v) => patch({ registrationDetails: v })}
            />
          </SettingsField>
        </div>
      </section>
    </div>
  );
}

/* ── Billing & Invoice ────────────────────────────────────────────────────── */

export function BillingSettingsEditor({
  value,
  shopName,
  errors,
  onChange,
}: {
  value: BillingInvoiceSettings;
  shopName: string;
  errors: SettingsValidationErrors;
  onChange: (next: BillingInvoiceSettings) => void;
}) {
  const patch = (p: Partial<BillingInvoiceSettings>) =>
    onChange({ ...value, ...p });

  return (
    <div className="flex flex-col gap-3">
      <section className="flex flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-3.5">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <SettingsField label="Default Pricing Mode">
            <SettingsSelect
              value={value.defaultPricingMode}
              onChange={(v) => patch({ defaultPricingMode: v })}
              options={[
                { value: "retail", label: "Retail" },
                { value: "wholesale", label: "Wholesale" },
              ]}
            />
          </SettingsField>
          <SettingsField label="Default Receipt Format">
            <SettingsSelect
              value={value.defaultReceiptFormat}
              onChange={(v) => patch({ defaultReceiptFormat: v })}
              options={[
                { value: "thermal_58mm", label: "Thermal 58mm" },
                { value: "thermal_80mm", label: "Thermal 80mm" },
                { value: "a4_invoice", label: "A4 Invoice" },
              ]}
            />
          </SettingsField>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <SettingsField label="Walk-in Customer Behavior">
            <SettingsSelect
              value={value.walkInBehavior}
              onChange={(v) => patch({ walkInBehavior: v })}
              options={[
                { value: "anonymous_allowed", label: "Allow anonymous paid" },
                { value: "prompt_optional", label: "Prompt name (optional)" },
              ]}
            />
          </SettingsField>
          <SettingsField
            label="Invoice Prefix"
            required
            error={errors.invoicePrefix}
            hint="Applies to new bills only"
          >
            <SettingsInput
              value={value.invoicePrefix}
              hasError={Boolean(errors.invoicePrefix)}
              onChange={(v) => patch({ invoicePrefix: v.toUpperCase() })}
            />
          </SettingsField>
        </div>

        <SettingsField label="Invoice Footer Message">
          <SettingsInput
            value={value.footerMessage}
            onChange={(v) => patch({ footerMessage: v })}
          />
        </SettingsField>

        <SettingsField label="Terms & Conditions">
          <textarea
            rows={2}
            value={value.termsAndConditions}
            onChange={(e) => patch({ termsAndConditions: e.target.value })}
            className="ds-focus-ring w-full rounded-md border border-edge-default bg-surface px-3 py-2 text-[14px] text-fg-primary"
          />
        </SettingsField>
      </section>

      <section className="divide-y divide-edge-subtle overflow-hidden rounded-xl border border-edge-subtle bg-surface">
        <SettingsToggleRow
          label="Show Shop Logo"
          checked={value.showShopLogo}
          onChange={(v) => patch({ showShopLogo: v })}
        />
        <SettingsToggleRow
          label="Show Customer Details"
          checked={value.showCustomerDetails}
          onChange={(v) => patch({ showCustomerDetails: v })}
        />
        <SettingsToggleRow
          label="Show Product SKU"
          checked={value.showProductSku}
          onChange={(v) => patch({ showProductSku: v })}
        />
        <SettingsToggleRow
          label="Show Discounts"
          checked={value.showDiscounts}
          onChange={(v) => patch({ showDiscounts: v })}
        />
        <SettingsToggleRow
          label="Show Payment Breakdown"
          checked={value.showPaymentBreakdown}
          onChange={(v) => patch({ showPaymentBreakdown: v })}
        />
        <SettingsToggleRow
          label="Show Outstanding Balance"
          checked={value.showOutstandingBalance}
          onChange={(v) => patch({ showOutstandingBalance: v })}
        />
      </section>

      {/* Live Sample Invoice Preview */}
      <section className="rounded-xl border border-dashed border-edge-strong bg-surface p-3.5 text-[12px]">
        <div className="mb-2 flex items-center justify-between border-b border-edge-subtle pb-2">
          <div>
            {value.showShopLogo && (
              <span className="mr-1.5 rounded bg-brand-primary-soft px-1.5 py-0.5 text-[10px] font-bold text-fg-brand">
                LOGO
              </span>
            )}
            <span className="font-bold text-fg-primary">{shopName}</span>
          </div>
          <span className="ds-numeric font-semibold text-fg-secondary">
            {value.invoicePrefix || "INV"}-1042
          </span>
        </div>
        {value.showCustomerDetails && (
          <p className="mb-1.5 text-fg-secondary">Customer: Walk-in (Sample)</p>
        )}
        <div className="flex justify-between py-1 text-fg-primary">
          <span>
            Cooker Gasket 5L{" "}
            {value.showProductSku && (
              <span className="text-fg-muted">(AP-1002)</span>
            )}
          </span>
          <span className="ds-numeric font-semibold">₹120</span>
        </div>
        {value.showDiscounts && (
          <div className="flex justify-between text-fg-muted">
            <span>Discount</span>
            <span className="ds-numeric">−₹10</span>
          </div>
        )}
        <div className="mt-1.5 flex justify-between border-t border-edge-subtle pt-1.5 font-bold text-fg-primary">
          <span>Total</span>
          <span className="ds-numeric">₹110</span>
        </div>
        {value.showPaymentBreakdown && (
          <p className="mt-1 text-[11px] text-fg-secondary">
            Paid (Cash): ₹110
          </p>
        )}
        {value.showOutstandingBalance && (
          <p className="text-[11px] text-fg-secondary">Balance Due: ₹0</p>
        )}
        {value.footerMessage && (
          <p className="mt-2 border-t border-edge-subtle pt-1.5 text-center text-[11px] font-medium text-fg-muted">
            {value.footerMessage}
          </p>
        )}
        <p className="mt-1.5 text-[10px] text-fg-muted">
          Live preview only. Historical invoices are never modified or
          renumbered.
        </p>
      </section>
    </div>
  );
}

/* ── Inventory Settings ───────────────────────────────────────────────────── */

export function InventorySettingsEditor({
  value,
  errors,
  onChange,
}: {
  value: InventoryModuleSettings;
  errors: SettingsValidationErrors;
  onChange: (next: InventoryModuleSettings) => void;
}) {
  const patch = (p: Partial<InventoryModuleSettings>) =>
    onChange({ ...value, ...p });

  return (
    <div className="flex flex-col gap-3">
      <section className="flex flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-3.5">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <SettingsField label="Default View">
            <SettingsSelect
              value={value.defaultViewMode}
              onChange={(v) => patch({ defaultViewMode: v })}
              options={[
                { value: "list", label: "List View" },
                { value: "grid", label: "Grid View" },
              ]}
            />
          </SettingsField>
          <SettingsField label="Default Sorting">
            <SettingsSelect
              value={value.defaultSort}
              onChange={(v) => patch({ defaultSort: v })}
              options={[
                { value: "default", label: "Default" },
                { value: "name_asc", label: "Name A–Z" },
                { value: "price_low", label: "Price Low–High" },
                { value: "price_high", label: "Price High–Low" },
                { value: "stock_low", label: "Low Stock First" },
              ]}
            />
          </SettingsField>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <SettingsField label="Default Price Display">
            <SettingsSelect
              value={value.defaultPriceDisplayMode}
              onChange={(v) => patch({ defaultPriceDisplayMode: v })}
              options={[
                { value: "both", label: "Both Prices" },
                { value: "retail", label: "Retail Only" },
                { value: "wholesale", label: "Wholesale Only" },
                { value: "hidden", label: "Hide Prices" },
              ]}
            />
          </SettingsField>
          <SettingsField label="New Product Tracking Mode">
            <SettingsSelect
              value={value.defaultStockTrackingMode}
              onChange={(v) => patch({ defaultStockTrackingMode: v })}
              options={[
                { value: "counted", label: "Counted Stock" },
                { value: "manual", label: "Manual Stock Levels" },
              ]}
            />
          </SettingsField>
        </div>

        <SettingsField
          label="Default Low Stock Threshold"
          error={errors.defaultLowStockThreshold}
          hint="Does not overwrite existing product thresholds."
        >
          <SettingsInput
            type="number"
            inputMode="numeric"
            value={String(value.defaultLowStockThreshold)}
            hasError={Boolean(errors.defaultLowStockThreshold)}
            onChange={(v) =>
              patch({
                defaultLowStockThreshold: v === "" ? 0 : Math.trunc(Number(v)),
              })
            }
          />
        </SettingsField>
      </section>

      <section className="divide-y divide-edge-subtle overflow-hidden rounded-xl border border-edge-subtle bg-surface">
        <SettingsToggleRow
          label="Show Low Stock Alerts"
          checked={value.showLowStockAlerts}
          onChange={(v) => patch({ showLowStockAlerts: v })}
        />
        <SettingsToggleRow
          label="Show Product Images"
          checked={value.showProductImages}
          onChange={(v) => patch({ showProductImages: v })}
        />
      </section>
    </div>
  );
}

/* ── Payment Settings ─────────────────────────────────────────────────────── */

export function PaymentSettingsEditor({
  value,
  errors,
  onChange,
}: {
  value: PaymentSettings;
  errors: SettingsValidationErrors;
  onChange: (next: PaymentSettings) => void;
}) {
  const toggleMethod = (id: PaymentMethodId, enabled: boolean) => {
    onChange({
      ...value,
      enabledMethods: { ...value.enabledMethods, [id]: enabled },
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <section className="divide-y divide-edge-subtle overflow-hidden rounded-xl border border-edge-subtle bg-surface">
        <SettingsToggleRow
          label="Cash"
          checked={value.enabledMethods.cash}
          onChange={(v) => toggleMethod("cash", v)}
        />
        <SettingsToggleRow
          label="UPI"
          description="Manual confirmation only — no automatic bank verification."
          checked={value.enabledMethods.upi}
          onChange={(v) => toggleMethod("upi", v)}
        />
        <SettingsToggleRow
          label="Credit"
          description="Follows customer credit & ledger rules."
          checked={value.enabledMethods.credit}
          onChange={(v) => toggleMethod("credit", v)}
        />
        <SettingsToggleRow
          label="Mixed Payments"
          description="Enable where supported by billing checkout."
          checked={value.enabledMethods.mixed}
          onChange={(v) => toggleMethod("mixed", v)}
        />
      </section>

      {errors.enabledMethods && (
        <p className="text-[12px] font-medium text-error-text">
          {errors.enabledMethods}
        </p>
      )}

      <section className="flex flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-3.5">
        <SettingsField
          label="Default Payment Method"
          error={errors.defaultMethod}
        >
          <SettingsSelect
            value={value.defaultMethod}
            onChange={(v) => onChange({ ...value, defaultMethod: v })}
            options={[
              { value: "cash", label: "Cash" },
              { value: "upi", label: "UPI" },
              { value: "credit", label: "Credit" },
              { value: "mixed", label: "Mixed" },
            ]}
          />
        </SettingsField>

        <SettingsField
          label="Business UPI ID"
          error={errors.businessUpiId}
          hint="Never enter UPI PIN or banking passwords."
        >
          <SettingsInput
            value={value.businessUpiId}
            placeholder="e.g. shopname@bank"
            hasError={Boolean(errors.businessUpiId)}
            onChange={(v) => onChange({ ...value, businessUpiId: v })}
          />
        </SettingsField>

        <SettingsField label="UPI Display Name">
          <SettingsInput
            value={value.upiDisplayName}
            onChange={(v) => onChange({ ...value, upiDisplayName: v })}
          />
        </SettingsField>
      </section>
    </div>
  );
}

/* ── Appearance ───────────────────────────────────────────────────────────── */

export function AppearanceSettingsEditor({
  value,
  onChange,
}: {
  value: AppearanceSettings;
  onChange: (next: AppearanceSettings) => void;
}) {
  const patch = (p: Partial<AppearanceSettings>) =>
    onChange({ ...value, ...p });

  return (
    <div className="flex flex-col gap-3">
      <section className="flex flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-3.5">
        <SettingsField
          label="Theme (Preview Preference)"
          hint="Dark theme tokens will expand in future UI updates."
        >
          <SettingsSelect
            value={value.theme}
            onChange={(v) => patch({ theme: v })}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark (Preview)" },
              { value: "system", label: "System Default" },
            ]}
          />
        </SettingsField>

        <SettingsField label="Display Density">
          <SettingsSelect
            value={value.density}
            onChange={(v) => patch({ density: v })}
            options={[
              { value: "compact", label: "Compact" },
              { value: "comfortable", label: "Comfortable" },
            ]}
          />
        </SettingsField>

        <SettingsField label="Default Landing Page">
          <SettingsSelect
            value={value.defaultLandingPage}
            onChange={(v) => patch({ defaultLandingPage: v })}
            options={[
              { value: "/", label: "Home" },
              { value: "/inventory", label: "Inventory" },
              { value: "/billing", label: "Billing" },
              { value: "/customers", label: "Customers" },
            ]}
          />
        </SettingsField>
      </section>

      <section className="divide-y divide-edge-subtle overflow-hidden rounded-xl border border-edge-subtle bg-surface">
        <SettingsToggleRow
          label="Show Product Thumbnails"
          checked={value.showThumbnails}
          onChange={(v) => patch({ showThumbnails: v })}
        />
        <SettingsToggleRow
          label="Hide Financial Amounts by Default"
          checked={value.hideFinancialAmountsDefault}
          onChange={(v) => patch({ hideFinancialAmountsDefault: v })}
        />
      </section>

      <p className="flex items-center gap-1.5 px-1 text-[11px] text-fg-muted">
        <Info size={13} />
        Language: English · Currency: INR (₹) · Timezone: Asia/Kolkata
      </p>
    </div>
  );
}

/* ── Notifications ────────────────────────────────────────────────────────── */

export function NotificationSettingsEditor({
  value,
  onChange,
}: {
  value: NotificationSettings;
  onChange: (next: NotificationSettings) => void;
}) {
  const patch = (p: Partial<NotificationSettings>) =>
    onChange({ ...value, ...p });

  return (
    <div className="flex flex-col gap-2.5">
      <section className="divide-y divide-edge-subtle overflow-hidden rounded-xl border border-edge-subtle bg-surface">
        <SettingsToggleRow
          label="Low Stock Alerts"
          checked={value.lowStockAlerts}
          onChange={(v) => patch({ lowStockAlerts: v })}
        />
        <SettingsToggleRow
          label="Out-of-Stock Alerts"
          checked={value.outOfStockAlerts}
          onChange={(v) => patch({ outOfStockAlerts: v })}
        />
        <SettingsToggleRow
          label="Customer Payment Reminders"
          description="Preference only — no SMS/WhatsApp sent yet."
          checked={value.customerPaymentReminders}
          onChange={(v) => patch({ customerPaymentReminders: v })}
        />
        <SettingsToggleRow
          label="Supplier Payment Reminders"
          description="Preference only — no external messages sent."
          checked={value.supplierPaymentReminders}
          onChange={(v) => patch({ supplierPaymentReminders: v })}
        />
        <SettingsToggleRow
          label="Pending Stock Review"
          checked={value.pendingStockReview}
          onChange={(v) => patch({ pendingStockReview: v })}
        />
        <SettingsToggleRow
          label="Backup Reminders"
          checked={value.backupReminders}
          onChange={(v) => patch({ backupReminders: v })}
        />
        <SettingsToggleRow
          label="Sync Failure Alerts"
          checked={value.syncFailureAlerts}
          onChange={(v) => patch({ syncFailureAlerts: v })}
        />
      </section>
      <p className="px-1 text-[11px] text-fg-muted">
        Push, SMS, email, and WhatsApp delivery require future backend services.
      </p>
    </div>
  );
}

/* ── Privacy & Security ───────────────────────────────────────────────────── */

export function PrivacySecurityEditor({
  value,
  isOwner,
  onChange,
}: {
  value: PrivacySecuritySettings;
  isOwner: boolean;
  onChange: (next: PrivacySecuritySettings) => void;
}) {
  const patch = (p: Partial<PrivacySecuritySettings>) =>
    onChange({ ...value, ...p });

  return (
    <div className="flex flex-col gap-3">
      <section className="divide-y divide-edge-subtle overflow-hidden rounded-xl border border-edge-subtle bg-surface">
        <SettingsToggleRow
          label="Hide Financial Amounts"
          checked={value.hideFinancialAmounts}
          onChange={(v) => patch({ hideFinancialAmounts: v })}
        />
        <SettingsToggleRow
          label="Privacy Mode"
          description="Keep sensitive totals masked on startup."
          checked={value.privacyMode}
          onChange={(v) => patch({ privacyMode: v })}
        />
        <SettingsToggleRow
          label="Confirm Sensitive Actions"
          checked={value.confirmSensitiveActions}
          onChange={(v) => patch({ confirmSensitiveActions: v })}
        />
      </section>

      <section className="flex flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-3.5">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-bold text-fg-primary">
            Authentication Preferences
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-surface-subtle px-2 py-0.5 text-[10px] font-semibold uppercase text-fg-muted">
            <Lock size={10} />
            Backend Pending
          </span>
        </div>
        <SettingsField label="Automatic Screen Lock">
          <SettingsSelect
            value={value.autoScreenLock}
            onChange={(v) => patch({ autoScreenLock: v })}
            options={[
              { value: "off", label: "Off" },
              { value: "1m", label: "1 minute" },
              { value: "5m", label: "5 minutes" },
              { value: "15m", label: "15 minutes" },
              { value: "30m", label: "30 minutes" },
            ]}
          />
        </SettingsField>
        {isOwner && (
          <SettingsField label="Session Timeout (Owner-only)">
            <SettingsSelect
              value={value.sessionTimeout}
              onChange={(v) => patch({ sessionTimeout: v })}
              options={[
                { value: "15m", label: "15 minutes" },
                { value: "1h", label: "1 hour" },
                { value: "8h", label: "8 hours" },
                { value: "24h", label: "24 hours" },
              ]}
            />
          </SettingsField>
        )}
        <p className="text-[11px] text-fg-muted">
          Screen lock and session timeout enforcement require future backend
          authentication.
        </p>
      </section>
    </div>
  );
}
