import { useState } from "react";
import { MANUAL_STOCK_LEVELS } from "../home/stockAlerts";
import {
  card,
  input,
  primary,
  money,
  paise,
  share,
  below,
  due,
  type Data,
  type Post,
  type Invoice,
} from "./model";
export function ReturnForm({
  data,
  bill,
  post,
}: {
  data: Data;
  bill?: Invoice;
  post: Post;
}) {
  const [id, choose] = useState("");
  const [qty, setQty] = useState("1");
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState("");
  const [condition, setCondition] = useState("good");
  const [replacement, replace] = useState("");
  const [rate, setRate] = useState("");
  const line = bill?.sale_lines.find((l) => l.id === id);
  const products = data.products.filter((p) => !p.archived && p.inventory);
  const product = products.find((p) => p.id === (bill ? line?.product_id : id));
  const other = products.find((p) => p.id === replacement);
  const balance = bill ? due(data, bill.id) : 0;
  const previous = (l: Invoice["sale_lines"][number]) =>
    l.return_lines.reduce((s, r) => s + r.qty, 0);
  const returned = line ? previous(line) : 0;
  const n = Number(qty);
  const validQty =
    Number.isSafeInteger(n) &&
    n > 0 &&
    n <= (line ? line.qty - returned : 1000000);
  const value = bill
    ? line && validQty
      ? share(line.line_total, returned + n, line.qty) -
        share(line.line_total, returned, line.qty)
      : NaN
    : paise(amount);
  const cost = other ? paise(rate) * n : 0;
  const applied = Math.min(balance, Math.max(value - cost, 0));
  const refund = value - cost - applied;
  const canReturn =
    !!id &&
    !!reason.trim() &&
    validQty &&
    Number.isSafeInteger(refund) &&
    (bill || value <= 1_000_000_000_000) &&
    !!(product || condition !== "good");
  const warning = !!other && below(other, cost, n);
  const levels = (name: string) => (
    <label>
      Observed stock status
      <select className={input} name={name} required>
        <option value="">Select status</option>
        {MANUAL_STOCK_LEVELS.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
  return (
    <form
      className={card}
      onSubmit={(e) => {
        e.preventDefault();
        if (!canReturn) return;
        const f = new FormData(e.currentTarget);
        post(bill ? "return" : "manual", {
          sale: bill?.id,
          line: line?.id,
          returned,
          balance,
          product: product?.id,
          qty: n,
          amount: value,
          condition,
          level: f.get("level"),
          replacement: other?.id,
          rate: other ? paise(rate) : null,
          replacementLevel: f.get("replacementLevel"),
          acceptCost: f.has("accept"),
          method: f.get("method"),
          reason: reason.trim(),
        });
      }}
    >
      <h1 className="text-lg font-bold">
        {bill ? "Return · " + bill.number : "Manual return"}
      </h1>
      {!bill && (
        <p className="text-amber-800">
          No invoice. Verify the product, quantity and refund manually.
        </p>
      )}
      <label>
        Item
        <select
          className={input}
          required
          value={id}
          onChange={(e) => {
            choose(e.target.value);
            setQty("1");
          }}
        >
          <option value="">Choose item</option>
          {bill
            ? bill.sale_lines.map((l) => (
                <option value={l.id} key={l.id} disabled={previous(l) >= l.qty}>
                  {l.item_name} · {l.qty - previous(l)} left
                </option>
              ))
            : products.map((p) => (
                <option value={p.id} key={p.id}>
                  {p.name} · {p.sku}
                </option>
              ))}
        </select>
      </label>
      <label>
        Return quantity
        <input
          type="number"
          inputMode="numeric"
          min="1"
          max={line ? line.qty - returned : 1000000}
          required
          className={input}
          value={qty}
          onChange={(e) => setQty(e.target.value)}
        />
      </label>
      {!bill && (
        <label>
          Total refund (₹)
          <input
            type="number"
            min="0"
            max="10000000000"
            step="0.01"
            required
            inputMode="decimal"
            className={input}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
      )}
      <label>
        Condition
        <select
          className={input}
          value={condition}
          onChange={(e) => setCondition(e.target.value)}
        >
          <option value="good">Good · restore to stock</option>
          <option value="damaged">Damaged · quarantine</option>
        </select>
      </label>
      {condition === "good" &&
        product?.inventory?.mode === "manual" &&
        levels("level")}
      {bill && (
        <label>
          Resolution
          <select
            className={input}
            value={replacement}
            onChange={(e) => {
              replace(e.target.value);
              const p = products.find((x) => x.id === e.target.value);
              const price =
                bill.channel === "retail" ? p?.retail : p?.wholesale;
              setRate(price == null ? "" : String(price / 100));
            }}
          >
            <option value="">Adjust credit / refund</option>
            {products.map((p) => (
              <option value={p.id} key={p.id}>
                Exchange · {p.name} · {p.sku}
              </option>
            ))}
          </select>
        </label>
      )}
      {other && (
        <>
          <label>
            Replacement unit price (₹)
            <input
              className={input}
              inputMode="decimal"
              required
              value={rate}
              onChange={(e) => setRate(e.target.value)}
            />
          </label>
          {other.inventory?.mode === "manual" && levels("replacementLevel")}
          {warning && (
            <label className="text-red-700">
              <input type="checkbox" name="accept" required /> Below cost ·
              Continue Sale
            </label>
          )}
        </>
      )}
      <label>
        Reason
        <input
          required
          maxLength={240}
          className={input}
          name="reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </label>
      <label>
        Payment method
        <select className={input} name="method">
          <option value="cash">Cash</option>
          <option value="upi">UPI</option>
        </select>
      </label>
      <div className="rounded-xl bg-slate-50 p-3">
        <p>Return value {money(value)}</p>
        {other && (
          <p>
            Replacement × {qty} · {money(cost)}
          </p>
        )}
        <p>Credit reduction {money(applied)}</p>
        <strong>
          {refund < 0 ? "Collect" : "Refund"} {money(Math.abs(refund))}
        </strong>
      </div>
      <p className="text-xs">
        Records the payment only. No money is transferred.
      </p>
      <button className={primary} disabled={!canReturn}>
        Confirm return
      </button>
    </form>
  );
}
