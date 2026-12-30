import { shop } from "../app/shop";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  card,
  input,
  button,
  primary,
  money,
  due,
  type Data,
  type Post,
  type Invoice,
} from "./model";
import { ReturnForm } from "./ReturnForm";

export function History({
  data,
  params,
  returns,
  post,
}: {
  data: Data;
  params: URLSearchParams;
  returns: boolean;
  post: Post;
}) {
  const [search, set] = useState("");
  const [cancel, show] = useState(false);
  const selected = params.get("invoice");
  const bill = data.invoices.find((i) => i.id === selected);
  const list = data.invoices.filter(
    (i) =>
      (!returns || i.status === "posted") &&
      [
        i.number,
        i.snapshot.name,
        i.snapshot.phone,
        ...i.sale_lines.map((l) => l.item_name),
      ]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  if (returns && params.has("manual"))
    return <ReturnForm data={data} post={post} />;
  if (bill) {
    if (returns)
      return bill.status === "posted" ? (
        <ReturnForm data={data} bill={bill} post={post} />
      ) : (
        <p>Invoice unavailable.</p>
      );
    const related = data.returns.filter((r) => r.sale_id === bill.id);
    const posted = bill.status === "posted";
    return (
      <>
        <InvoiceView data={data} bill={bill} />
        <div className="grid gap-2 print:hidden">
          <button className={primary} onClick={() => window.print()}>
            Print / Save PDF
          </button>
          {bill.customer_id && (
            <Link
              className={button}
              to={
                "/customers?account=" +
                bill.customer_id +
                (posted && due(data, bill.id) > 0 ? "&invoice=" + bill.id : "")
              }
            >
              {posted && due(data, bill.id) > 0
                ? "Collect payment"
                : "Customer ledger"}
            </Link>
          )}
          {posted && (
            <Link className={button} to={"/sales-returns?invoice=" + bill.id}>
              Return or exchange
            </Link>
          )}
          {posted &&
            due(data, bill.id) === bill.net - bill.snapshot.paid &&
            !related.length &&
            !bill.snapshot.original && (
              <>
                <Link className={button} to={"/billing?revise=" + bill.id}>
                  Correct invoice
                </Link>
                <button
                  className="text-red-700 min-h-11"
                  onClick={() => show(!cancel)}
                >
                  {cancel ? "Keep invoice" : "Cancel invoice"}
                </button>
                {cancel && (
                  <form
                    className={card}
                    onSubmit={(e) => {
                      e.preventDefault();
                      post("cancel", {
                        sale: bill.id,
                        reason: new FormData(e.currentTarget).get("reason"),
                      });
                    }}
                  >
                    <label>
                      Cancellation reason
                      <input
                        required
                        name="reason"
                        className={input}
                        maxLength={240}
                      />
                    </label>
                    <p>
                      Reverse the sale, payment and stock. Handle any actual
                      refund separately.
                    </p>
                    <button className={primary}>Confirm cancellation</button>
                  </form>
                )}
              </>
            )}
          {bill.revises_id && (
            <Link className={button} to={"/sales?invoice=" + bill.revises_id}>
              View original
            </Link>
          )}
          {related.map((r) => (
            <p key={r.id} className={card}>
              Returned {money(r.amount)} · {r.reason}
              {r.replacement_id && (
                <Link
                  className={button}
                  to={"/sales?invoice=" + r.replacement_id}
                >
                  Replacement invoice
                </Link>
              )}
            </p>
          ))}
        </div>
      </>
    );
  }
  return (
    <>
      <h1 className="text-xl font-bold">
        {returns ? "Sales returns" : "Sales history"}
      </h1>
      {returns && (
        <>
          {params.has("saved") && (
            <p role="status" className="text-teal-800">
              Return recorded. Handle any payment separately.
            </p>
          )}
          <Link className={button} to="/sales-returns?manual=1">
            Return without invoice
          </Link>
          <details open={params.has("saved")} className={card}>
            <summary className="font-semibold cursor-pointer">
              Return history · {data.returns.length}
            </summary>
            {data.returns.map((r) => (
              <article
                key={r.id}
                className="mt-3 border-t border-slate-200 py-3"
              >
                <strong>
                  {data.invoices.find((i) => i.id === r.sale_id)?.number ??
                    "Manual review"}{" "}
                  · {money(r.amount)}
                </strong>
                <p>
                  {new Date(r.created_at).toLocaleDateString("en-IN")} ·{" "}
                  {r.reason}
                </p>
                {r.return_lines.map((l) => (
                  <p key={l.product_id}>
                    {data.products.find((p) => p.id === l.product_id)?.name} ×{" "}
                    {l.qty} · {l.condition}
                  </p>
                ))}
                <p>
                  Credit reduced {money(r.credit_applied)} · Refund{" "}
                  {money(r.payments.reduce((n, p) => n + p.amount, 0))}
                </p>
                {r.replacement_id && (
                  <Link
                    className={button}
                    to={"/sales?invoice=" + r.replacement_id}
                  >
                    Replacement invoice
                  </Link>
                )}
              </article>
            ))}
          </details>
          <h2 className="font-bold">Choose original invoice</h2>
        </>
      )}
      <input
        className={input}
        type="search"
        placeholder="Invoice, customer or product"
        aria-label="Search invoices"
        value={search}
        onChange={(e) => set(e.target.value)}
      />
      {!list.length && <p className={card}>No invoices found.</p>}
      {list.map((i) => (
        <Link className={card} key={i.id} to={"?invoice=" + i.id}>
          <div className="flex flex-wrap justify-between gap-2">
            <strong>{i.number}</strong>
            <strong className="text-teal-800">{money(i.net)}</strong>
          </div>
          <p>
            {i.snapshot.name ?? "Walk-in"} ·{" "}
            {new Date(i.sold_at).toLocaleDateString("en-IN")}
          </p>
          <span>
            {i.status !== "posted"
              ? i.status.toUpperCase()
              : due(data, i.id)
                ? "Due " + money(due(data, i.id))
                : "Settled"}{" "}
            · {i.channel}
          </span>
        </Link>
      ))}
    </>
  );
}
function InvoiceView({ data, bill: b }: { data: Data; bill: Invoice }) {
  const s = b.snapshot;
  return (
    <article className={"invoice-print-shell invoice-sheet " + card}>
      <h1 className="font-bold tracking-wide text-xl">
        {shop.name.toUpperCase()}
      </h1>
      {shop.address && <p>{shop.address}</p>}
      {shop.phone && <p>{shop.phone}</p>}
      <strong>
        Invoice {b.number} · {b.status.toUpperCase()}
      </strong>
      <p>
        {new Date(b.sold_at).toLocaleString("en-IN")} · {b.channel}
      </p>
      <p>
        {[s.name ?? "Walk-in", s.phone, s.location].filter(Boolean).join(" · ")}
      </p>
      {b.sale_lines.map((l) => (
        <div className="border-t pt-2 border-slate-200" key={l.id}>
          <strong>{l.item_name}</strong>
          <div className="flex justify-between flex-wrap">
            <span>
              {l.qty} × {money(l.rate)}
            </span>
            <strong>{money(l.net + l.bill_share)}</strong>
          </div>
          {!!l.item_discount && <p>Item discount −{money(l.item_discount)}</p>}
        </div>
      ))}
      <div className="border-t border-slate-200 pt-2 space-y-1">
        <p>Bill discount −{money(b.discount)}</p>
        <p>Round-off {money(b.rounding)}</p>
        <strong className="text-lg">Total {money(b.net)}</strong>
        {s.original && (
          <p>
            Exchange from {s.original} · {money(s.exchange ?? 0)}
          </p>
        )}
        <p>
          Received ({s.method.toUpperCase()}){" "}
          {money(s.paid - (s.exchange ?? 0))}
        </p>
        <p>Original credit {money(b.net - s.paid)}</p>
        <p className="font-bold">Current due {money(due(data, b.id))}</p>
      </div>
    </article>
  );
}
