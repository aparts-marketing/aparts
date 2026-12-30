import { RefreshCw } from "lucide-react";
import { useOffline } from "../offline/Offline";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { deviceId } from "../inventory/CreateCloudProduct";
import { getSupabaseClient } from "../supabase/client";
import { loadData, type Data, type Post, button, primary } from "./model";
import { Checkout } from "./Checkout";
import { History } from "./History";
import "../billing/invoicePrint.css";

export function CloudSales({ userId }: { userId: string }) {
  const { pathname, search } = useLocation();
  return (
    <Workspace
      key={pathname + search}
      userId={userId}
      path={pathname}
      params={new URLSearchParams(search)}
    />
  );
}
function Workspace({
  userId,
  path,
  params,
}: {
  userId: string;
  path: string;
  params: URLSearchParams;
}) {
  const live = useOffline();
  const cached = live?.cached;
  const billing = path === "/billing";
  const invoice = params.get(billing ? "revise" : "invoice");
  const navigate = useNavigate();
  const [data, setData] = useState<Data>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, refresh] = useState(0);
  const attempt = useRef({ payload: "", id: "" });
  const notice = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (cached && billing && !invoice) {
      setData({
        products: cached.products.filter((p) => !p.archived),
        customers: cached.customers,
        invoices: [],
        returns: [],
        debts: [],
      });
      setError("");
      return;
    }
    const c = new AbortController();
    loadData(c.signal, billing, invoice)
      .then((d) => {
        if (!c.signal.aborted) setData(d);
      })
      .catch(() => {
        if (!c.signal.aborted)
          setError(
            "Could not load cloud records. Check your connection and database setup.",
          );
      });
    return () => c.abort();
  }, [revision, billing, invoice, cached]);
  function reload() {
    setData(undefined);
    setError("");
    refresh((n) => n + 1);
  }
  const post: Post = async (action, values, draftKey) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const payload = JSON.stringify([action, values]);
      if (attempt.current.payload !== payload)
        attempt.current = { payload, id: crypto.randomUUID() };
      // Keep the same transaction ID if the response was lost before a reload.
      // The server rejects a changed payload for an already posted command.
      let command = attempt.current.id;
      if (draftKey) {
        try {
          const key = draftKey + ".command";
          command = sessionStorage.getItem(key) ?? command;
          sessionStorage.setItem(key, command);
        } catch {}
      }
      if (cached && action === "sale") {
        if (
          values.name != null ||
          (!values.customer && values.net !== values.paid)
        ) {
          setError("Choose an existing customer or take full payment.");
          return;
        }
        try {
          await live!.enqueue({
            kind: "sale",
            id: command,
            title: "Bill · ₹" + (Number(values.net) / 100).toFixed(2),
            input: { values, offline: true },
          });
        } catch {
          setError(
            "Offline save not confirmed. Check Sync Center and device storage before retrying.",
          );
          return;
        }
        if (draftKey)
          try {
            sessionStorage.removeItem(draftKey);
            sessionStorage.removeItem(draftKey + ".command");
          } catch {}
        navigate("/sync", { replace: true });
        return;
      }
      const { data: id, error } = await getSupabaseClient()!.rpc(
        "post_cloud_sale",
        {
          p_command: command,
          p_device: deviceId(userId),
          p_action: action,
          p_values: values,
        },
      );
      if (error || !id) {
        setError(
          error?.code === "PT409"
            ? error.message + ". Review the latest records."
            : error?.code === "42501"
              ? "Owner access required."
              : error?.code === "22023"
                ? "Check the amounts, customer and quantities."
                : "Save not confirmed. Check Sales and Returns before retrying.",
        );
        return;
      }
      if (draftKey)
        try {
          sessionStorage.removeItem(draftKey);
          sessionStorage.removeItem(draftKey + ".command");
        } catch {}
      void live?.sync();
      if (action === "manual" || action === "return")
        navigate("/sales-returns?saved=" + id, { replace: true });
      else if (action === "cancel") reload();
      else navigate("/sales?invoice=" + id, { replace: true });
    } catch {
      setError("Save not confirmed. Check Sales and Returns before retrying.");
    } finally {
      setBusy(false);
      notice.current?.scrollIntoView({ block: "center" });
    }
  };
  return (
    <section className="mx-auto max-w-2xl space-y-3 pb-6 text-sm text-slate-900 print:pb-0">
      <nav className="grid grid-cols-[repeat(3,minmax(0,1fr))_44px] items-center gap-1 print:hidden">
        {[
          ["/billing", "Billing"],
          ["/sales", "Sales"],
          ["/sales-returns", "Returns"],
        ].map(([url, label]) => (
          <Link
            key={url}
            aria-current={path === url ? "page" : undefined}
            className={(path === url ? primary : button) + " !px-1"}
            to={url}
          >
            {label}
          </Link>
        ))}
        <button
          aria-label="Refresh"
          className="grid size-11 place-items-center rounded-xl border border-slate-200 bg-white text-teal-800"
          disabled={busy}
          onClick={reload}
        >
          <RefreshCw size={18} />
        </button>
      </nav>
      <p
        ref={notice}
        role="alert"
        className="font-semibold text-red-700 empty:hidden print:hidden"
      >
        {error}
      </p>
      {!data ? (
        !error && <p role="status">Loading cloud records…</p>
      ) : (
        <fieldset className="grid min-w-0 gap-3" disabled={busy}>
          {invoice && !data.invoices.length ? (
            <p>Invoice unavailable.</p>
          ) : billing ? (
            <Checkout
              data={data}
              post={post}
              draftKey={
                "aparts.cloud.bill." + userId + "." + (invoice ?? "new")
              }
            />
          ) : (
            <History
              data={data}
              post={post}
              params={params}
              returns={path === "/sales-returns"}
            />
          )}
        </fieldset>
      )}
    </section>
  );
}
