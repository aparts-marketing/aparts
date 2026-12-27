import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  DEFAULT_INVENTORY_VIEW_MODE,
  getInventoryViewModeStorageKey,
  INVENTORY_PREFERENCE_KEYS,
  INVENTORY_VIEW_MODE_STORAGE_KEY,
  isInventoryViewMode,
  readInventoryViewMode,
  resolveScrollAnchorSku,
  writeInventoryViewMode,
} from "../src/inventory/InventoryPreferences.ts";
import { PRICE_VISIBILITY_STORAGE_KEY } from "../src/inventory/priceVisibility.ts";

const originalWindow = globalThis.window;

function mockLocalStorage(impl: {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}) {
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { localStorage: impl },
  });
}

afterEach(() => {
  if (originalWindow === undefined) {
    // @ts-expect-error cleanup test global
    delete globalThis.window;
  } else {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: originalWindow,
    });
  }
});

describe("Phase 05.8 InventoryPreferences & scroll anchor helpers", () => {
  it("uses dedicated viewMode key independent from priceDisplayMode and supports user scoping", () => {
    assert.equal(INVENTORY_VIEW_MODE_STORAGE_KEY, "aparts.inventory.viewMode");
    assert.notEqual(
      INVENTORY_PREFERENCE_KEYS.viewMode,
      PRICE_VISIBILITY_STORAGE_KEY,
    );
    assert.equal(getInventoryViewModeStorageKey(), "aparts.inventory.viewMode");
    assert.equal(
      getInventoryViewModeStorageKey("  user-42  "),
      "aparts.inventory.viewMode.user-42",
    );
  });

  it("validates stored view modes and falls back safely to list view", () => {
    assert.equal(DEFAULT_INVENTORY_VIEW_MODE, "list");
    assert.equal(isInventoryViewMode("list"), true);
    assert.equal(isInventoryViewMode("grid"), true);
    assert.equal(isInventoryViewMode("cards"), false);
    assert.equal(isInventoryViewMode(""), false);
    assert.equal(isInventoryViewMode(null), false);
    assert.equal(isInventoryViewMode(123), false);

    const store = new Map<string, string>();
    mockLocalStorage({
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => {
        store.set(k, v);
      },
    });

    // Missing -> list
    assert.equal(readInventoryViewMode(), "list");

    // Invalid -> list
    store.set(INVENTORY_VIEW_MODE_STORAGE_KEY, "invalid-mode");
    assert.equal(readInventoryViewMode(), "list");

    // Valid write & read
    writeInventoryViewMode("grid");
    assert.equal(store.get(INVENTORY_VIEW_MODE_STORAGE_KEY), "grid");
    assert.equal(readInventoryViewMode(), "grid");

    // Scoped preference does not overwrite default
    writeInventoryViewMode("list", "staff-1");
    assert.equal(readInventoryViewMode(), "grid");
    assert.equal(readInventoryViewMode("staff-1"), "list");
  });

  it("handles unavailable browser localStorage gracefully without throwing", () => {
    mockLocalStorage({
      getItem: () => {
        throw new Error("SecurityError: storage blocked");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    });

    assert.equal(readInventoryViewMode(), "list");
    assert.doesNotThrow(() => writeInventoryViewMode("grid"));
  });

  it("resolves exact and fallback scroll anchors across 1, 5, 50, 100, and 500 product lists", () => {
    assert.equal(resolveScrollAnchorSku([], "AP-1001", ["AP-1002"]), null);

    for (const count of [1, 5, 50, 100, 500]) {
      const skus = Array.from({ length: count }, (_, i) => `AP-${1000 + i}`);
      const middleSku = skus[Math.floor(count / 2)]!;
      const lastSku = skus[count - 1]!;

      assert.equal(resolveScrollAnchorSku(skus, middleSku), middleSku);
      assert.equal(resolveScrollAnchorSku(skus, lastSku), lastSku);

      // Missing anchor falls back to nearest available neighbor
      const fallback = skus[Math.max(0, count - 2)]!;
      assert.equal(
        resolveScrollAnchorSku(skus, "AP-MISSING", ["AP-GONE", fallback]),
        fallback,
      );

      // Completely missing anchor & neighbors falls back safely to first item
      assert.equal(
        resolveScrollAnchorSku(skus, "AP-MISSING", ["AP-GONE"]),
        skus[0],
      );
    }
  });
});
