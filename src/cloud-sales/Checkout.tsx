import { useOffline } from "../offline/Offline";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MANUAL_STOCK_LEVELS } from "../home/stockAlerts";
import {
  card,
  input,
  button,
  primary,
  paise,
  money,
  share,
  below,
  type Data,
  type Post,
  type Product,
} from "./model";

type Row = {
  id: string;
  qty: string;
  rate: string;
  discount: string;
  level: string;
};
type Draft = {
  rows: Row[];
  channel: string;
  customer: string;
  discount: string;
  round: boolean;
  paid: string;
  method: string;
};
const rupees = (v: number | null) => (v === null ? "" : String(v / 100));
function initial(data: Data, key: string): Draft {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (Array.isArray(saved?.rows)) return saved;
  } catch {}
  const bill = data.invoices[0];
  return {
    rows:
      bill?.sale_lines.map((l) => ({
        id: l.product_id,
        qty: String(l.qty),
        rate: rupees(l.rate),
        discount: rupees(l.item_discount),
        level: "",
      })) ?? [],
    channel: bill?.channel ?? "retail",
    customer: bill?.customer_id ?? "",
    discount: rupees(bill?.discount ?? 0),
    round: !!bill?.rounding,
    paid: bill ? rupees(bill.snapshot.paid) : "",
    method: bill?.snapshot.method ?? "cash",
  };
}
export function Checkout({
  data,
  post,
  draftKey,
}: {
  data: Data;
  post: Post;
  draftKey: string;
}) {
  const original = data.invoices[0];
  const cached = useOffline()?.cached;
  const [draft, set] = useState(() => initial(data, draftKey));
  const [search, find] = useState("");
  const [review, confirm] = useState(false);
  const [saved, save] = useState(true);
  const { rows, channel } = draft;
  const wholesale = channel === "wholesale";
  function change(update: Partial<Draft>) {
    if (update.rows?.length === 0) {
      try {
        sessionStorage.removeItem(draftKey + ".command");
      } catch {}
    }
    set({ ...draft, ...update });
    confirm(false);
  }
  useEffect(() => {
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(draft));
      save(true);
    } catch {
      save(false);
    }
  }, [draft, draftKey]);
  const active = data.products.filter((p) => !p.archived && p.inventory);
  const matches = active.filter(
    (p) =>
      (p.name + " " + p.sku)
        .toLowerCase()
        .includes(search.trim().toLowerCase()) &&
      !rows.some((r) => r.id === p.id),
  );
  const lookup = (id: string) => active.find((p) => p.id === id);
  function add(p: Product) {
    change({
      rows: [
        ...rows,
        {
          id: p.id,
          qty: "1",
          rate: rupees(wholesale ? p.wholesale : p.retail),
          discount: "",
          level: "",
        },
      ],
    });
    find("");
  }
  const lines = rows.map((r) => ({
    product_id: r.id,
    qty: Number(r.qty),
    rate: paise(r.rate),
    discount: paise(r.discount || "0"),
    level: r.level || null,
  }));
  const totals = lines.map((l) => l.qty * l.rate - l.discount);
  const subtotal = totals.reduce((a, b) => a + b, 0);
  const discount = paise(draft.discount || "0");
  const base = subtotal - discount;
  const net = draft.round ? Math.round(base / 100) * 100 : base;
  const paid = draft.paid === "" ? net : paise(draft.paid);
  const valid =
    lines.length > 0 &&
    lines.length <= 100 &&
    lines.every((l, i) => {
      const p = lookup(l.product_id);
      return (
        p &&
        l.qty >= 1 &&
        Number.isInteger(l.qty) &&
        l.qty <= 1000000 &&
        totals[i] >= 0 &&
        (p.inventory?.mode === "manual"
          ? !!(l.level || p.inventory.level)
          : p.inventory?.qty != null)
      );
    }) &&
    subtotal <= 1e12 &&
    base >= 0 &&
    paid <= net &&
    Number.isSafeInteger(net) &&
    Number.isSafeInteger(paid);
  const warnings: string[] = [],
    negative: string[] = [];
  let running = 0,
    allocated = 0;
  if (valid)
    lines.forEach((l, i) => {
      const p = lookup(l.product_id)!;
      running += totals[i];
      const next = share(discount, running, subtotal);
      if (below(p, totals[i] - next + allocated, l.qty)) warnings.push(p.name);
      allocated = next;
      const old =
        original?.sale_lines.find((x) => x.product_id === p.id)?.qty ?? 0;
      if (p.inventory?.qty != null && p.inventory.qty + old < l.qty)
        negative.push(p.name);
    });
  if (original && original.status !== "posted")
    return <p>This invoice cannot be corrected.</p>;
  return (
    <form
      className="grid min-w-0 gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        if (!review) {
          confirm(true);
          return;
        }
        const f = new FormData(e.currentTarget);
        post(
          original ? "revise" : "sale",
          {
            sale: original?.id,
            reason: f.get("reason"),
            channel,
            lines,
            discount,
            net,
            paid,
            round: draft.round,
            method: draft.method,
            customer: draft.customer === "new" ? null : draft.customer || null,
            name: f.get("name"),
            phone: f.get("phone"),
            location: f.get("location"),
            acceptCost: warnings.length > 0,
            acceptNegative: negative.length > 0,
          },
          draftKey,
        );
      }}
    >
      <div>
        <h1 className="text-xl font-bold">
          {original ? "Correct " + original.number : "New bill"}
        </h1>
        <p className="text-xs text-slate-500">
          {cached
            ? "Saved bills wait on this device for sync. Use an existing customer or take full payment."
            : saved
              ? "Cart saved in this tab · Re-enter new customer details after refresh"
              : "Cart not saved on this device"}
        </p>
      </div>
      <div className={card}>
        <label>
          Price list
          <select
            className={input}
            value={channel}
            onChange={(e) => {
              const channel = e.target.value;
              change({
                channel,
                rows: rows.map((r) => ({
                  ...r,
                  rate: rupees(
                    lookup(r.id)?.[
                      channel === "retail" ? "retail" : "wholesale"
                    ] ?? null,
                  ),
                })),
              });
            }}
          >
            <option value="retail">Retail</option>
            <option value="wholesale">Wholesale</option>
          </select>
        </label>
        {!!rows.length && (
          <p className="text-xs">Changing the price list resets line prices.</p>
        )}
        <label>
          Find product
          <input
            className={input}
            type="search"
            value={search}
            placeholder="Name or SKU"
            onChange={(e) => find(e.target.value)}
          />
        </label>
        {(!rows.length || search) &&
          matches.slice(0, 6).map((p) => (
            <button
              type="button"
              key={p.id}
              className="min-h-11 text-left border-b border-slate-100 font-semibold text-teal-800"
              onClick={() => add(p)}
            >
              + {p.name} · {p.sku}
            </button>
          ))}
        {search && !matches.length && <span>No more matches.</span>}
      </div>
      {rows.map((r, i) => {
        const p = lookup(r.id),
          s = p?.inventory;
        function edit(update: Partial<Row>) {
          change({
            rows: rows.map((x, j) => (i === j ? { ...r, ...update } : x)),
          });
        }
        return (
          <div key={r.id} className={card}>
            <div className="flex items-center justify-between gap-2">
              <strong>{p?.name ?? "Product unavailable"}</strong>
              <button
                className="min-h-11 text-red-700"
                type="button"
                onClick={() => change({ rows: rows.filter((x) => x !== r) })}
              >
                Remove
              </button>
            </div>
            {s?.mode === "manual" ? (
              <label>
                Stock after sale
                <select
                  className={input}
                  value={r.level}
                  onChange={(e) => edit({ level: e.target.value })}
                >
                  <option value="">Keep {s.level ?? "unknown"}</option>
                  {MANUAL_STOCK_LEVELS.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            ) : s?.qty == null ? (
              <Link to="/stock-adjustments" className="text-red-700">
                Set current stock before billing →
              </Link>
            ) : (
              <span>
                {p?.sku} · {s.qty} in stock
              </span>
            )}
            <div className="grid grid-cols-2 gap-2">
              <label>
                Pieces
                <input
                  className={input}
                  type="number"
                  min="1"
                  max="1000000"
                  inputMode="numeric"
                  required
                  value={r.qty}
                  onChange={(e) => edit({ qty: e.target.value })}
                />
              </label>
              <label>
                Unit price (₹)
                <input
                  className={input}
                  inputMode="decimal"
                  required
                  value={r.rate}
                  onChange={(e) => edit({ rate: e.target.value })}
                />
              </label>
            </div>
            <label>
              Item discount (₹)
              <input
                className={input}
                placeholder="0"
                inputMode="decimal"
                value={r.discount}
                onChange={(e) => edit({ discount: e.target.value })}
              />
            </label>
            <strong>{money(totals[i])}</strong>
          </div>
        );
      })}
      {!!rows.length && (
        <>
          <div className={card}>
            <label>
              Bill discount (₹)
              <input
                className={input}
                inputMode="decimal"
                value={draft.discount}
                onChange={(e) => change({ discount: e.target.value })}
              />
            </label>
            <label className="flex items-center gap-2 min-h-11">
              <input
                type="checkbox"
                checked={draft.round}
                onChange={(e) => change({ round: e.target.checked })}
              />
              Round to nearest rupee · {money(net - base)}
            </label>
            <strong className="text-xl">Total · {money(net)}</strong>
            <label>
              Amount received (₹)
              <input
                className={input}
                placeholder="Blank = paid in full"
                inputMode="decimal"
                value={draft.paid}
                onChange={(e) => change({ paid: e.target.value })}
              />
            </label>
            <label>
              Method
              <select
                className={input}
                value={draft.method}
                onChange={(e) => change({ method: e.target.value })}
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
              </select>
            </label>
            <p>
              Received {money(paid)} · Credit {money(net - paid)}
            </p>
            <label>
              Customer
              <select
                className={input}
                required={wholesale || paid < net}
                value={draft.customer}
                onChange={(e) => change({ customer: e.target.value })}
              >
                <option value="">
                  {wholesale || paid < net ? "Select customer" : "Walk-in"}
                </option>
                {!cached && <option value="new">+ New customer</option>}
                {data.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.parties.name} · {c.parties.phone}
                  </option>
                ))}
              </select>
            </label>
            {draft.customer === "new" && (
              <>
                <label>
                  Customer or shop name
                  <input
                    required
                    className={input}
                    name="name"
                    maxLength={120}
                  />
                </label>
                <label>
                  Phone
                  <input
                    required
                    type="tel"
                    className={input}
                    name="phone"
                    placeholder="7–15 digits"
                  />
                </label>
                <label>
                  Location
                  <input
                    className={input}
                    name="location"
                    required
                    maxLength={160}
                  />
                </label>
              </>
            )}
            {original && (
              <label>
                Correction reason
                <input
                  className={input}
                  name="reason"
                  required
                  maxLength={240}
                />
              </label>
            )}
          </div>
          {!valid && (
            <p role="alert">
              Check quantities, stock, prices, discounts and payment. Use up to
              two decimal places.
            </p>
          )}
          {review && (
            <div className={card}>
              <strong>
                {original
                  ? "Reverse original and post corrected bill"
                  : "Review bill"}{" "}
                · {money(net)}
              </strong>
              {warnings.length > 0 && (
                <p role="alert" className="text-red-800">
                  Below cost after discounts · {warnings.join(", ")}
                </p>
              )}
              {negative.length > 0 && (
                <p role="alert" className="text-red-800">
                  Stock will be negative · {negative.join(", ")}
                </p>
              )}
              <button
                className={button}
                type="button"
                onClick={() => confirm(false)}
              >
                Edit Price
              </button>
            </div>
          )}
          <button key={String(review)} className={primary} disabled={!valid}>
            {!review
              ? "Review bill"
              : warnings.length || negative.length
                ? "Continue Sale"
                : original
                  ? "Post correction"
                  : "Complete sale"}
          </button>
          <button
            type="button"
            className="min-h-11 text-red-700"
            onClick={() => {
              if (
                window.confirm(
                  "Clear this cart? Check Sales first if the last save was not confirmed.",
                )
              )
                change({
                  rows: [],
                  discount: "",
                  paid: "",
                  customer: "",
                  round: false,
                });
            }}
          >
            Clear cart
          </button>
        </>
      )}
    </form>
  );
}
