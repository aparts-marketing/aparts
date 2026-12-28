import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HELP_FAQS, HELP_GUIDES } from "../src/settings/helpContent.ts";
import { createSettingsPreviewRepository } from "../src/settings/settingsRepository.ts";
import {
  DEFAULT_APP_SETTINGS,
  isValidIndianPhone,
  isValidUpiId,
  validateSettingsSection,
} from "../src/settings/settingsRules.ts";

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

describe("Phase 19.1 & 19.2 — Settings, Print, Help & Diagnostics", () => {
  it("validates UPI IDs, Indian phones, PIN codes, GSTIN, invoice prefix, and enabled payment methods", () => {
    assert.equal(isValidUpiId("shop@okaxis"), true);
    assert.equal(isValidUpiId("invalid-upi"), false);
    assert.equal(isValidIndianPhone("+91 98470 00099"), true);
    assert.equal(isValidIndianPhone("12345"), false);

    assert.ok(
      validateSettingsSection("shopProfile", {
        ...DEFAULT_APP_SETTINGS.shopProfile,
        businessName: "   ",
      }).businessName,
    );
    assert.ok(
      validateSettingsSection("shopProfile", {
        ...DEFAULT_APP_SETTINGS.shopProfile,
        pinCode: "123",
      }).pinCode,
    );
    assert.ok(
      validateSettingsSection("shopProfile", {
        ...DEFAULT_APP_SETTINGS.shopProfile,
        gstin: "BAD",
      }).gstin,
    );
    assert.ok(
      validateSettingsSection("billing", {
        ...DEFAULT_APP_SETTINGS.billing,
        invoicePrefix: "",
      }).invoicePrefix,
    );
    assert.ok(
      validateSettingsSection("payments", {
        ...DEFAULT_APP_SETTINGS.payments,
        enabledMethods: {
          cash: false,
          upi: false,
          credit: false,
          mixed: false,
        },
      }).enabledMethods,
    );
  });

  it("saves only changed fields, persists print settings across reload, and resets only the selected section", () => {
    const storage = memStorage();
    const repo = createSettingsPreviewRepository({ storage });

    const b = repo.saveSection("billing", {
      ...DEFAULT_APP_SETTINGS.billing,
      invoicePrefix: "APT",
    });
    assert.deepEqual(b.changedKeys, ["invoicePrefix"]);

    const p = repo.saveSection("print", {
      ...DEFAULT_APP_SETTINGS.print,
      paperSize: "thermal_58mm",
      copies: 2,
    });
    assert.deepEqual(p.changedKeys.sort(), ["copies", "paperSize"]);

    const reloaded = createSettingsPreviewRepository({ storage });
    assert.equal(reloaded.loadSettings().billing.invoicePrefix, "APT");
    assert.equal(reloaded.loadSettings().print.paperSize, "thermal_58mm");
    assert.equal(reloaded.loadSettings().print.copies, 2);

    // Resetting print must NOT reset billing!
    const afterReset = reloaded.resetSection("print");
    assert.equal(afterReset.print.paperSize, "thermal_80mm");
    assert.equal(afterReset.billing.invoicePrefix, "APT");
  });

  it("ships all 17 offline help guides and FAQs without invented support phone or email", () => {
    assert.equal(HELP_GUIDES.length, 17);
    assert.ok(HELP_FAQS.length >= 5);
    const joined = JSON.stringify({ HELP_GUIDES, HELP_FAQS });
    assert.equal(/\+91\s?\d{10}/.test(joined), false);
    assert.equal(/@gmail\.com|@aparts/i.test(joined), false);
  });
});
