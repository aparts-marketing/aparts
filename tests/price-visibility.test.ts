import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FINANCIAL_PRIVACY_STORAGE_KEY } from "../src/home/useFinancialPrivacy.ts";
import {
  DEFAULT_PRICE_DISPLAY_MODE,
  getPriceDisplayOption,
  getPriceVisibilityStorageKey,
  isPriceDisplayMode,
  PRICE_DISPLAY_MODES,
  PRICE_DISPLAY_OPTIONS,
  PRICE_VISIBILITY_STORAGE_KEY,
  shouldShowRetailPrice,
  shouldShowWholesalePrice,
} from "../src/inventory/priceVisibility.ts";
import { formatOptionalINRPaise } from "../src/inventory/productDisplay.ts";

describe("Phase 05.5 priceVisibility rules", () => {
  it("defines exactly four modes with Both Prices default and separate user-ready storage key", () => {
    assert.deepEqual(PRICE_DISPLAY_MODES, [
      "retail",
      "wholesale",
      "both",
      "hidden",
    ]);
    assert.equal(PRICE_DISPLAY_OPTIONS.length, 4);
    assert.equal(DEFAULT_PRICE_DISPLAY_MODE, "both");
    assert.equal(
      PRICE_VISIBILITY_STORAGE_KEY,
      "aparts.inventory.priceDisplayMode",
    );
    assert.equal(
      getPriceVisibilityStorageKey("owner-1"),
      "aparts.inventory.priceDisplayMode.owner-1",
    );
    assert.notEqual(
      PRICE_VISIBILITY_STORAGE_KEY,
      FINANCIAL_PRIVACY_STORAGE_KEY,
    );
  });

  it("validates stored modes and returns exact labels/descriptions", () => {
    assert.equal(isPriceDisplayMode("both"), true);
    assert.equal(isPriceDisplayMode("retail"), true);
    assert.equal(isPriceDisplayMode("wholesale"), true);
    assert.equal(isPriceDisplayMode("hidden"), true);
    assert.equal(isPriceDisplayMode("cost"), false);
    assert.equal(isPriceDisplayMode(null), false);
    assert.equal(isPriceDisplayMode(undefined), false);

    assert.equal(getPriceDisplayOption("both").label, "Both Prices");
    assert.equal(getPriceDisplayOption("retail").label, "Retail Only");
    assert.equal(getPriceDisplayOption("wholesale").label, "Wholesale Only");
    assert.equal(getPriceDisplayOption("hidden").label, "Hide Prices");
  });

  it("resolves retail and wholesale visibility strictly per mode", () => {
    assert.equal(shouldShowRetailPrice("both"), true);
    assert.equal(shouldShowWholesalePrice("both"), true);

    assert.equal(shouldShowRetailPrice("retail"), true);
    assert.equal(shouldShowWholesalePrice("retail"), false);

    assert.equal(shouldShowRetailPrice("wholesale"), false);
    assert.equal(shouldShowWholesalePrice("wholesale"), true);

    assert.equal(shouldShowRetailPrice("hidden"), false);
    assert.equal(shouldShowWholesalePrice("hidden"), false);
  });

  it("distinguishes genuinely configured ₹0 from missing prices and formats Indian grouping/decimals", () => {
    assert.equal(formatOptionalINRPaise(null), "—");
    assert.equal(formatOptionalINRPaise(undefined), "—");
    assert.equal(formatOptionalINRPaise(0), "₹0");
    assert.equal(formatOptionalINRPaise(500), "₹5");
    assert.equal(formatOptionalINRPaise(2500), "₹25");
    assert.equal(formatOptionalINRPaise(12000), "₹120");
    assert.equal(formatOptionalINRPaise(125000), "₹1,250");
    assert.equal(formatOptionalINRPaise(1250000), "₹12,500");
    assert.equal(formatOptionalINRPaise(12500000), "₹1,25,000");
    assert.equal(formatOptionalINRPaise(12550), "₹125.50");
  });
});
