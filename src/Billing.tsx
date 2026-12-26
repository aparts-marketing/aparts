import { useState } from "react";
import { Plus, Trash2, ReceiptText, TriangleAlert } from "lucide-react";
import {
  calculate,
  amount,
  money,
  status,
  levels,
  newDraft,
  normalize,
  type Draft,
  type Sale,
  type Product,
  type Line,
  type Rate,
} from "./model";
import { Dialog, Field, Identity, Select, Badge, SearchBox } from "./ui";
export function Billing({
  draft: d,
  products,
  update,
  add,
  finish,
}: {
  draft: Draft;
  products: Product[];
  update: (d: Draft) => void;
  add: (p: Product) => void;
  finish: (confirmed: boolean) => void;
}) {
  const [dialog, show] = useState(""),
    [query, search] = useState(""),
    [submitted, submit] = useState(false);
  const result = calculate(d, products);
  const { error, items, discount, rounding, subtotal, total, due, received } =
    result;
  const warnings = items.filter((i) => i.below);
  const patch = (fields: Partial<Draft>) => update({ ...d, ...fields });
  const line = (sku: string, fields: Partial<Line>) =>
    patch({
      lines: d.lines.map((l) => (l.sku === sku ? { ...l, ...fields } : l)),
    });
  const close = () => show("");
  const wholesale = d.mode === "Wholesale";
  const choices = products.filter((p) =>
    normalize(p.name + " " + p.sku).includes(normalize(query)),
  );
  const switchMode = (mode: Rate) =>
    patch({
      mode,
      lines: d.lines.map((l) => ({
        ...l,
        rate: amount(products.find((p) => p.sku === l.sku)![mode]),
      })),
    });
  return (
    <>
      <header>
        <h1>Billing</h1>
        <button className="btn" onClick={() => show("reset")}>
          Clear draft
        </button>
      </header>
      <div className="checkout">
        <div className="stack">
          <section className="panel stack">
            <div className="toggle">
              {(["Retail", "Wholesale"] as const).map((m) => (
                <button
                  key={m}
                  aria-pressed={m === d.mode}
                  onClick={() => {
                    if (m !== d.mode) {
                      if (items.length) show("switch");
                      else switchMode(m);
                    }
                  }}
                >
                  {m}
                </button>
              ))}
            </div>
            <Field
              label={wholesale ? "Shop name" : "Customer name"}
              value={d.name}
              required={wholesale || due > 0}
              onChange={(name) => patch({ name })}
              placeholder={wholesale ? "Sample shop" : "Walk-in customer"}
            />
            {wholesale && (
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label="Phone"
                  value={d.phone}
                  type="tel"
                  required
                  onChange={(phone) => patch({ phone })}
                />
                <Field
                  label="Location"
                  value={d.location}
                  required
                  onChange={(location) => patch({ location })}
                />
              </div>
            )}
            <small>Use sample details only. Drafts save on this device.</small>
          </section>
          <section className="panel stack">
            <div className="between">
              <h2>Items ({items.length})</h2>
              <button
                className="btn"
                onClick={() => {
                  search("");
                  show("pick");
                }}
              >
                <Plus />
                Add item
              </button>
            </div>
            {!items.length && (
              <div className="empty">
                <ReceiptText />
                Add a product to start a bill
              </div>
            )}
            {d.lines.map((l, i) => {
              const p = products.find((p) => p.sku === l.sku)!;
              return (
                <div key={l.sku} className="stack line">
                  <div className="between">
                    <Identity product={p} />
                    <button
                      className="icon"
                      aria-label={"Remove " + p.name}
                      onClick={() =>
                        patch({ lines: d.lines.filter((t) => t.sku !== p.sku) })
                      }
                    >
                      <Trash2 />
                    </button>
                  </div>
                  <div className="grid grid-cols-[.65fr_1fr_1fr] gap-2">
                    <Field
                      label="Qty"
                      value={l.qty}
                      type="numeric"
                      onChange={(qty) => line(l.sku, { qty })}
                    />
                    <Field
                      label="Price ₹"
                      value={l.rate}
                      required
                      type="decimal"
                      onChange={(rate) => line(l.sku, { rate })}
                    />
                    <Field
                      label="Discount ₹"
                      value={l.discount}
                      placeholder="0"
                      type="decimal"
                      onChange={(discount) => line(l.sku, { discount })}
                    />
                  </div>
                  {p.stock.mode === "Manual" && (
                    <label>
                      Stock after sale
                      <Select
                        label="Stock after sale"
                        value={l.level || "Keep current level"}
                        options={["Keep current level", ...levels]}
                        onChange={(level) =>
                          line(l.sku, {
                            level: level === "Keep current level" ? "" : level,
                          })
                        }
                      />
                    </label>
                  )}
                  <div className="between">
                    <Badge product={p} />
                    <small>
                      {p.cost === null
                        ? "Unknown cost"
                        : "Cost " + money(p.cost)}
                    </small>
                    <strong>
                      {money(items[i].qty * items[i].rate - items[i].discount)}
                    </strong>
                  </div>
                </div>
              );
            })}
          </section>
        </div>
        <section className="panel stack">
          <h2>Bill summary</h2>
          <div className="between">
            After item discounts<strong>{money(subtotal)}</strong>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Bill discount ₹"
              type="decimal"
              value={d.discount}
              placeholder="0"
              onChange={(discount) => patch({ discount })}
            />
            <Field
              label="Round-off ₹"
              value={d.rounding}
              placeholder="±0"
              onChange={(rounding) => patch({ rounding })}
            />
          </div>
          <div className="between line">
            <h2>Total</h2>
            <h2>{money(total)}</h2>
          </div>
          <div className="toggle">
            {["Cash", "UPI"].map((method) => (
              <button
                key={method}
                aria-pressed={method === d.method}
                onClick={() => patch({ method })}
              >
                {method}
              </button>
            ))}
          </div>
          <Field
            label="Amount received ₹"
            type="decimal"
            placeholder={"Full · " + amount(total)}
            value={d.received}
            onChange={(received) => patch({ received })}
          />
          <div className="between">
            Outstanding<strong>{money(due)}</strong>
          </div>
          {submitted && error && <p role="alert">{error}</p>}
          <button
            className="btn primary"
            onClick={() => {
              submit(true);
              if (!error) {
                if (warnings.length) show("warning");
                else finish(false);
              }
            }}
          >
            Save bill
          </button>
        </section>
      </div>
      {dialog === "pick" && (
        <Dialog title="Add item" close={close}>
          <div className="stack">
            <SearchBox value={query} onChange={search} />
            {!choices.length && <p>No matching products</p>}
            {choices.map((p) => (
              <button
                className="between"
                key={p.sku}
                disabled={["Out of stock", "Unset"].includes(status(p.stock))}
                onClick={() => {
                  add(p);
                  close();
                }}
              >
                <Identity product={p} />
                <span>
                  {money(p[d.mode])}
                  <br />
                  <Badge product={p} />
                </span>
              </button>
            ))}
          </div>
        </Dialog>
      )}
      {dialog === "warning" && (
        <Dialog title="Below-cost sale" close={close}>
          <div className="stack">
            <div className="notice">
              <TriangleAlert />
              The selling price after discounts is below cost.
            </div>
            {warnings.map((i) => (
              <div key={i.sku}>
                <strong>{i.name}</strong>
                <p>
                  Net {money(Math.round(i.net / i.qty))} per piece · Cost{" "}
                  {money(i.cost)}
                </p>
              </div>
            ))}
            <p>
              Bill discount {money(discount)} · Round-off {money(rounding)} ·
              Received {money(received)}
            </p>
            <div className="actions">
              <button className="btn" onClick={close}>
                Edit Price
              </button>
              <button
                className="btn primary"
                onClick={() => {
                  close();
                  finish(true);
                }}
              >
                Continue Sale
              </button>
            </div>
          </div>
        </Dialog>
      )}
      {dialog === "reset" && (
        <Dialog title="Clear this draft?" close={close}>
          <button
            className="btn primary"
            onClick={() => {
              close();
              submit(false);
              update(newDraft());
            }}
          >
            Discard draft
          </button>
        </Dialog>
      )}
      {dialog === "switch" && (
        <Dialog title="Change bill type?" close={close}>
          <div className="stack">
            <p>This replaces all current prices with the selected rates.</p>
            <button
              className="btn primary"
              onClick={() => {
                switchMode(wholesale ? "Retail" : "Wholesale");
                close();
              }}
            >
              Change rates
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
const payment = (s: Sale) =>
  s.due === 0 ? "Paid" : s.received ? "Partial" : "Unpaid";
export function Receipt({ sale: s, close }: { sale: Sale; close: () => void }) {
  return (
    <Dialog title={"Bill " + s.number} close={close}>
      <div className="stack">
        <small>Sample sale · {new Date(s.date).toLocaleString("en-IN")}</small>
        <strong>
          {s.mode} · {s.name || "Walk-in customer"}
        </strong>
        {s.mode === "Wholesale" && (
          <p>
            {s.phone} · {s.location}
          </p>
        )}
        {s.items.map((i) => (
          <div key={i.sku} className="line">
            <div className="between">
              <strong>{i.name}</strong>
              <strong>{money(i.net)}</strong>
            </div>
            <small>
              {i.qty} × {money(i.rate)} · Item discount {money(i.discount)} ·
              Bill share {money(i.share)}
            </small>
            {i.below && <p className="notice">Below-cost sale confirmed</p>}
          </div>
        ))}
        <div className="between line">
          Round-off<b>{money(s.rounding)}</b>
        </div>
        <div className="between">
          Total<b>{money(s.total)}</b>
        </div>
        <div className="between">
          {payment(s)} · {s.method}
          <b>{money(s.received)}</b>
        </div>
        <div className="between">
          Outstanding<b>{money(s.due)}</b>
        </div>
        <button className="btn primary" onClick={close}>
          Done
        </button>
      </div>
    </Dialog>
  );
}
export function History({
  sales,
  customers,
  open,
  bill,
}: {
  sales: Sale[];
  customers: boolean;
  open: (s: Sale) => void;
  bill: () => void;
}) {
  const [query, search] = useState("");
  const rows = sales.filter(
    (s) =>
      (!customers || s.name) &&
      normalize([s.name, s.phone, s.number].join(" ")).includes(
        normalize(query),
      ),
  );
  return (
    <>
      <header>
        <h1>{customers ? "Customers" : "Sales history"}</h1>
        <button className="btn primary" onClick={bill}>
          <Plus />
          New bill
        </button>
      </header>
      <section className="panel stack">
        <SearchBox
          value={query}
          onChange={search}
          placeholder="Search by name or bill number"
        />
        {customers && (
          <small>
            Named customers by bill · Outstanding{" "}
            {money(rows.reduce((a, b) => a + b.due, 0))}
          </small>
        )}
        {!rows.length && (
          <div className="empty">
            <ReceiptText />
            {query
              ? "No matches"
              : customers
                ? "No customer bills yet"
                : "No sales yet"}
          </div>
        )}
        {rows.map((s) => (
          <button key={s.id} className="between line" onClick={() => open(s)}>
            <span>
              <strong>{s.name || "Walk-in customer"}</strong>
              <small>
                {s.number} · {s.mode} ·{" "}
                {new Date(s.date).toLocaleDateString("en-IN")}
              </small>
            </span>
            <span className="text-right">
              <b>{money(s.total)}</b>
              <small>
                {payment(s)} · Due {money(s.due)}
              </small>
            </span>
          </button>
        ))}
      </section>
    </>
  );
}
