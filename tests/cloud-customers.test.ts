import { test } from "node:test";
import assert from "node:assert/strict";
import { allocate, period, type Entry } from "../src/cloud-customers/model.ts";
const entries: Entry[] = [50000, 100000, 200000].map((delta, i) => ({
  id: String(i),
  kind: i ? "sale" : "customer_opening",
  source_ref: String(i),
  effective_date: "2026-01-0" + (i + 1),
  created_at: "",
  number: null,
  method: null,
  splits: null,
  delta,
  remaining: delta,
  running: [50000, 150000, 350000][i],
}));
test("cloud collection preview uses oldest first and never spills a targeted payment", () => {
  assert.deepEqual(allocate(entries, 120000, ""), [
    { id: "0", amount: 50000 },
    { id: "1", amount: 70000 },
  ]);
  assert.deepEqual(allocate(entries, 120000, "2"), [
    { id: "2", amount: 120000 },
  ]);
  for (const n of [0, NaN, -1, 0.5, 100001])
    assert.deepEqual(allocate(entries, n, "1"), []);
  assert.deepEqual(allocate(entries, 350001, ""), []);
});
test("filtered ledger carries previous balance even across empty dates", () => {
  assert.deepEqual(period(entries, "2026-01-02", "2026-01-02"), {
    opening: 50000,
    rows: [entries[1]],
    closing: 150000,
  });
  assert.deepEqual(period(entries, "2026-02-01", ""), {
    opening: 350000,
    rows: [],
    closing: 350000,
  });
});
