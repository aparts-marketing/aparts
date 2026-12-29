import { Dates } from "./Dates";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { getSupabaseClient } from "../supabase/client";
import { deviceId } from "../inventory/CreateCloudProduct";
import { useFinancialPrivacy } from "../home/useFinancialPrivacy";
import { money, button, card, input, primary } from "../cloud-sales/model";
import { customerPaths } from "../app/routes";
import { AccountView, ContactForm } from "./CustomerAccount";
import type { Summary, Account, Receipt, Post } from "./model";

export function CloudCustomers({
  section,
  userId,
}: {
  section: keyof typeof customerPaths;
  userId: string;
}) {
  const location = useLocation(),
    navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const account = params.get("account");
  const collections = section === "collections";
  const [hidden, hide] = useFinancialPrivacy();
  const amount = (n: number) => (hidden ? "••••" : money(n));
  const [data, setData] = useState<{
    account?: Account;
    rows: Summary[];
    receipts: Receipt[];
  }>();
  const [revision, refresh] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [term, setTerm] = useState("");
  const [archived, setArchived] = useState(false);
  const [busy, setBusy] = useState(false);
  const [start, from] = useState(""),
    [end, to] = useState("");
  const attempt = useRef({ payload: "", id: "" });
  const status = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function read() {
      const rows: Summary[] = [],
        receipts: Receipt[] = [];
      for (;;) {
        const { data, error } = await getSupabaseClient()!
          .rpc("cloud_customer_book", {
            p_account: account,
            p_collections: !account && collections,
            p_offset: rows.length + receipts.length,
          })
          .abortSignal(signal);
        if (signal.aborted) return;
        if (error || !data) throw Error();
        if (account) {
          setData({ account: data, rows, receipts });
          return;
        }
        if (!Array.isArray(data)) throw Error();
        if (collections) receipts.push(...data);
        else rows.push(...data);
        if (data.length < 100) break;
      }
      // A receipt posted during pagination can move the previous page's last row.
      setData({
        rows: [...new Map(rows.map((r) => [r.id, r])).values()],
        receipts: [...new Map(receipts.map((r) => [r.id, r])).values()],
      });
    }
    read().catch(() => {
      if (!signal.aborted)
        setError(
          "Could not load customer accounts. Check your connection and database setup.",
        );
    });
    return () => controller.abort();
  }, [account, collections, revision]);
  function reload() {
    setError("");
    setData(undefined);
    refresh((r) => r + 1);
  }
  const post: Post = async (action, values) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = { ...values, account, version: data?.account?.version };
      const key = JSON.stringify([action, payload]);
      if (attempt.current.payload !== key)
        attempt.current = { payload: key, id: crypto.randomUUID() };
      const { data: id, error } = await getSupabaseClient()!.rpc(
        "post_cloud_customer",
        {
          p_command: attempt.current.id,
          p_device: deviceId(userId),
          p_action: action,
          p_values: payload,
        },
      );
      if (error || !id) {
        setError(
          error?.code === "PT409"
            ? error.message + ". Refresh and review before saving."
            : error?.code === "23505"
              ? "Duplicate phone, opening balance, bill or UPI reference."
              : error?.code === "22023"
                ? "Check the date, amount and details."
                : error?.code === "42501"
                  ? "Owner access required."
                  : "Save not confirmed. Refresh the ledger before retrying.",
        );
        return;
      }
      if (action === "create") {
        navigate("/customers?account=" + id);
        return;
      }
      attempt.current = { payload: "", id: "" };
      setNotice(
        action === "collect"
          ? "Payment recorded · " +
              (hidden ? "••••" : money(Number(values.amount)))
          : action === "history"
            ? "Reference saved. Balance unchanged."
            : "Customer updated.",
      );
      reload();
    } catch {
      setError("Save not confirmed. Check the ledger before retrying.");
    } finally {
      setBusy(false);
      status.current?.scrollIntoView({ block: "center" });
    }
  };
  const matches = (...v: string[]) =>
    v.join(" ").toLowerCase().includes(term.trim().toLowerCase());
  const rows =
    data?.rows
      .filter(
        (r) =>
          (section === "outstanding"
            ? r.balance > 0
            : r.archived === archived) && matches(r.name, r.phone, r.location),
      )
      .sort((a, b) =>
        section === "outstanding"
          ? b.balance - a.balance
          : a.name.localeCompare(b.name),
      ) ?? [];
  const receipts =
    data?.receipts.filter(
      (r) =>
        matches(r.name, r.phone, r.method, r.upi_ref ?? "") &&
        (!start || r.effective_date >= start) &&
        (!end || r.effective_date <= end),
    ) ?? [];
  return (
    <section className="mx-auto max-w-2xl space-y-3 pb-24 text-sm text-slate-900">
      <nav className="grid grid-cols-3 gap-1">
        {(Object.keys(customerPaths) as (keyof typeof customerPaths)[]).map(
          (k) => (
            <Link
              className={(section === k ? primary : button) + " !px-1 !text-xs"}
              key={k}
              to={customerPaths[k]}
            >
              {k === "customers"
                ? "Customers"
                : k === "outstanding"
                  ? "Dues"
                  : "Collections"}
            </Link>
          ),
        )}
      </nav>
      <div className="flex items-center justify-between text-xs font-semibold text-teal-800">
        <button className="min-h-11" onClick={() => hide((v) => !v)}>
          {hidden ? "Show amounts" : "Hide amounts"}
        </button>
        <button
          disabled={busy}
          className="min-h-11"
          onClick={() => {
            setNotice("");
            reload();
          }}
        >
          Refresh
        </button>
      </div>
      <div ref={status}>
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="rounded-xl bg-teal-50 p-3 text-teal-900">
            {hidden ? "Saved" : notice}
          </p>
        )}
      </div>
      {!data ? (
        !error && <p role="status">Loading customer accounts…</p>
      ) : (
        <fieldset disabled={busy} className="grid min-w-0 gap-3">
          {data.account ? (
            <AccountView
              account={data.account}
              invoice={params.get("invoice")}
              post={post}
              money={amount}
              hidden={hidden}
            />
          ) : (
            <>
              <h1 className="text-xl font-bold">
                {collections
                  ? "Collections"
                  : section === "outstanding"
                    ? "Outstanding balances"
                    : "Customers"}
              </h1>
              {section === "customers" && (
                <>
                  <details className={card}>
                    <summary className="cursor-pointer font-bold text-teal-800 py-3">
                      + Add customer
                    </summary>
                    <ContactForm post={post} />
                  </details>
                  <label className="flex min-h-11 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={archived}
                      onChange={(e) => setArchived(e.target.checked)}
                    />
                    Archived customers
                  </label>
                </>
              )}
              <input
                type="search"
                className={input}
                aria-label="Search customers"
                placeholder={
                  collections
                    ? "Customer, phone or method"
                    : "Name, phone or location"
                }
                value={term}
                onChange={(e) => setTerm(e.target.value)}
              />
              {collections ? (
                <>
                  <p className="text-xs text-slate-600">
                    Payments against existing dues. Checkout payments are on the
                    original invoices.
                  </p>
                  <Dates start={start} end={end} from={from} to={to} />
                  <div className="rounded-xl bg-teal-800 text-white p-4">
                    <p>
                      {receipts.length}{" "}
                      {receipts.length === 1 ? "receipt" : "receipts"}
                    </p>
                    <strong className="text-xl">
                      {amount(receipts.reduce((n, r) => n + r.amount, 0))}
                    </strong>
                  </div>
                  <Link className={button} to="/customers/outstanding">
                    Collect a payment →
                  </Link>
                  {receipts.map((r) => (
                    <article className={card} key={r.id}>
                      <Link
                        className="font-bold text-teal-800"
                        to={"/customers?account=" + r.account_id}
                      >
                        {r.name} →
                      </Link>
                      <p>
                        {r.effective_date} · {r.method.toUpperCase()} ·{" "}
                        {amount(r.amount)}
                      </p>
                      {r.upi_ref && <p>UPI reference · {r.upi_ref}</p>}
                      {r.splits.map((s, i) => (
                        <p className="text-xs" key={i}>
                          {s.label} · {amount(s.amount)}
                        </p>
                      ))}
                    </article>
                  ))}
                </>
              ) : (
                <>
                  <div className="rounded-xl bg-teal-800 text-white p-4">
                    <p>
                      {rows.length}{" "}
                      {rows.length === 1 ? "customer" : "customers"} ·
                      Outstanding
                    </p>
                    <strong className="text-xl">
                      {amount(rows.reduce((n, r) => n + r.balance, 0))}
                    </strong>
                  </div>
                  {rows.map((r) => (
                    <Link
                      key={r.id}
                      className={card}
                      to={"/customers?account=" + r.id}
                    >
                      <div>
                        <h2 className="text-base font-bold">{r.name}</h2>
                        <p>
                          {r.phone} · {r.location}
                        </p>
                      </div>
                      <p className="font-semibold text-teal-800">
                        {r.balance
                          ? "Due " + amount(r.balance)
                          : "View account"}{" "}
                        →
                      </p>
                    </Link>
                  ))}
                </>
              )}
              {!(collections ? receipts : rows).length && (
                <p className={card}>No matching records.</p>
              )}
            </>
          )}
        </fieldset>
      )}
    </section>
  );
}
