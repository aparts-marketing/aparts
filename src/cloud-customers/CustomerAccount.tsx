import { useState } from "react";
import { Link } from "react-router-dom";
import { button, card, input, paise, primary } from "../cloud-sales/model";
import { Dates } from "./Dates";
import {
  allocate,
  balanceOf,
  labels,
  period,
  type Account,
  type Money,
  type Post,
} from "./model";

export function ContactForm({
  account,
  post,
}: {
  account?: Account;
  post: Post;
}) {
  return (
    <form
      className="grid min-w-0 gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        post(
          account ? "edit" : "create",
          Object.fromEntries(new FormData(e.currentTarget)),
        );
      }}
    >
      <label>
        Customer or shop name
        <input
          className={input}
          name="name"
          defaultValue={account?.name}
          required
          maxLength={120}
        />
      </label>
      <label>
        Phone
        <input
          className={input}
          type="tel"
          placeholder="7–15 digits"
          name="phone"
          defaultValue={account?.phone}
          required
        />
      </label>
      <label>
        Location
        <input
          className={input}
          name="location"
          defaultValue={account?.location}
          required
          maxLength={160}
        />
      </label>
      <label>
        Notes (optional)
        <input
          className={input}
          name="notes"
          defaultValue={account?.notes ?? ""}
          maxLength={500}
        />
      </label>
      <button className={primary}>Save customer</button>
    </form>
  );
}

type Props = {
  account: Account;
  post: Post;
  money: Money;
  invoice: string | null;
  hidden: boolean;
};
function Payment({ account: a, post, money, invoice }: Props) {
  const debts = a.entries.filter((e) => e.remaining > 0);
  const [target, pick] = useState(
    debts.find((d) => d.source_ref === invoice)?.id ?? "",
  );
  const [value, set] = useState("");
  const [method, setMethod] = useState("cash");
  const amount = paise(value);
  const balance = balanceOf(a);
  const splits = allocate(debts, amount, target);
  if (invoice && !debts.some((d) => d.source_ref === invoice))
    return (
      <div className={card}>
        <p>The selected invoice has no open balance on this account.</p>
        <Link className={button} to={"/customers?account=" + a.id}>
          Review other dues
        </Link>
      </div>
    );
  const max = target ? debts.find((d) => d.id === target)!.remaining : balance;
  return (
    <form
      className={card}
      onSubmit={(e) => {
        e.preventDefault();
        if (!splits.length) return;
        const f = new FormData(e.currentTarget);
        post("collect", {
          balance,
          amount,
          target: target || null,
          method,
          upi_ref: f.get("upi_ref"),
          splits,
        });
      }}
    >
      <h2 className="font-bold">Collect payment</h2>
      <label>
        Apply to
        <select
          className={input}
          value={target}
          onChange={(e) => pick(e.target.value)}
        >
          <option value="">Oldest dues first</option>
          {debts.map((d) => (
            <option value={d.id} key={d.id}>
              {d.number ?? "Opening balance"} · {money(d.remaining)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Amount received (₹)
        <input
          required
          inputMode="decimal"
          className={input}
          value={value}
          onChange={(e) => set(e.target.value)}
          placeholder="0.00"
        />
      </label>
      <label>
        Method
        <select
          name="method"
          className={input}
          value={method}
          onChange={(e) => setMethod(e.target.value)}
        >
          <option value="cash">Cash</option>
          <option value="upi">UPI</option>
        </select>
      </label>
      {method === "upi" && (
        <label>
          UPI reference (optional)
          <input className={input} name="upi_ref" maxLength={80} />
        </label>
      )}
      {value &&
        (!splits.length ? (
          <p role="alert" className="text-red-800">
            Enter a positive amount up to {money(max)} with up to two decimal
            places.
          </p>
        ) : (
          <div className="grid gap-2 rounded-xl bg-slate-50 p-3">
            <strong>Payment breakdown</strong>
            {splits.map((s) => (
              <p className="flex flex-wrap justify-between gap-1" key={s.id}>
                <span>
                  {debts.find((d) => d.id === s.id)?.number ??
                    "Opening balance"}
                </span>
                <span>{money(s.amount)}</span>
              </p>
            ))}
            <strong className="text-teal-800">
              Remaining due · {money(balance - amount)}
            </strong>
          </div>
        ))}
      <p className="text-xs text-slate-600">
        Record money already received. This does not transfer funds.
      </p>
      <button disabled={!splits.length} className={primary}>
        Record payment
      </button>
    </form>
  );
}

function Opening({ account: a, post }: { account: Account; post: Post }) {
  const opening = a.entries.find((e) => e.kind === "customer_opening");
  const first = a.invoices.map((i) => i.date).sort()[0];
  const cutoff =
    opening?.effective_date ??
    (first
      ? new Date(Date.parse(first) - 86400000).toISOString().slice(0, 10)
      : a.today);
  return (
    <details className={card}>
      <summary className="cursor-pointer min-h-11 py-3 font-semibold text-teal-800">
        {opening ? "Add historical bill" : "+ Opening balance"}
      </summary>
      <form
        className="grid min-w-0 gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          post(opening ? "history" : "opening", {
            date: f.get("date"),
            ref: f.get("ref"),
            amount: paise(String(f.get("amount"))),
          });
        }}
      >
        <p>
          {opening
            ? "Reference only. No change to stock, sales or balance."
            : "Enter old dues once, before the first cloud invoice. This entry cannot be edited."}
        </p>
        {opening && (
          <label>
            Old bill number
            <input required maxLength={80} name="ref" className={input} />
          </label>
        )}
        <label>
          {opening ? "Bill date" : "Balance as of"}
          <input
            required
            name="date"
            type="date"
            max={cutoff}
            className={input}
          />
        </label>
        <label>
          Amount (₹)
          <input
            required
            name="amount"
            type="number"
            inputMode="decimal"
            min="0.01"
            max="10000000000"
            step="0.01"
            className={input}
          />
        </label>
        {!opening && (
          <label className="flex min-h-11 gap-2 items-center">
            <input type="checkbox" required />I checked that these dues exclude
            cloud invoices.
          </label>
        )}
        <button className={primary}>
          {opening ? "Save reference" : "Post opening balance"}
        </button>
      </form>
    </details>
  );
}

