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
  }, [revision, billing, invoice]);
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
    <section className="mx-auto max-w-2xl space-y-3 pb-24 text-sm text-slate-900 print:pb-0">
      <nav className="grid grid-cols-3 gap-1 print:hidden">
        {[
          ["/billing", "Billing"],
          ["/sales", "Sales"],
          ["/sales-returns", "Returns"],
        ].map(([url, label]) => (
          <Link key={url} className={path === url ? primary : button} to={url}>
            {label}
          </Link>
        ))}
      </nav>
      <div className="flex justify-between items-center text-xs font-semibold text-teal-800 print:hidden">
        <span>Cloud · Owner only</span>
        <button className="min-h-11" disabled={busy} onClick={reload}>
          Refresh
        </button>
      </div>
      <p
        ref={notice}
        role="alert"
        className="font-semibold text-red-700 print:hidden"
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
