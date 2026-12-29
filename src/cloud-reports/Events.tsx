import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { button, card, input } from "../cloud-sales/model";
import { getSupabaseClient } from "../supabase/client";

type EventRow = {
  id: string;
  at: string;
  actor: string;
  operation: string;
  ref: string;
  invoice: string | null;
  sale_id: string | null;
  bill: string | null;
  purchase_id: string | null;
  sku: string | null;
  party: string | null;
  value: number | null;
  exchange: boolean;
  payments: { method: string; amount: number; direction: string }[] | null;
};
const labels: Record<string, string> = {
  "sale.sale": "Invoice posted",
  "sale.revise": "Invoice corrected",
  "sale.cancel": "Invoice cancelled",
  "sale.return": "Sales return",
  "sale.manual": "Manual return",
  "customer.collect": "Customer payment",
  "customer.create": "Customer created",
  "customer.edit": "Customer edited",
  "customer.archive": "Customer archived",
  "customer.restore": "Customer restored",
  "customer.opening": "Opening balance recorded",
  "customer.history": "Historical bill added",
  "purchase.bill": "Purchase bill",
  "purchase.receive": "Goods received",
  "purchase.supplier": "Supplier added",
  "purchase.carrier": "Carrier added",
  "purchase.pay": "Purchase payment",
  "catalog.save": "Product saved",
  "product.create": "Product created",
  "product.edit": "Product edited",
  "product.archive": "Product archived",
  "product.restore": "Product restored",
  "product.stock": "Product stock updated",
  "stock.add": "Stock added",
  "stock.remove": "Stock removed",
  "stock.status": "Stock status changed",
  "stock.count": "Stock counted",
  "stock.reconcile": "Stock reconciled",
  "stock.damage": "Damage recorded",
  "stock.repair": "Repair completed",
  "stock.scrap": "Stock scrapped",
  "stock.send_back": "Sent to supplier",
};
function destination(row: EventRow) {
  if (row.sale_id) return "/sales?invoice=" + row.sale_id;
  if (row.purchase_id) return "/purchases?bill=" + row.purchase_id;
  if (row.operation.startsWith("customer."))
    return "/customers?account=" + row.ref;
  if (row.operation === "purchase.pay") return "/purchases";
  if (row.operation.startsWith("purchase.")) return "/suppliers";
  if (row.operation.startsWith("sale.")) return "/sales-returns";
  if (row.operation.startsWith("stock.")) return "/stock-movements";
  return "/inventory";
}
export function Events({
  start,
  end,
  home,
  activity,
  amount,
}: {
  start: string;
  end: string;
  home: boolean;
  activity: boolean;
  amount: (n: number) => string;
}) {
  const [group, setGroup] = useState("");
  const [search, find] = useState("");
  const [rows, setRows] = useState<EventRow[]>([]);
  const [cursor, next] = useState<EventRow>();
  const [state, status] = useState("loading");
  const [more, setMore] = useState(false);
  const [retry, reload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    status("loading");
    async function load() {
      const { data, error } = await getSupabaseClient()!
        .rpc("cloud_events", {
          p_start: start,
          p_end: end,
          p_activity: activity,
          p_group: group,
          p_before: cursor?.at ?? null,
          p_id: cursor?.id ?? null,
        })
        .abortSignal(controller.signal);
      if (controller.signal.aborted) return;
      if (error || !Array.isArray(data)) throw Error();
      const page = data.slice(0, home ? 5 : 30);
      setRows((old) => (cursor ? [...old, ...page] : page));
      setMore(data.length > 30);
      status("ready");
    }
    load().catch(() => {
      if (!controller.signal.aborted) status("failed");
    });
    return () => controller.abort();
  }, [group, cursor, activity, start, end, home, retry]);
  const visible = rows.filter((r) =>
    [
      r.actor,
      r.invoice,
      r.bill,
      r.sku,
      labels[r.operation],
      r.operation,
      r.payments?.map((p) => p.method).join(" "),
      r.id,
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  return (
    <section className="grid min-w-0 gap-3">
      {home ? (
        <div className="flex items-center justify-between">
          <h3 className="font-bold">Today’s transactions</h3>
          <Link className="py-3 text-teal-800 font-semibold" to="/transactions">
            View all →
          </Link>
        </div>
      ) : (
        <>
          <select
            aria-label="Category"
            className={input}
            value={group}
            onChange={(e) => {
              setRows([]);
              next(undefined);
              setGroup(e.target.value);
              find("");
            }}
          >
            <option value="">All categories</option>
            <option value="sale">Sales & returns</option>
            <option value="purchase">Purchases</option>
            <option value="customer">Customers</option>
            {activity && (
              <>
                <option value="stock">Stock</option>
                <option value="catalog">Catalog</option>
                <option value="product">Products</option>
              </>
            )}
          </select>
          <input
            type="search"
            aria-label="Search loaded records"
            placeholder="Search loaded records"
            className={input}
            value={search}
            onChange={(e) => find(e.target.value)}
          />
          <p className="text-xs text-slate-600">
            {activity
              ? "Saved cloud actions, one per command."
              : "Document values are shown separately from actual payments."}
          </p>
        </>
      )}
      {visible.map((row) => (
        <Link key={row.id} className={card} to={destination(row)}>
          <div className="flex flex-wrap justify-between gap-2">
            <strong>
              {row.exchange
                ? "Exchange · return value"
                : row.party === "carrier" && row.operation === "purchase.pay"
                  ? "Carrier payment"
                  : (labels[row.operation] ?? row.operation)}
            </strong>
            {!activity && row.value != null && (
              <strong className="text-teal-800">{amount(row.value)}</strong>
            )}
          </div>
          <p className="text-xs text-slate-600">
            {[
              row.invoice,
              row.bill,
              row.sku,
              row.actor,
              new Date(row.at).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
                dateStyle: "medium",
                timeStyle: "short",
              }),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {activity ? (
            <p className="font-mono text-xs text-slate-500">
              Ref {row.id.slice(0, 8)}
            </p>
          ) : (
            row.payments?.map((payment, index) => (
              <p key={index} className="text-xs">
                {payment.direction === "in" ? "Received" : "Paid out"} ·{" "}
                {payment.method.toUpperCase()} · {amount(payment.amount)}
              </p>
            ))
          )}
        </Link>
      ))}
      {state === "loading" ? (
        <p role="status">Loading records…</p>
      ) : state === "failed" ? (
        <div role="alert">
          Cloud records unavailable.{" "}
          <button className={button} onClick={() => reload((v) => v + 1)}>
            Retry
          </button>
        </div>
      ) : (
        <>
          {!visible.length && <p className={card}>No matching records.</p>}
          {!home && more && (
            <button className={button} onClick={() => next(rows.at(-1))}>
              Load older records
            </button>
          )}
        </>
      )}
    </section>
  );
}
