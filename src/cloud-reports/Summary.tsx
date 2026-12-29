import { Link } from "react-router-dom";
import { button, card } from "../cloud-sales/model";

export type Report = {
  stock: {
    products: number;
    low: number;
    negative: number;
    unknown: number;
    damaged: number;
  };
  sales: {
    bills: number;
    gross: number;
    reversals: number;
    returns: number;
    net: number;
    profit: number | null;
    estimated: boolean;
    daily: { day: string; net: number }[];
  };
  payments: {
    checkout: number;
    collections: number;
    refunds: number;
    reversed: number;
    supplier: number;
    carrier: number;
    cash: number;
    upi: number;
  };
  purchases: {
    bills: number;
    goods: number;
    freight: number;
    received: number;
  };
  balances: { customer: number; supplier: number; carrier: number };
};
function Rows({
  title,
  rows,
  note,
}: {
  title: string;
  rows: [string, string | number][];
  note?: string;
}) {
  return (
    <section className={card}>
      <h3 className="font-bold text-base">{title}</h3>
      <dl className="divide-y divide-slate-100">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex flex-wrap justify-between gap-2 py-2"
          >
            <dt>{label}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {note && <p className="text-xs leading-5 text-slate-600">{note}</p>}
    </section>
  );
}
export function Summary({
  report,
  home,
  owner,
  amount,
  hidden,
}: {
  report: Report;
  home: boolean;
  owner: boolean;
  amount: (n: number) => string;
  hidden: boolean;
}) {
  const { sales: s, payments: p, purchases: b, balances: d, stock: i } = report;
  const stock = (
    <section className={card}>
      <h3 className="font-bold">Current stock · {i.products} products</h3>
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ["Low or empty", i.low, "/stock-adjustments?filter=Low"],
            ["Negative", i.negative, "/stock-reconciliation?filter=Negative"],
            ["Unknown", i.unknown, "/inventory?filter=unknown"],
            ["Damaged pieces", i.damaged, "/damaged-stock"],
          ] as const
        ).map(([label, n, path]) => (
          <Link
            key={label}
            to={path}
            className={
              "rounded-xl p-3 text-xs " +
              (n && label === "Negative"
                ? "bg-red-50 text-red-800"
                : "bg-slate-50 text-slate-700")
            }
          >
            {label}
            <strong className="block text-lg">{n}</strong>
          </Link>
        ))}
      </div>
    </section>
  );
  if (!owner) return stock;
  const max = Math.max(1, ...s.daily.map((day) => Math.abs(day.net)));
  return (
    <>
      <section className="rounded-2xl bg-teal-800 p-4 text-white shadow-sm [overflow-wrap:anywhere]">
        <div className="flex justify-between gap-2">
          <span>Net sales</span>
          <span>
            {s.bills} {s.bills === 1 ? "invoice" : "invoices"}
          </span>
        </div>
        <strong className="block mt-1 text-2xl tabular-nums">
          {amount(s.net)}
        </strong>
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-teal-600 pt-3 text-xs">
          {(
            [
              ["At checkout", p.checkout],
              ["Debt collected", p.collections],
              ["Refunds", p.refunds],
              ["Net cash + UPI", p.cash + p.upi],
            ] as const
          ).map(([label, value]) => (
            <div key={label}>
              {label}
              <strong className="block mt-1 text-base tabular-nums">
                {amount(value)}
              </strong>
            </div>
          ))}
        </div>
      </section>
      {home ? (
        <div className="grid grid-cols-2 gap-2">
          <Link className={button} to="/reports">
            Reports →
          </Link>
          <Link to="/activity-history" className={button}>
            Activity →
          </Link>
        </div>
      ) : (
        <>
          <Rows
            title="Sales"
            rows={[
              ["Invoiced", amount(s.gross)],
              ["Reversed invoices", amount(s.reversals)],
              ["Return value", amount(s.returns)],
              ["Net sales", amount(s.net)],
              [
                s.estimated ? "Estimated gross profit" : "Gross profit",
                s.profit === null ? "Unavailable" : amount(s.profit),
              ],
            ]}
            note={
              (s.profit === null ? "Missing cost history. " : "") +
              "Sales, reversals and returns use their posting dates. Gross profit excludes damage losses and operating expenses."
            }
          />
          {s.daily.length > 1 && !hidden && (
            <details className={card}>
              <summary className="cursor-pointer py-2 font-bold">
                Net sales by day
              </summary>
              {s.daily.map((row) => (
                <div className="mt-3" key={row.day}>
                  <div className="flex flex-wrap justify-between text-xs">
                    <span>{row.day}</span>
                    <strong>{amount(row.net)}</strong>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      style={{ width: (Math.abs(row.net) / max) * 100 + "%" }}
                      className={
                        "h-full rounded-full " +
                        (row.net < 0 ? "bg-red-600" : "bg-teal-600")
                      }
                    />
                  </div>
                </div>
              ))}
            </details>
          )}
          <Rows
            title="Money in and out"
            rows={[
              ["Checkout receipts", amount(p.checkout)],
              ["Debt collections", amount(p.collections)],
              ["Return refunds", amount(p.refunds)],
              ["Payments reversed", amount(p.reversed)],
              ["Paid to suppliers", amount(p.supplier)],
              ["Paid to carriers", amount(p.carrier)],
              ["Net cash", amount(p.cash)],
              ["Net UPI", amount(p.upi)],
            ]}
            note="Net amounts include money received less payouts. Credits and unpaid bills are excluded."
          />
          <Rows
            title="Purchases"
            rows={[
              ["Bills", b.bills],
              ["Goods", amount(b.goods)],
              ["Freight", amount(b.freight)],
              ["Total billed", amount(b.goods + b.freight)],
              ["Pieces received", b.received],
            ]}
            note="Bills use the supplier’s bill date. Stock uses the receipt date."
          />
          <p className="font-semibold">Current balances and stock</p>
          <p className="text-xs text-slate-600">
            These figures always show the latest position, regardless of period.
          </p>
        </>
      )}
      <Rows
        title="Outstanding now"
        rows={[
          ["Customers owe", amount(d.customer)],
          ["Due to suppliers", amount(d.supplier)],
          ["Due to carriers", amount(d.carrier)],
        ]}
      />
      <div className="grid grid-cols-2 gap-2">
        <Link className={button} to="/customers/outstanding">
          Customer dues
        </Link>
        <Link className={button} to="/suppliers">
          Suppliers
        </Link>
      </div>
      {stock}
    </>
  );
}
