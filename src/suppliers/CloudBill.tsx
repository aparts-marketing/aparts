import { useState } from "react";
import { Link } from "react-router-dom";
import {
  button,
  card,
  input,
  paise,
  primary,
  type Data,
  type Post,
} from "./cloudPurchasing";

const empty = () => ({ product: "", qty: "", cost: "", search: "" });
export function CloudBill({
  data,
  post,
  money,
  supplier,
}: {
  data: Data;
  post: Post;
  money: (n: number) => string;
  supplier: string;
}) {
  const [lines, setLines] = useState([empty()]);
  const [freight, setFreight] = useState("");
  const [external, setExternal] = useState(false);
  const accounts = data.accounts.filter((a) => !a.parties.archived);
  const products = data.products.filter((p) => !p.archived && p.inventory);
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
  const items = lines.map((l) => ({
    product: l.product,
    qty: Number(l.qty),
    cost: paise(l.cost),
  }));
  const total = items.reduce((n, l) => n + l.qty * l.cost, 0);
  const shipping = paise(freight || "0");
  const valid =
    Number.isSafeInteger(total) &&
    total <= 1e12 &&
    shipping <= 1e12 &&
    (total > 0 || shipping === 0) &&
    items.every((l) => l.product && l.qty > 0) &&
    new Set(items.map((l) => l.product)).size === items.length;
  if (!accounts.some((a) => a.kind === "supplier"))
    return (
      <Link className={button} to="/suppliers">
        Add a supplier first →
      </Link>
    );
  if (!products.length)
    return (
      <Link className={button} to="/inventory">
        Add a cloud product first →
      </Link>
    );
  return (
    <form
      className="grid min-w-0 gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        const form = new FormData(e.currentTarget);
        post("bill", {
          supplier: form.get("supplier"),
          ref: form.get("ref"),
          date: form.get("date"),
          freight: shipping,
          payee: form.get("payee") || null,
          lines: items,
        });
      }}
    >
      <div className={card}>
        <label>
          Supplier
          <select
            name="supplier"
            required
            defaultValue={supplier}
            className={input}
          >
            <option value="">Select supplier</option>
            {accounts
              .filter((a) => a.kind === "supplier")
              .map((a) => (
                <option value={a.id} key={a.id}>
                  {a.parties.name} · {a.parties.phone}
                </option>
              ))}
          </select>
        </label>
        <label>
          Bill number
          <input className={input} name="ref" maxLength={80} required />
        </label>
        <label>
          Bill date
          <input
            type="date"
            className={input}
            name="date"
            defaultValue={today}
            max={today}
            required
          />
        </label>
      </div>
      {lines.map((line, i) => {
        function update(change: Partial<typeof line>) {
          setLines(lines.map((l, j) => (j === i ? { ...l, ...change } : l)));
        }
        return (
          <div className={card} key={i}>
            <div className="flex items-center justify-between">
              <strong>Item {i + 1}</strong>
              {lines.length > 1 && (
                <button
                  type="button"
                  className="min-h-11 text-red-700"
                  onClick={() => setLines(lines.filter((_, j) => j !== i))}
                >
                  Remove
                </button>
              )}
            </div>
            {products.length > 10 && (
              <input
                aria-label="Filter products"
                type="search"
                className={input}
                value={line.search}
                placeholder="Search name or SKU"
                onChange={(e) =>
                  update({ search: e.target.value, product: "" })
                }
              />
            )}
            <label>
              Product
              <select
                className={input}
                value={line.product}
                required
                onChange={(e) => update({ product: e.target.value })}
              >
                <option value="">Choose product</option>
                {products
                  .filter((p) =>
                    (p.name + " " + p.sku)
                      .toLowerCase()
                      .includes(line.search.trim().toLowerCase()),
                  )
                  .map((p) => (
                    <option
                      key={p.id}
                      value={p.id}
                      disabled={lines.some(
                        (l, j) => j !== i && l.product === p.id,
                      )}
                    >
                      {p.name} · {p.sku}
                    </option>
                  ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label>
                Pieces
                <input
                  className={input}
                  type="number"
                  min="1"
                  max="1000000"
                  required
                  inputMode="numeric"
                  value={line.qty}
                  onChange={(e) => update({ qty: e.target.value })}
                />
              </label>
              <label>
                Unit cost (₹)
                <input
                  className={input}
                  inputMode="decimal"
                  required
                  value={line.cost}
                  onChange={(e) => update({ cost: e.target.value })}
                />
              </label>
            </div>
            {line.cost && !Number.isFinite(items[i].cost) && (
              <p>Use up to two decimal places.</p>
            )}
          </div>
        );
      })}
      {lines.length < Math.min(products.length, 100) && (
        <button
          type="button"
          className={button}
          onClick={() => setLines([...lines, empty()])}
        >
          + Add item
        </button>
      )}
      <div className={card}>
        <label>
          Freight (₹)
          <input
            className={input}
            placeholder="0.00"
            inputMode="decimal"
            value={freight}
            onChange={(e) => {
              setFreight(e.target.value);
              if (!(paise(e.target.value) > 0)) setExternal(false);
            }}
          />
        </label>
        {shipping > 0 && (
          <label>
            Freight payable to
            <select
              className={input}
              name="payee"
              onChange={(e) => setExternal(!!e.target.value)}
            >
              <option value="">Supplier</option>
              {accounts
                .filter((a) => a.kind === "carrier")
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.parties.name} · Carrier
                  </option>
                ))}
            </select>
          </label>
        )}
        {shipping > 0 && !accounts.some((a) => a.kind === "carrier") && (
          <p>Add external carriers under Suppliers before entering the bill.</p>
        )}
        {valid ? (
          <>
            <strong>
              Supplier due · {money(total + (external ? 0 : shipping))}
            </strong>
            {external && shipping > 0 && (
              <strong>Carrier due · {money(shipping)}</strong>
            )}
          </>
        ) : (
          <p>
            Enter pieces and costs in rupees. Freight needs a positive item
            total.
          </p>
        )}
        <p className="text-xs text-slate-600">
          Posting records the amount due. Receive goods separately to update
          stock.
        </p>
        <button disabled={!valid} className={primary}>
          Post bill
        </button>
      </div>
    </form>
  );
}
