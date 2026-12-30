import {
  DirectoryHeader,
  DirectorySearch,
  DirectoryTotal,
  ContactInfo,
  addPanel,
  addSummary,
  matchesContact,
} from "../accounts/Directory";
import { useMemo, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useFinancialPrivacy } from "../home/useFinancialPrivacy";
import { MANUAL_STOCK_LEVELS } from "../home/stockAlerts";
import { deviceId } from "../inventory/CreateCloudProduct";
import { getSupabaseClient } from "../supabase/client";
import { CloudBill } from "./CloudBill";
import {
  button,
  card,
  input,
  paise,
  primary,
  readPurchasing,
  due,
  type Data,
  type Bill,
  type Post,
} from "./cloudPurchasing";

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});
export function CloudPurchasing({ userId }: { userId: string }) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const query = new URLSearchParams(search);
  const supplier = query.get("supplier") ?? "";
  const adding = pathname === "/purchases/new";
  const directory = pathname === "/suppliers";
  const [hidden, hide] = useFinancialPrivacy();
  const [data, setData] = useState<Data>();
  const [revision, refresh] = useState(0);
  const [failed, fail] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [term, setTerm] = useState("");
  const [kind, setKind] = useState("all");
  const [lastBill, setLastBill] = useState("");
  const [busy, setBusy] = useState(false);
  const attempt = useRef({ payload: "", id: "" });
  const notice = useRef<HTMLDivElement>(null);
  function money(n: number) {
    return hidden ? "••••" : rupees.format(n / 100);
  }
  useEffect(() => {
    const c = new AbortController();
    readPurchasing(c.signal)
      .then((result) => {
        if (!c.signal.aborted) setData(result);
      })
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => c.abort();
  }, [revision]);
  function reload() {
    fail(false);
    setData(undefined);
    setError("");
    refresh((n) => n + 1);
  }
  const post: Post = async (action, values) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const payload = JSON.stringify([action, values]);
      if (attempt.current.payload !== payload)
        attempt.current = { payload, id: crypto.randomUUID() };
      const { data: id, error } = await getSupabaseClient()!.rpc(
        "post_cloud_purchase",
        {
          p_command: attempt.current.id,
          p_device: deviceId(userId),
          p_action: action,
          p_values: values,
        },
      );
      if (error || !id) {
        setError(
          error?.code === "23505"
            ? "This bill or contact already exists."
            : error?.code === "PT409"
              ? "Records changed. Refresh before trying again."
              : error?.code === "42501"
                ? "Owner access required."
                : error?.code === "22023" || error?.code === "23514"
                  ? "Check the details, quantity and balance."
                  : "Save not confirmed. Refresh and check before retrying.",
        );
        return;
      }
      attempt.current = { payload: "", id: "" };
      if (action === "bill") {
        navigate("/purchases?bill=" + id, { replace: true });
        return;
      }
      setMessage(
        action === "receive"
          ? "Receipt saved. Stock updated."
          : action === "pay"
            ? "Payment recorded."
            : "Contact saved.",
      );
      if (action === "receive")
        setLastBill(
          data?.bills.find((b) =>
            b.purchase_lines.some((l) => l.id === values.line),
          )?.id ?? "",
        );
      if (action === "pay")
        setLastBill(
          data?.debts.find((d) => d.id === values.debt)?.source_ref ?? "",
        );
      setKind("all");
      setTerm("");
      reload();
    } catch {
      setError("Save not confirmed. Refresh and check before retrying.");
    } finally {
      setBusy(false);
      notice.current?.scrollIntoView({ block: "center" });
    }
  };
  const matches = (...v: string[]) =>
    v.join(" ").toLowerCase().includes(term.trim().toLowerCase());
  const name = (id: string) =>
    data?.accounts.find((a) => a.id === id)?.parties.name ?? "Unknown";
  const balances = useMemo(() => {
    const result = new Map<string, number>();
    for (const d of data?.debts ?? [])
      result.set(d.account_id, (result.get(d.account_id) ?? 0) + due(d));
    return result;
  }, [data]);
  const accounts =
    data?.accounts.filter(
      (a) =>
        (kind === "all" || kind === a.kind) &&
        matchesContact(
          term,
          a.parties.phone,
          a.parties.name,
          a.parties.location,
          a.kind,
        ),
    ) ?? [];
  const bills = data?.bills.filter(
    (b) =>
      (!supplier ||
        b.supplier_id === supplier ||
        b.freight.some((f) => f.payee_id === supplier)) &&
      (!query.get("bill") || b.id === query.get("bill")) &&
      matches(b.bill_ref, name(b.supplier_id), b.status),
  );
  return (
    <section className="mx-auto max-w-2xl space-y-3 pb-6 text-sm text-slate-900">
      <nav className="grid grid-cols-2 gap-2">
        <Link to="/suppliers" className={directory ? primary : button}>
          Suppliers
        </Link>
        <Link to="/purchases" className={!directory ? primary : button}>
          Purchases
        </Link>
      </nav>
      <div className="empty:hidden" ref={notice}>
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="rounded-xl bg-teal-50 p-3 text-teal-800">
            {message}
          </p>
        )}
      </div>
      <DirectoryHeader
        title={
          adding
            ? "New purchase"
            : directory
              ? "Suppliers"
              : supplier
                ? name(supplier)
                : "Purchase bills"
        }
        hidden={hidden}
        toggle={() => hide((v) => !v)}
        busy={busy}
        refresh={
          adding
            ? undefined
            : () => {
                setMessage("");
                reload();
              }
        }
      />
      {failed ? (
        <p role="alert">
          Could not load purchases. Check the connection and database setup.
        </p>
      ) : !data ? (
        <p role="status">Loading purchases…</p>
      ) : (
        <fieldset disabled={busy} className="grid min-w-0 gap-3">
          {adding ? (
            <CloudBill
              data={data}
              post={post}
              money={money}
              supplier={supplier}
            />
          ) : (
            <>
              {directory ? (
                <details className={addPanel}>
                  <summary className={addSummary}>
                    + Add supplier or carrier
                  </summary>
                  <form
                    className="mt-3 grid gap-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const { kind, ...values } = Object.fromEntries(
                        new FormData(e.currentTarget),
                      );
                      post(String(kind), values);
                    }}
                  >
                    <label>
                      Account type
                      <select name="kind" className={input}>
                        <option value="supplier">Supplier</option>
                        <option value="carrier">Carrier</option>
                      </select>
                    </label>
                    <label>
                      Name
                      <input
                        required
                        name="name"
                        maxLength={120}
                        className={input}
                      />
                    </label>
                    <label>
                      Phone
                      <input
                        required
                        type="tel"
                        name="phone"
                        placeholder="7–15 digits"
                        className={input}
                      />
                    </label>
                    <label>
                      Location
                      <input
                        required
                        name="location"
                        maxLength={160}
                        className={input}
                      />
                    </label>
                    <label>
                      Notes (optional)
                      <input name="notes" maxLength={500} className={input} />
                    </label>
                    <button className={primary}>Save contact</button>
                  </form>
                </details>
              ) : (
                <Link
                  className={primary}
                  to={"/purchases/new?supplier=" + supplier}
                >
                  + New purchase
                </Link>
              )}
              <DirectorySearch
                term={term}
                setTerm={setTerm}
                label={directory ? "Search suppliers" : "Search purchases"}
                placeholder={
                  directory ? undefined : "Bill number, supplier or status"
                }
              />
              {directory && (
                <>
                  <div
                    className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-white p-0.5"
                    role="group"
                    aria-label="Account type"
                  >
                    {["all", "supplier", "carrier"].map((k) => (
                      <button
                        type="button"
                        key={k}
                        aria-pressed={k === kind}
                        className="min-h-11 rounded-lg text-[13px] font-semibold text-slate-600 aria-pressed:text-teal-800 aria-pressed:bg-teal-50"
                        onClick={() => setKind(k)}
                      >
                        {k === "all"
                          ? "All"
                          : k === "supplier"
                            ? "Suppliers"
                            : "Carriers"}
                      </button>
                    ))}
                  </div>
                  <DirectoryTotal
                    label="To pay"
                    count={
                      accounts.length +
                      (accounts.length === 1 ? " contact" : " contacts")
                    }
                    value={money(
                      accounts.reduce(
                        (sum, a) => sum + (balances.get(a.id) ?? 0),
                        0,
                      ),
                    )}
                  />
                </>
              )}
              {directory
                ? accounts?.map((a) => (
                    <article key={a.id} className={card + " !p-3 !gap-2"}>
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="rounded-md bg-teal-50 text-teal-800 text-xs font-semibold capitalize px-2 py-1">
                          {a.kind}
                          {a.parties.archived ? " · Archived" : ""}
                        </span>
                        <strong className="tabular-nums">
                          Due · {money(balances.get(a.id) ?? 0)}
                        </strong>
                      </div>
                      <ContactInfo contact={a.parties} />
                      {a.parties.notes && (
                        <p className="text-xs text-slate-600">
                          {a.parties.notes}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-2 [&_a]:flex-auto [&_a]:text-[13px]">
                        <Link
                          className={button}
                          to={"/purchases?supplier=" + a.id}
                        >
                          View bills
                        </Link>
                        {a.kind === "supplier" && !a.parties.archived && (
                          <Link
                            className={primary}
                            to={"/purchases/new?supplier=" + a.id}
                          >
                            New purchase
                          </Link>
                        )}
                      </div>
                    </article>
                  ))
                : bills?.map((b) => (
                    <BillDetails
                      key={b.id}
                      bill={b}
                      data={data}
                      post={post}
                      name={name}
                      money={money}
                      expanded={!!query.get("bill") || lastBill === b.id}
                    />
                  ))}
              {!(directory ? accounts : bills)?.length && (
                <p className={card}>
                  {directory ? "No contacts found." : "No bills found."}
                </p>
              )}
            </>
          )}
        </fieldset>
      )}
    </section>
  );
}

