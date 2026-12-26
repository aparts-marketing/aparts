export const categories = [
  "Gas Stove",
  "Pressure Cooker",
  "Washing Machine",
  "Refrigerator",
];
export const levels = [
  "High",
  "Medium",
  "Low",
  "Very Low",
  "Out of Stock",
] as const;
export type Stock =
  | { mode: "Counted"; qty: number | null; limit: number }
  | { mode: "Manual"; level: (typeof levels)[number] | null };
export type Rate = "Retail" | "Wholesale";
export type Product = {
  sku: string;
  name: string;
  category: string;
  photo: number | string;
  stock: Stock;
  cost: number | null;
  Retail: number | null;
  Wholesale: number | null;
};
export function status(s: Stock) {
  if (s.mode === "Manual")
    return !s.level
      ? "Unset"
      : s.level === "Out of Stock"
        ? "Out of stock"
        : s.level.includes("Low")
          ? "Low stock"
          : "In stock";
  return s.qty === null
    ? "Unset"
    : s.qty === 0
      ? "Out of stock"
      : s.qty <= s.limit
        ? "Low stock"
        : "In stock";
}
export function stockText(s: Stock) {
  return s.mode === "Manual"
    ? (s.level ?? "Not set")
    : s.qty === null
      ? "Not set"
      : s.qty + " pc" + (s.qty === 1 ? "" : "s");
}
export function normalize(s: string) {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
export function similar(name: string, other: string) {
  const a = normalize(name),
    b = normalize(other);
  if (a.length < 3) return false;
  if (
    b.includes(a) ||
    a.includes(b) ||
    a.split(" ").some((w) => w.length >= 4 && b.split(" ").includes(w))
  )
    return true;
  // Edit distance catches spelling mistakes in short names.
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (const x of a) {
    const next = [row[0] + 1];
    for (let i = 0; i < b.length; i++)
      next.push(
        Math.min(next[i] + 1, row[i + 1] + 1, row[i] + Number(x !== b[i])),
      );
    row = next;
  }
  return row[b.length] <= Math.max(1, Math.floor(b.length / 5));
}
export const money = (n: number | null) =>
  n === null || !Number.isFinite(n)
    ? "—"
    : "₹" +
      (n / 100).toLocaleString("en-IN", {
        minimumFractionDigits: n % 100 ? 2 : 0,
        maximumFractionDigits: 2,
      });
export const amount = (n: number | null) => (n === null ? "" : String(n / 100));
export const validMoney = (s: string) => /^\d{1,8}(\.\d{1,2})?$/.test(s);
export const paise = (s: string) => Math.round(Number(s) * 100);
export const skuFor = (id: number) => "AP-" + (1001 + id);
const samples: [
  string,
  number,
  number | (typeof levels)[number],
  number,
  number,
  number | null,
][] = [
  ["Brass Burner – Large", 0, 24, 185, 220, 280],
  ["Cooker Gasket – 5L", 1, 4, 100, 110, 120],
  ["Water Inlet Valve", 2, 16, 240, 290, 350],
  ["Fridge Compressor", 3, 0, 2450, 2800, 3200],
  ["Pressure Regulator", 1, "High", 85, 100, 140],
  ["Drain Pump Motor", 2, 8, 420, 500, 650],
  ["Thermostat – Single Door", 3, 3, 180, 220, 275],
  ["Pan Support – Square", 0, "Medium", 95, 125, 160],
  ["Cooker Handle – 3L", 1, 18, 60, 75, 95],
  ["Pulsator Plate", 2, 9, 340, 410, 495],
  ["Condenser Fan Motor", 3, 0, 590, 680, 800],
  ["Stove Control Knob", 0, "Low", 20, 30, 45],
  ["Safety Valve", 1, "High", 30, 45, 60],
  ["Drain Hose – 2m", 2, 19, 55, 75, 100],
  ["Fridge Bulb – 15W", 3, 12, 35, 45, null],
  ["Gas Lighter", 0, 2, 60, 80, 110],
];
export type Line = {
  sku: string;
  qty: string;
  rate: string;
  discount: string;
  level: string;
};
export function newDraft() {
  return {
    id: Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join(""),
    mode: "Retail" as Rate,
    lines: [] as Line[],
    name: "",
    phone: "",
    location: "",
    discount: "",
    rounding: "",
    received: "",
    method: "Cash",
  };
}
export type Draft = ReturnType<typeof newDraft>;
export function newLine(p: Product, mode: Rate): Line {
  return {
    sku: p.sku,
    qty: "1",
    rate: amount(p[mode]),
    discount: "",
    level: "",
  };
}
export function calculate(d: Draft, products: Product[]) {
  let error = "";
  const rows = d.lines.map((l) => {
    const product = products.find((p) => p.sku === l.sku)!;
    const qty = Number(l.qty),
      rate = paise(l.rate),
      discount = paise(l.discount);
    if (!/^\d{1,4}$/.test(l.qty) || qty < 1)
      error = "Enter a quantity from 1 to 9999.";
    else if (!validMoney(l.rate))
      error = "Enter a valid selling price for every item.";
    else if (l.discount && (!validMoney(l.discount) || discount > qty * rate))
      error = "Check the item discount.";
    else if (
      (product.stock.mode === "Counted" && (product.stock.qty ?? 0) < qty) ||
      status(product.stock) === "Out of stock" ||
      status(product.stock) === "Unset"
    )
      error = "Check available stock for " + product.name + ".";
    return {
      product,
      qty,
      rate,
      discount,
      value: qty * rate - discount,
      level: l.level,
    };
  });
  const subtotal = rows.reduce((sum, r) => sum + r.value, 0);
  const discount = paise(d.discount),
    rounding = paise(d.rounding);
  if (!Number.isSafeInteger(subtotal) || subtotal > 9999999999)
    error = "Check the bill amount.";
  if (d.discount && (!validMoney(d.discount) || discount > subtotal))
    error = "Check the bill discount.";
  const total = subtotal - discount + rounding;
  if (
    d.rounding &&
    (!/^-?\d{1,8}(\.\d{1,2})?$/.test(d.rounding) ||
      total < 0 ||
      total > 9999999999)
  )
    error = "Check the round-off amount.";
  // Round cumulative shares in integer paise so the last share reconciles exactly.
  let running = 0,
    allocated = 0;
  const items = rows.map((r) => {
    running += r.value;
    const cumulative =
      !error && subtotal
        ? Number(
            (BigInt(running) * BigInt(discount) +
              BigInt(Math.floor(subtotal / 2))) /
              BigInt(subtotal),
          )
        : 0;
    const share = cumulative - allocated;
    allocated = cumulative;
    const net = r.value - share,
      { sku, name, cost } = r.product;
    return {
      sku,
      name,
      cost,
      qty: r.qty,
      rate: r.rate,
      discount: r.discount,
      level: r.level,
      share,
      net,
      below: cost !== null && net < cost * r.qty,
    };
  });
  const received = d.received === "" ? total : paise(d.received);
  if (d.received && (!validMoney(d.received) || received > total))
    error = "Received amount must be between zero and the bill total.";
  const due = total - received;
  if (
    d.mode === "Wholesale" &&
    (!d.location.trim() || !d.name.trim() || !d.phone.trim())
  )
    error = "Enter shop name, phone and location.";
  if (d.mode === "Retail" && due > 0 && !d.name.trim())
    error = "Enter a customer name for credit.";
  if (!items.length) error = "Add items to the bill.";
  return { error, items, subtotal, discount, rounding, total, received, due };
}
export type Sale = ReturnType<typeof calculate> &
  Omit<Draft, "lines" | "discount" | "rounding" | "received"> & {
    date: string;
    number: string;
  };
type PriceChange = {
  sku: string;
  kind: Rate | "cost";
  before: number | null;
  after: number | null;
  actor: string;
  date: string;
};
export type Store = {
  prices: PriceChange[];
  products: Product[];
  sales: Sale[];
  draft: Draft;
  changes: {
    sku: string;
    before: Stock;
    after: Stock;
    reason: string;
    date: string;
    actor: string;
  }[];
};
export function seed(): Store {
  return {
    prices: [],
    draft: newDraft(),
    sales: [],
    changes: [],
    products: samples.map(([name, c, s, cost, w, r], i) => ({
      sku: skuFor(i),
      name,
      category: categories[c],
      photo: i,
      cost: cost * 100,
      Wholesale: w * 100,
      Retail: r === null ? null : r * 100,
      stock:
        typeof s === "number"
          ? { mode: "Counted", qty: s, limit: 5 }
          : { mode: "Manual", level: s },
    })),
  };
}
export function complete(store: Store, id: string, confirmed = false): Store {
  const d = store.draft;
  if (d.id !== id || store.sales.some((s) => s.id === id)) return store;
  const result = calculate(d, store.products);
  if (result.error || (!confirmed && result.items.some((i) => i.below)))
    throw Error(result.error || "Confirm below-cost prices.");
  const sale: Sale = {
    ...result,
    id,
    mode: d.mode,
    name: d.name.trim(),
    location: d.location,
    phone: d.phone,
    method: d.method,
    date: new Date().toISOString(),
    number: "B-" + (1001 + store.sales.length),
  };
  const products = store.products.map((p) => {
    const line = result.items.find((i) => i.sku === p.sku);
    if (!line) return p;
    if (p.stock.mode === "Counted")
      return { ...p, stock: { ...p.stock, qty: p.stock.qty! - line.qty } };
    const level = levels.find((l) => l === line.level);
    return level ? { ...p, stock: { ...p.stock, level } } : p;
  });
  return {
    ...store,
    products,
    sales: [sale, ...store.sales],
    draft: newDraft(),
  };
}

export function saveProduct(store: Store, p: Product, reason?: string): Store {
  const existing = store.products.find((o) => o.sku === p.sku);
  const event = { sku: p.sku, actor: "Owner", date: new Date().toISOString() };
  const changes =
    reason && existing
      ? [
          { ...event, before: existing.stock, after: p.stock, reason },
          ...store.changes,
        ]
      : store.changes;
  const rates = ["cost", "Wholesale", "Retail"] as const;
  const edits = rates
    .filter((kind) => (existing?.[kind] ?? null) !== p[kind])
    .map((kind) => ({
      ...event,
      kind,
      before: existing?.[kind] ?? null,
      after: p[kind],
    }));
  return {
    ...store,
    changes,
    prices: [...edits, ...(store.prices ?? [])],
    products: existing
      ? store.products.map((o) => (o === existing ? p : o))
      : [p, ...store.products],
  };
}
