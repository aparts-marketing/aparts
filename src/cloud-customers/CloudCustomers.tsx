import {
  DirectoryHeader,
  DirectorySearch,
  DirectoryTotal,
  ContactInfo,
  addPanel,
  addSummary,
  matchesContact,
} from "../accounts/Directory";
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
  const rows =
    data?.rows
      .filter(
        (r) =>
          (section === "outstanding"
            ? r.balance > 0
            : r.archived === archived) &&
          matchesContact(term, r.phone, r.name, r.location),
      )
      .sort((a, b) =>
        section === "outstanding"
          ? b.balance - a.balance
          : a.name.localeCompare(b.name),
      ) ?? [];
  const receipts =
    data?.receipts.filter(
      (r) =>
        matchesContact(term, r.phone, r.name, r.method, r.upi_ref ?? "") &&
        (!start || r.effective_date >= start) &&
        (!end || r.effective_date <= end),
    ) ?? [];
  return (
    <section className="mx-auto max-w-2xl space-y-3 pb-6 text-sm text-slate-900">
      <nav className="grid grid-cols-3 gap-1">
        {(Object.keys(customerPaths) as (keyof typeof customerPaths)[]).map(
          (k) => (
            <Link
              className={(section === k ? primary : button) + " !px-1 !text-xs"}
              key={k}
              aria-current={section === k ? "page" : undefined}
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
      <DirectoryHeader
        title={
          account
            ? "Customer account"
            : collections
              ? "Collections"
              : section === "outstanding"
                ? "Outstanding"
                : "Customers"
        }
        hidden={hidden}
        toggle={() => hide((v) => !v)}
        busy={busy}
        refresh={() => {
          setNotice("");
          reload();
        }}
      />
      <div className="empty:hidden" ref={status}>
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
              {section === "customers" && (
                <details className={addPanel}>
                  <summary className={addSummary}>+ Add customer</summary>
                  <ContactForm post={post} />
                </details>
              )}
              <DirectorySearch
                term={term}
                setTerm={setTerm}
                label="Search customers"
                placeholder={
                  collections ? "Customer, phone or method" : undefined
                }
              />
              {collections ? (
                <>
                  <p className="text-xs text-slate-600">
                    Payments against existing dues. Checkout payments are on the
                    original invoices.
                  </p>
                  <Dates start={start} end={end} from={from} to={to} />
                  <DirectoryTotal
                    label="Collected"
                    count={
                      receipts.length +
                      (receipts.length === 1 ? " receipt" : " receipts")
                    }
                    value={amount(receipts.reduce((n, r) => n + r.amount, 0))}
                  />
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
                  {section === "customers" && (
                    <div
                      role="group"
                      aria-label="Customer status"
                      className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-0.5"
                    >
                      {[false, true].map((flag) => (
                        <button
                          type="button"
                          key={String(flag)}
                          aria-pressed={archived === flag}
                          className="min-h-11 rounded-lg text-sm font-semibold text-slate-600 aria-pressed:text-teal-800 aria-pressed:bg-teal-50"
                          onClick={() => setArchived(flag)}
                        >
                          {flag ? "Archived" : "Active"}
                        </button>
                      ))}
                    </div>
                  )}
                  <DirectoryTotal
                    label="To collect"
                    count={
                      rows.length +
                      (rows.length === 1 ? " customer" : " customers")
                    }
                    value={amount(rows.reduce((n, r) => n + r.balance, 0))}
                  />
                  {rows.map((r) => (
                    <Link
                      key={r.id}
                      className={card + " !p-3 !gap-2 hover:border-teal-500"}
                      to={"/customers?account=" + r.id}
                    >
                      <ContactInfo contact={r} />
                      <div className="flex flex-wrap items-center justify-between gap-1 border-t border-slate-100 pt-2 text-[13px]">
                        <strong className="tabular-nums">
                          {hidden
                            ? "••••"
                            : r.balance
                              ? "Due " + amount(r.balance)
                              : "Settled"}
                        </strong>
                        <span className="font-semibold text-teal-800">
                          View account →
                        </span>
                      </div>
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