function BillDetails({
  bill: b,
  data,
  post,
  money,
  name,
  expanded,
}: {
  bill: Bill;
  data: Data;
  post: Post;
  money: (n: number) => string;
  name: (id: string) => string;
  expanded: boolean;
}) {
  const freight = b.freight[0];
  return (
    <details className={card} open={expanded}>
      <summary className="cursor-pointer">
        <strong>
          {b.bill_ref} · {name(b.supplier_id)}
        </strong>
        <p className="mt-1 text-xs text-slate-600">
          {b.bill_date} ·{" "}
          <span className="font-semibold uppercase text-teal-700">
            {b.status}
          </span>
        </p>
        <p className="mt-2 font-bold">
          {money(b.items_total + (freight?.amount ?? 0))}
        </p>
      </summary>
      {freight && (
        <p className="mt-3">
          Freight · {name(freight.payee_id)} · {money(freight.amount)}
        </p>
      )}
      {b.purchase_lines.map((l) => {
        const p = data.products.find((p) => p.id === l.product_id);
        const s = p?.inventory;
        const received = l.receipts.reduce((n, r) => n + r.qty, 0);
        const left = l.billed_qty - received;
        return (
          <div
            key={l.id}
            className="mt-4 grid gap-2 border-t border-slate-200 pt-3"
          >
            <strong>
              {p?.name} · {p?.sku}
            </strong>
            <p>
              {l.billed_qty} × {money(l.unit_cost)} · Freight{" "}
              {money(l.freight_share)}
            </p>
            <p className="font-semibold text-teal-800">
              {received} received · {left} pending
            </p>
            {l.receipts.map((r) => (
              <p key={r.received_at} className="text-xs">
                +{r.qty} · {new Date(r.received_at).toLocaleString("en-IN")}
              </p>
            ))}
            {left > 0 &&
              (!s || p?.archived ? (
                <p>Restore the product to receive goods.</p>
              ) : s.mode === "counted" && s.qty === null ? (
                <Link className={button} to="/stock-adjustments">
                  Set current stock before receiving →
                </Link>
              ) : (
                <form
                  className="grid gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    post("receive", {
                      line: l.id,
                      received,
                      qty: Number(f.get("qty")),
                      version: s.version,
                      level: f.get("level"),
                    });
                  }}
                >
                  <label>
                    Pieces received now
                    <input
                      type="number"
                      inputMode="numeric"
                      required
                      min="1"
                      max={left}
                      name="qty"
                      className={input}
                    />
                  </label>
                  {s.mode === "manual" && (
                    <label>
                      Observed status
                      <select name="level" required className={input}>
                        <option value="">Select status</option>
                        {MANUAL_STOCK_LEVELS.map((l) => (
                          <option key={l}>{l}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  <button className={button}>Receive goods</button>
                </form>
              ))}
          </div>
        );
      })}
      {data.debts
        .filter((d) => d.source_ref === b.id)
        .map((d) => (
          <div
            className="mt-4 grid gap-2 rounded-xl bg-slate-50 p-3"
            key={d.id}
          >
            <strong>
              {name(d.account_id)} ·{" "}
              {due(d) === 0
                ? "Paid"
                : due(d) < d.delta
                  ? "Partly paid"
                  : "Unpaid"}
            </strong>
            {d.allocations.map((a) => (
              <p className="text-xs" key={a.created_at}>
                Paid {money(a.amount)} ·{" "}
                {new Date(a.created_at).toLocaleDateString("en-IN")}
              </p>
            ))}
            <p>Balance · {money(due(d))}</p>
            {due(d) > 0 && (
              <form
                className="grid gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  post("pay", {
                    debt: d.id,
                    balance: due(d),
                    amount: paise(String(f.get("amount"))),
                    method: f.get("method"),
                  });
                }}
              >
                <label>
                  Pay now (₹)
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    max={due(d) / 100}
                    required
                    inputMode="decimal"
                    name="amount"
                    className={input}
                  />
                </label>
                <label>
                  Method
                  <select className={input} name="method">
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                  </select>
                </label>
                <button className={primary}>Record payment</button>
              </form>
            )}
          </div>
        ))}
    </details>
  );
}
