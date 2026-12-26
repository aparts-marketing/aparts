import test from "node:test";
import assert from "node:assert/strict";
import {
  seed,
  newLine,
  complete,
  saveProduct,
  calculate,
  normalize,
  similar,
  status,
} from "../src/model.ts";
function basket(...indexes: number[]) {
  const s = seed();
  s.draft.lines = indexes.map((i) => newLine(s.products[i], "Retail"));
  return s;
}
test("normalized duplicates and spelling suggestions", () => {
  assert.equal(
    normalize("  COOKER  gasket - 5L "),
    normalize("Cooker Gasket – 5L"),
  );
  assert(similar("water inlet valv", "Water Inlet Valve"));
});
test("₹120 less ₹30 needs confirmation and posts once, ₹100 is allowed", () => {
  const s = basket(1),
    d = s.draft;
  d.discount = "30";
  assert.throws(() => complete(s, d.id));
  const done = complete(s, d.id, true);
  assert.equal(done.sales[0].items[0].below, true);
  assert.equal(done.sales[0].total, 9000);
  assert.equal(done.products[1].Retail, 12000);
  assert.deepEqual(done.products[1].stock, {
    mode: "Counted",
    qty: 3,
    limit: 5,
  });
  assert.equal(complete(done, d.id, true), done);
  d.discount = "20";
  assert.equal(complete(s, d.id).sales[0].items[0].below, false);
});
test("discount shares reconcile including residual paise", () => {
  const s = basket(0, 2),
    d = s.draft;
  d.lines[0].rate = "300";
  d.lines[1].rate = "700";
  d.discount = "20";
  assert.deepEqual(
    calculate(d, s.products).items.map((i) => i.net),
    [29400, 68600],
  );
  d.discount = "0.01";
  assert.equal(
    calculate(d, s.products).items.reduce((n, i) => n + i.share, 0),
    1,
  );
});
test("round-off does not affect warnings, anonymous debt blocked", () => {
  const s = basket(1),
    d = s.draft;
  d.lines[0].discount = "21";
  d.rounding = "1";
  d.received = "90";
  assert.match(calculate(d, s.products).error, /customer/);
  d.name = "Test";
  const sale = complete(s, d.id, true).sales[0];
  assert.equal(sale.due, 1000);
  assert(sale.items[0].below);
});
test("manual level changes only on request", () => {
  const s = basket(4);
  assert.equal(status(complete(s, s.draft.id).products[4].stock), "In stock");
  s.draft.lines[0].level = "Low";
  assert.deepEqual(complete(s, s.draft.id).products[4].stock, {
    mode: "Manual",
    level: "Low",
  });
});
test("missing rate, unavailable quantity, invalid payments and incomplete wholesale blocked", () => {
  for (const i of [14, 3]) {
    const s = basket(i);
    assert.throws(() => complete(s, s.draft.id));
  }
  const s = basket(0);
  for (const received of ["-1", "281", "0.001"])
    assert(calculate({ ...s.draft, received }, s.products).error);
  s.draft.mode = "Wholesale";
  assert.throws(() => complete(s, s.draft.id));
});

test("catalog price changes retain the original bill and record actor and amounts", () => {
  const s = basket(1),
    done = complete(s, s.draft.id);
  const next = saveProduct(done, { ...done.products[1], Retail: 14000 });
  assert.equal(next.sales[0].items[0].rate, 12000);
  assert.equal(next.prices.length, 1);
  assert.equal(next.prices[0].actor, "Owner");
  assert.equal(next.prices[0].before, 12000);
  assert.equal(next.prices[0].after, 14000);
});