export function AccountView(props: Props) {
  const { account: a, money, post, hidden } = props;
  const [start, from] = useState(""),
    [end, to] = useState("");
  const periodData = period(a.entries, start, end);
  const balance = balanceOf(a);
  return (
    <>
      <div className="grid gap-1 rounded-2xl bg-teal-800 p-4 text-white [overflow-wrap:anywhere]">
        <h1 className="text-lg font-bold">{a.name}</h1>
        <p>
          {a.phone} · {a.location}
        </p>
        <p className="mt-2 text-xs">
          {a.archived ? "Archived · " : ""}Outstanding
        </p>
        <strong className="text-2xl">{money(balance)}</strong>
      </div>
      {a.notes && <p className="[overflow-wrap:anywhere]">{a.notes}</p>}
      {a.archived &&
        balance > 0 &&
        (hidden ? (
          <p>Show amounts to record payments.</p>
        ) : (
          <Payment {...props} />
        ))}
      {a.archived ? (
        <button className={button} onClick={() => post("restore", {})}>
          Restore customer
        </button>
      ) : (
        <>
          {hidden ? (
            <p>Show amounts to record payments or opening dues.</p>
          ) : (
            <>
              {balance > 0 && <Payment {...props} />}
              <Opening account={a} post={post} />
            </>
          )}
          <details className={card}>
            <summary className="min-h-11 cursor-pointer py-3 font-semibold text-teal-800">
              Edit customer
            </summary>
            <ContactForm account={a} post={post} />
            <button
              className="mt-2 min-h-11 text-red-800"
              onClick={() => {
                if (window.confirm("Archive customer and keep all records?"))
                  post("archive", {});
              }}
            >
              Archive customer
            </button>
          </details>
        </>
      )}
      <details className={card}>
        <summary className="min-h-11 py-3 cursor-pointer font-bold">
          Invoices · {a.invoices.length + a.history.length}
        </summary>
        {a.invoices.map((i) => (
          <Link
            key={i.id}
            className="block border-t py-3 border-slate-200"
            to={"/sales?invoice=" + i.id}
          >
            <strong className="text-teal-800">{i.number} →</strong>
            <p>
              {i.date} · {i.status}
            </p>
            <p>
              Total {money(i.net)} · Paid at checkout {money(i.paid)}
            </p>
          </Link>
        ))}
        {a.history.map((i) => (
          <p className="border-t border-slate-200 py-3" key={i.id}>
            {i.bill_ref} · {i.bill_date} · {money(i.amount)} · Reference only
          </p>
        ))}
      </details>
      <h2 className="text-lg font-bold">Customer ledger</h2>
      <p className="text-xs text-slate-600">
        Credit sales show only the amount left after checkout.
      </p>
      <Dates start={start} end={end} from={from} to={to} />
      <p className="font-semibold">
        Opening {money(periodData.opening)} · Closing{" "}
        {money(periodData.closing)}
      </p>
      {!periodData.rows.length && <p>No entries in this period.</p>}
      {periodData.rows
        .slice()
        .reverse()
        .map((e) => (
          <article key={e.id} className={card}>
            <div className="flex flex-wrap gap-2 justify-between">
              <strong>{labels[e.kind] ?? e.kind}</strong>
              <strong
                className={e.delta < 0 ? "text-teal-700" : "text-slate-900"}
              >
                {money(e.delta)}
              </strong>
            </div>
            <p className="text-xs">
              {e.effective_date} {e.method?.toUpperCase()}
            </p>
            {e.number && (
              <Link className={button} to={"/sales?invoice=" + e.source_ref}>
                {e.number} →
              </Link>
            )}
            {e.upi_ref && <p>UPI reference · {e.upi_ref}</p>}
            {e.splits?.map((s, i) => (
              <p key={i} className="text-xs">
                {s.label} · {money(s.amount)}
              </p>
            ))}
            <p>Running balance · {money(e.running)}</p>
          </article>
        ))}
    </>
  );
}
