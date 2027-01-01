import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const parts = JSON.parse(readFileSync("src/inventory/spareParts.json", "utf8"));

test("each spare has an identifiable reference, fit guidance and local image", () => {
  const names = new Set();
  const codes = new Set();
  for (const p of parts) {
    assert.ok(p.name && p.family && p.fit && p.check);
    assert.ok(!names.has(p.name.toLowerCase()));
    names.add(p.name.toLowerCase());
    if (p.photo) {
      assert.ok(p.code && !codes.has(p.code) && p.source);
      codes.add(p.code);
      assert.ok(existsSync("public/parts/" + p.code + ".webp"));
    } else {
      assert.ok(Number.isInteger(p.image) && p.image >= 0 && p.image < 32);
      assert.ok(existsSync("public/parts/" + (p.image < 16 ? "one" : "two") + ".png"));
    }
  }
});

test("stove classes are separate and cooker gaskets include common capacities", () => {
  const categories = new Set();
  const capacities = new Set();
  for (const p of parts) {
    categories.add(p.category);
    if (p.family === "Gasket" && p.sizes) {
      assert.equal(p.category, "Pressure Cooker");
      for (const size of p.sizes.split(" ")) capacities.add(size);
    }
  }
  assert.deepEqual(categories, new Set(["Domestic Gas Stove", "High Pressure Gas Stove", "Pressure Cooker"]));
  for (const size of ["3", "4", "5"]) assert.ok(capacities.has(size));
});
