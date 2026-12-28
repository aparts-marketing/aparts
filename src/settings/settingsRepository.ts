import {
  DEFAULT_APP_SETTINGS,
  extractChangedFields,
  validateSettingsSection,
} from "./settingsRules.ts";
import type { AppSettings, EditableSettingsSectionKey } from "./types.ts";

/**
 * Isolated preview storage namespace for Phase 19.1.
 * NEVER overwrites existing shared keys like `aparts.inventory.viewMode`,
 * `aparts.inventory.priceDisplayMode`, or Home financial privacy state.
 */
export const SETTINGS_PREVIEW_STORAGE_KEY = "aparts.settings.preview.v1";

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

function cloneDefaults(): AppSettings {
  return JSON.parse(JSON.stringify(DEFAULT_APP_SETTINGS)) as AppSettings;
}

function mergeWithDefaults(raw: Partial<AppSettings>): AppSettings {
  const base = cloneDefaults();
  return {
    shopProfile: { ...base.shopProfile, ...(raw.shopProfile ?? {}) },
    billing: { ...base.billing, ...(raw.billing ?? {}) },
    print: { ...base.print, ...(raw.print ?? {}) },
    inventory: { ...base.inventory, ...(raw.inventory ?? {}) },
    payments: {
      ...base.payments,
      ...(raw.payments ?? {}),
      enabledMethods: {
        ...base.payments.enabledMethods,
        ...(raw.payments?.enabledMethods ?? {}),
      },
    },
    appearance: { ...base.appearance, ...(raw.appearance ?? {}) },
    notifications: { ...base.notifications, ...(raw.notifications ?? {}) },
    privacySecurity: {
      ...base.privacySecurity,
      ...(raw.privacySecurity ?? {}),
    },
  };
}

export interface SettingsPreviewRepository {
  loadSettings(): AppSettings;
  saveSection<K extends EditableSettingsSectionKey>(
    section: K,
    nextValue: AppSettings[K],
  ): { settings: AppSettings; changedKeys: string[] };
  resetSection(section: EditableSettingsSectionKey): AppSettings;
  resetAll(): AppSettings;
}

export function createSettingsPreviewRepository(
  options: { storage?: StorageLike | null } = {},
): SettingsPreviewRepository {
  const storage =
    options.storage === undefined ? getDefaultStorage() : options.storage;

  function loadSettings(): AppSettings {
    if (!storage) return cloneDefaults();
    try {
      const raw = storage.getItem(SETTINGS_PREVIEW_STORAGE_KEY);
      if (!raw) return cloneDefaults();
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      if (!parsed || typeof parsed !== "object") return cloneDefaults();
      return mergeWithDefaults(parsed);
    } catch {
      return cloneDefaults();
    }
  }

  function persist(settings: AppSettings): void {
    if (!storage) throw new Error("Browser storage unavailable.");
    storage.setItem(SETTINGS_PREVIEW_STORAGE_KEY, JSON.stringify(settings));
  }

  return {
    loadSettings,

    saveSection(section, nextValue) {
      const errors = validateSettingsSection(section, nextValue);
      const firstError = Object.values(errors)[0];
      if (firstError) {
        throw new Error(firstError);
      }

      const current = loadSettings();
      const patch = extractChangedFields(current[section], nextValue);
      const changedKeys = Object.keys(patch);
      if (changedKeys.length === 0) {
        return { settings: current, changedKeys: [] };
      }

      const updated: AppSettings = {
        ...current,
        [section]: {
          ...current[section],
          ...patch,
        },
      };
      persist(updated);
      return { settings: updated, changedKeys };
    },

    resetSection(section) {
      const current = loadSettings();
      const defaults = cloneDefaults();
      const updated: AppSettings = {
        ...current,
        [section]: defaults[section],
      };
      persist(updated);
      return updated;
    },

    resetAll() {
      const defaults = cloneDefaults();
      if (storage) {
        if (typeof storage.removeItem === "function") {
          storage.removeItem(SETTINGS_PREVIEW_STORAGE_KEY);
        } else {
          storage.setItem(SETTINGS_PREVIEW_STORAGE_KEY, "{}");
        }
      }
      return defaults;
    },
  };
}
