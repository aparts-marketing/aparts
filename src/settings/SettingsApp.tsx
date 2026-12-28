import {
  ArrowLeft,
  Bell,
  ChevronRight,
  Cloud,
  DatabaseBackup,
  HelpCircle,
  History,
  Info,
  Lock,
  Palette,
  Package,
  Printer,
  ReceiptText,
  RotateCcw,
  Search,
  ShieldCheck,
  Store,
  UserCircle2,
  UserCog,
  Wallet,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "../design-system";
import { BottomSheet } from "../layout/Overlay";
import {
  AboutApartsView,
  HelpSupportView,
  PersonalProfileView,
} from "./HelpAndAboutViews";
import { PrinterSettingsEditor } from "./PrinterAndInvoiceView";
import {
  AppearanceSettingsEditor,
  BillingSettingsEditor,
  InventorySettingsEditor,
  NotificationSettingsEditor,
  PaymentSettingsEditor,
  PrivacySecurityEditor,
  ShopProfileEditor,
} from "./SettingsSectionScreens";
import {
  extractChangedFields,
  getSettingsSummaryValue,
  SETTINGS_GROUPS,
  SETTINGS_NAV_ITEMS,
  validateSettingsSection,
} from "./settingsRules";
import type {
  AppSettings,
  EditableSettingsSectionKey,
  SettingsAppProps,
  SettingsSectionId,
  SettingsValidationErrors,
} from "./types";

const SECTION_KEY_MAP: Partial<
  Record<SettingsSectionId, EditableSettingsSectionKey>
> = {
  shop_profile: "shopProfile",
  billing: "billing",
  print: "print",
  inventory: "inventory",
  payments: "payments",
  appearance: "appearance",
  notifications: "notifications",
  privacy_security: "privacySecurity",
};

function SectionIcon({ id }: { id: SettingsSectionId }) {
  const cls = "h-[18px] w-[18px] shrink-0";
  switch (id) {
    case "personal_profile":
      return <UserCircle2 className={cls} />;
    case "shop_profile":
      return <Store className={cls} />;
    case "billing":
      return <ReceiptText className={cls} />;
    case "print":
      return <Printer className={cls} />;
    case "inventory":
      return <Package className={cls} />;
    case "payments":
      return <Wallet className={cls} />;
    case "appearance":
      return <Palette className={cls} />;
    case "notifications":
      return <Bell className={cls} />;
    case "privacy_security":
      return <ShieldCheck className={cls} />;
    case "staff_permissions":
      return <UserCog className={cls} />;
    case "activity_history":
      return <History className={cls} />;
    case "offline_sync":
      return <Cloud className={cls} />;
    case "backup_restore":
      return <DatabaseBackup className={cls} />;
    case "help_support":
      return <HelpCircle className={cls} />;
    default:
      return <Info className={cls} />;
  }
}

export function SettingsApp({
  role,
  settings,
  onSaveSection,
  onResetSection,
  callbacks,
}: SettingsAppProps) {
  const [activeSection, setActiveSection] = useState<SettingsSectionId | null>(
    null,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [draft, setDraft] = useState<
    AppSettings[EditableSettingsSectionKey] | null
  >(null);
  const [errors, setErrors] = useState<SettingsValidationErrors>({});
  const [showDiscard, setShowDiscard] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const [notice, setNotice] = useState("");
  const isOwner = role === "owner";

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SETTINGS_NAV_ITEMS.filter((item) => {
      if (item.ownerOnly && !isOwner) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.keywords.includes(q)
      );
    });
  }, [searchQuery, isOwner]);

  const activeNav = activeSection
    ? (SETTINGS_NAV_ITEMS.find((i) => i.id === activeSection) ?? null)
    : null;
  const activeKey = activeSection ? SECTION_KEY_MAP[activeSection] : undefined;

  const isDirty = useMemo(() => {
    if (!activeKey || !draft) return false;
    const patch = extractChangedFields(
      settings[activeKey],
      draft as AppSettings[typeof activeKey],
    );
    return Object.keys(patch).length > 0;
  }, [activeKey, draft, settings]);

  const openSection = (id: SettingsSectionId) => {
    setNotice("");
    if (id === "staff_permissions" && callbacks?.onOpenStaffManagement) {
      callbacks.onOpenStaffManagement();
      return;
    }
    if (id === "activity_history" && callbacks?.onOpenActivityHistory) {
      callbacks.onOpenActivityHistory();
      return;
    }
    if (id === "offline_sync" && callbacks?.onOpenOfflineSync) {
      callbacks.onOpenOfflineSync();
      return;
    }
    if (id === "backup_restore" && callbacks?.onOpenBackupRestore) {
      callbacks.onOpenBackupRestore();
      return;
    }
    const key = SECTION_KEY_MAP[id];
    setActiveSection(id);
    setDraft(key ? JSON.parse(JSON.stringify(settings[key])) : null);
    setErrors({});
    setShowDiscard(false);
    setShowResetConfirm(false);
  };

  const requestBack = () => {
    if (isDirty) {
      setShowDiscard(true);
      return;
    }
    setActiveSection(null);
    setDraft(null);
    setErrors({});
  };

  const handleSave = () => {
    if (!activeKey || !draft) return;
    const nextErrors = validateSettingsSection(
      activeKey,
      draft as AppSettings[typeof activeKey],
    );
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    try {
      onSaveSection(activeKey, draft as AppSettings[typeof activeKey]);
      setNotice("Settings saved on this device.");
    } catch {
      setNotice("Could not save settings. Check browser storage.");
      return;
    }
    setErrors({});
  };

  const handleConfirmReset = () => {
    if (!activeKey) return;
    try {
      onResetSection(activeKey);
    } catch {
      setShowResetConfirm(false);
      setNotice("Reset failed. Check browser storage.");
      return;
    }
    setActiveSection(null);
    setDraft(null);
    setErrors({});
    setShowResetConfirm(false);
  };

  // Detail Screen
  if (activeSection && activeNav) {
    return (
      <div
        data-testid={`settings-detail-${activeSection}`}
        onChangeCapture={() => setNotice("")}
        className="mx-auto flex w-full max-w-3xl flex-col gap-3 pb-24"
      >
        <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-2 border-b border-edge-subtle bg-surface/95 px-3 py-2 backdrop-blur-sm sm:mx-0 sm:rounded-xl sm:border sm:px-4">
          <div className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              aria-label="Back to settings"
              onClick={requestBack}
              className="ds-focus-ring inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-surface-subtle"
            >
              <ArrowLeft size={20} />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-[16px] font-bold text-fg-primary">
                {activeNav.title}
              </h1>
              <p className="truncate text-[11px] text-fg-muted">
                {activeNav.description}
              </p>
            </div>
          </div>

          {activeKey && (
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              className="ds-focus-ring inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-md border border-edge-default bg-surface px-2.5 text-[11px] font-semibold text-fg-secondary hover:bg-surface-subtle"
            >
              <RotateCcw size={13} />
              <span>Reset</span>
            </button>
          )}
        </div>

        {activeSection === "shop_profile" && draft && (
          <ShopProfileEditor
            value={draft as AppSettings["shopProfile"]}
            errors={errors}
            onChange={(v) => {
              setDraft(v);
              setErrors({});
            }}
          />
        )}
        {activeSection === "billing" && draft && (
          <BillingSettingsEditor
            value={draft as AppSettings["billing"]}
            shopName={settings.shopProfile.businessName}
            errors={errors}
            onChange={(v) => {
              setDraft(v);
              setErrors({});
            }}
          />
        )}
        {activeSection === "inventory" && draft && (
          <InventorySettingsEditor
            value={draft as AppSettings["inventory"]}
            errors={errors}
            onChange={(v) => {
              setDraft(v);
              setErrors({});
            }}
          />
        )}
        {activeSection === "payments" && draft && (
          <PaymentSettingsEditor
            value={draft as AppSettings["payments"]}
            errors={errors}
            onChange={(v) => {
              setDraft(v);
              setErrors({});
            }}
          />
        )}
        {activeSection === "appearance" && draft && (
          <AppearanceSettingsEditor
            value={draft as AppSettings["appearance"]}
            onChange={(v) => setDraft(v)}
          />
        )}
        {activeSection === "notifications" && draft && (
          <NotificationSettingsEditor
            value={draft as AppSettings["notifications"]}
            onChange={(v) => setDraft(v)}
          />
        )}
        {activeSection === "privacy_security" && draft && (
          <PrivacySecurityEditor
            value={draft as AppSettings["privacySecurity"]}
            isOwner={isOwner}
            onChange={(v) => setDraft(v)}
          />
        )}

        {activeSection === "personal_profile" && (
          <PersonalProfileView role={role} />
        )}
        {activeSection === "print" && draft && (
          <PrinterSettingsEditor
            value={draft as AppSettings["print"]}
            shopProfile={settings.shopProfile}
            billing={settings.billing}
            onChange={(v) => setDraft(v)}
          />
        )}
        {activeSection === "help_support" && <HelpSupportView />}
        {activeSection === "about" && (
          <AboutApartsView onCopyNotice={setNotice} />
        )}

        {!activeKey &&
          activeSection !== "personal_profile" &&
          activeSection !== "help_support" &&
          activeSection !== "about" && (
            <section className="flex flex-col gap-2 rounded-xl border border-edge-subtle bg-surface p-4 text-[13px]">
              <p className="font-semibold text-fg-primary">{activeNav.title}</p>
              <p className="leading-5 text-fg-secondary">
                This feature is not available in this preview yet.
              </p>
            </section>
          )}

        {notice && (
          <p role="status" className="text-sm text-fg-brand">
            {notice}
          </p>
        )}
        {/* Sticky Save Bar — ONLY visible when unsaved changes exist */}
        {activeKey && isDirty && (
          <div className="fixed bottom-[var(--settings-bottom,0px)] left-0 right-0 z-20 border-t border-edge-subtle bg-surface/95 px-4 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] backdrop-blur-sm">
            <div className="mx-auto flex max-w-3xl gap-2">
              <Button variant="outline" fullWidth onClick={requestBack}>
                Discard
              </Button>
              <Button
                variant="primary"
                fullWidth
                data-testid="settings-save-button"
                onClick={handleSave}
              >
                Save Changes
              </Button>
            </div>
          </div>
        )}

        {/* Unsaved Changes Confirm */}
        <BottomSheet
          open={showDiscard}
          title="Discard unsaved changes?"
          onClose={() => setShowDiscard(false)}
        >
          <div className="flex flex-col gap-3 text-[13px]">
            <p className="text-fg-secondary">
              Your edits in {activeNav.title} have not been saved yet.
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                fullWidth
                onClick={() => setShowDiscard(false)}
              >
                Keep Editing
              </Button>
              <button
                type="button"
                onClick={() => {
                  setShowDiscard(false);
                  setActiveSection(null);
                  setDraft(null);
                  setErrors({});
                }}
                className="ds-focus-ring inline-flex min-h-touch w-full items-center justify-center rounded-md border border-error-border bg-error-text px-4 text-[14px] font-semibold text-white"
              >
                Discard
              </button>
            </div>
          </div>
        </BottomSheet>

        {/* Section Reset Confirm */}
        <BottomSheet
          open={showResetConfirm}
          title={`Reset ${activeNav.title}?`}
          onClose={() => setShowResetConfirm(false)}
        >
          <div className="flex flex-col gap-3 text-[13px]">
            <p className="text-fg-secondary">
              This resets only <strong>{activeNav.title}</strong> preferences to
              defaults. Inventory, bills, customers, and suppliers are never
              affected.
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                fullWidth
                onClick={() => setShowResetConfirm(false)}
              >
                Cancel
              </Button>
              <Button variant="primary" fullWidth onClick={handleConfirmReset}>
                Reset Defaults
              </Button>
            </div>
          </div>
        </BottomSheet>
      </div>
    );
  }

  // Settings Home (compact grouped navigation rows)
  return (
    <div
      data-testid="settings-home"
      className="mx-auto flex w-full max-w-3xl flex-col gap-3 pb-8"
    >
      <div>
        <h1 className="text-[20px] font-bold leading-6 text-fg-primary">
          Settings
        </h1>
        <p className="text-[12px] text-fg-muted">
          Shop profile, preferences &amp; system options
        </p>
      </div>

      {/* Search Settings */}
      <div className="relative">
        <Search
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted"
        />
        <input
          type="search"
          data-testid="settings-search-input"
          aria-label="Search settings"
          placeholder="Search settings..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="ds-focus-ring min-h-touch w-full rounded-lg border border-edge-default bg-surface pl-9 pr-9 text-[14px] text-fg-primary placeholder:text-fg-muted"
        />
        {searchQuery && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setSearchQuery("")}
            className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded text-fg-muted"
          >
            <X size={15} />
          </button>
        )}
      </div>

      {!isOwner && (
        <div className="flex items-center gap-2 rounded-lg border border-edge-subtle bg-surface-subtle px-3 py-2 text-[12px] text-fg-secondary">
          <Lock size={14} className="shrink-0" />
          <span>Owner-only business and system settings are hidden.</span>
        </div>
      )}

      {visibleItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-edge-default bg-surface p-6 text-center text-[13px] text-fg-muted">
          No matching settings found.
        </div>
      ) : (
        SETTINGS_GROUPS.map((group) => {
          const items = visibleItems.filter((i) => i.group === group.id);
          if (items.length === 0) return null;
          return (
            <section key={group.id} className="flex flex-col gap-1">
              <h2 className="px-1 text-[11px] font-bold uppercase tracking-wider text-fg-muted">
                {group.label}
              </h2>
              <ul className="divide-y divide-edge-subtle overflow-hidden rounded-xl border border-edge-subtle bg-surface">
                {items.map((item) => {
                  const summary = getSettingsSummaryValue(item.id, settings);
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        data-testid={`settings-nav-${item.id}`}
                        onClick={() => openSection(item.id)}
                        className="ds-focus-ring flex min-h-[58px] w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-surface-subtle/60"
                      >
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-subtle text-fg-brand">
                          <SectionIcon id={item.id} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-semibold text-fg-primary">
                            {item.title}
                          </p>
                          <p className="truncate text-[11px] text-fg-muted">
                            {item.description}
                          </p>
                        </div>
                        {summary && (
                          <span className="hidden max-w-[110px] truncate text-[12px] font-medium text-fg-muted sm:inline">
                            {summary}
                          </span>
                        )}
                        <ChevronRight
                          size={16}
                          className="shrink-0 text-fg-muted"
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}
