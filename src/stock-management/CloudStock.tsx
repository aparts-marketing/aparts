import { getLocalDateString, SHOP_TIMEZONE } from "../reports/dateUtils";
import { useOffline } from "../offline/Offline";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  SlidersHorizontal,
  PackageX,
  History,
  ClipboardCheck,
  RefreshCw,
  ChevronRight,
} from "lucide-react";
import type { AuthSessionUser } from "../auth/authTypes";
import { getSupabaseClient } from "../supabase/client";
import { stockText } from "../inventory/CloudDetails";
import {
  CloudStockForm,
  field,
  actions,
  type Item,
  type Selection,
} from "./CloudStockForm";
import type { StockManagementTab } from "./types";

const links = [
  ["adjustments", "Adjustments", "/stock-adjustments", SlidersHorizontal],
  ["damaged", "Damaged", "/damaged-stock", PackageX],
  ["movements", "Movements", "/stock-movements", History],
  ["reconciliation", "Reconcile", "/stock-reconciliation", ClipboardCheck],
] as const;
type Entry = {
  id: string;
  product_id: string;
  sku: string;
  name: string;
  kind: string;
  created_at: string;
  qty: number | null;
  remaining: number | null;
  delta: number | null;
  new_level: string | null;
  reason: string | null;
  actor: string | null;
};
const card =
  "w-full min-w-0 rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-sm [overflow-wrap:anywhere]";
function negative(i: Item) {
  return (i.inventory?.qty ?? 0) < 0;
}
function low(i: Item) {
  const s = i.inventory;
  return (
    !!s &&
    !negative(i) &&
    (s.qty !== null
      ? s.qty <= (s.low_limit ?? 0)
      : ["Very Low", "Low", "Out of Stock"].includes(s.level ?? ""))
  );
}
export function CloudStock({
  user,
  tab,
}: {
  user: AuthSessionUser;
  tab: StockManagementTab;
}) {
  const cached = useOffline()?.cached;
  const damage = tab === "damaged",
    history = tab === "movements";
  const [items, setItems] = useState<Item[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [limit, setLimit] = useState(100);
  const [more, setMore] = useState(false);
  const [state, setState] = useState("loading");
  const [revision, setRevision] = useState(0);
  const [kind, setKind] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [params] = useSearchParams();
  const requested = params.get("filter");
  const [filter, setFilter] = useState(
    damage
      ? "Open"
      : requested === "Low" || requested === "Negative"
        ? requested
        : "All",
  );
  const [selection, setSelection] = useState<Selection | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (cached && !history && !damage) {
      setItems(cached.products.filter((p) => !p.archived && p.inventory));
      setState("ready");
      setEntries([]);
      return;
    }
    const c = new AbortController();
    const signal = c.signal;
    setState("loading");
    async function read() {
      const db = getSupabaseClient()!;
      const products: Item[] = [];
      const feed: Entry[] = [];
      if (!history) {
        for (;;) {
          const { data, error } = await db
            .from("products")
            .select("id,sku,name,inventory(mode,qty,low_limit,level,version)")
            .eq("archived", false)
            .order("sku")
            .range(products.length, products.length + 199)
            .abortSignal(signal)
            .returns<Item[]>();
          if (error || !Array.isArray(data)) throw Error();
          products.push(...data);
          if (data.length < 200) break;
        }
      }
      if (history || damage) {
        for (;;) {
          const { data, error } = await db
            .rpc("cloud_stock_feed", {
              p_damage: damage,
              p_offset: feed.length,
            })
            .abortSignal(signal);
          if (error || !Array.isArray(data)) throw Error();
          feed.push(...data);
          if (data.length < 100 || (history && feed.length >= limit)) break;
        }
      }
      if (signal.aborted) return;
      setMore(history && feed.length === limit);
      setItems(products.filter((i) => i.inventory));
      setEntries(feed);
      setState("ready");
    }
    read().catch(() => {
      if (!signal.aborted) setState("failed");
    });
    return () => c.abort();
  }, [history, damage, revision, limit, cached]);
  const matches = (...values: (string | null)[]) =>
    values.join(" ").toLowerCase().includes(search.trim().toLowerCase());
  const products = items.filter(
    (i) =>
      matches(i.sku, i.name) &&
      (filter !== "Low" || low(i)) &&
      (filter !== "Negative" || negative(i)),
  );
  const rows = entries.filter(
    (e) =>
      (!history ||
        ((!kind || e.kind === kind) &&
          (!from || getLocalDateString(new Date(e.created_at)) >= from) &&
          (!to || getLocalDateString(new Date(e.created_at)) <= to))) &&
      matches(e.name, e.sku, e.kind, actions[e.kind], e.reason, e.actor) &&
      (history ||
        filter === "All" ||
        (filter === "Open" ? (e.remaining ?? 0) > 0 : e.remaining === 0)),
  );
  const showItems = !history && (!damage || filter === "Record");
  const filters = damage
    ? ([
        ["Open", entries.filter((e) => e.remaining).length],
        ["Resolved", entries.filter((e) => !e.remaining).length],
        ["Record", null],
      ] as const)
    : ([
        ["All", items.length],
        ["Low", items.filter(low).length],
        ["Negative", items.filter(negative).length],
      ] as const);
  return (
    <section className="mx-auto max-w-3xl space-y-3 pb-24 text-sm text-slate-900">
      <div className="flex items-center justify-between">
        <Link className="py-3 font-semibold text-teal-700" to="/inventory">
          ← Inventory
        </Link>
        <button
          className="flex items-center gap-2 min-h-11 px-1 font-semibold text-teal-700"
          onClick={() => {
            setMessage("");
            setRevision((v) => v + 1);
          }}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>
      <nav
        aria-label="Cloud stock"
        className="grid grid-cols-2 sm:grid-cols-4 gap-1 rounded-2xl bg-slate-200/70 p-1"
      >
        {links.map(([key, label, path, Icon]) => (
          <Link
            key={key}
            to={path}
            aria-current={tab === key ? "page" : undefined}
            className={
              "min-h-11 flex items-center justify-center gap-1 rounded-xl text-xs sm:text-sm font-semibold " +
              (tab === key
                ? "bg-white text-teal-800 shadow-sm"
                : "text-slate-600")
            }
          >
            <Icon size={16} />
            {label}
          </Link>
        ))}
      </nav>
      <h1 className="text-xl font-bold tracking-tight">
        {
          {
            adjustments: "Adjust cloud stock",
            damaged: "Damaged stock",
            movements: "Stock movements",
            reconciliation: "Reconcile stock",
          }[tab]
        }
      </h1>
      {message && (
        <p role="status" className="rounded-xl bg-teal-50 p-3 text-teal-800">
          {message}
        </p>
      )}
      {state === "loading" ? (
        <p role="status">Loading cloud stock…</p>
      ) : state === "failed" ? (
        <p role="alert">
          Could not load cloud stock. Check your connection and refresh.
        </p>
      ) : (
        <>
          {!history && (
            <div className="grid grid-cols-3 gap-1">
              {filters.map(([key, n]) => (
                <button
                  key={key}
                  aria-pressed={filter === key}
                  className={
                    "rounded-xl min-h-11 text-xs font-semibold border " +
                    (key === filter
                      ? "border-teal-700 bg-teal-700 text-white"
                      : key === "Negative" && n
                        ? "bg-red-50 border-red-200 text-red-800"
                        : key === "Low" && n
                          ? "bg-amber-50 border-amber-200 text-amber-900"
                          : "bg-white border-slate-200")
                  }
                  onClick={() => {
                    setFilter(key);
                    setSearch("");
                  }}
                >
                  {key} {n}
                </button>
              ))}
            </div>
          )}
          {history && (
            <div className="grid gap-2 sm:grid-cols-3 text-sm">
              <label>
                Movement type
                <select
                  className={field}
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                >
                  <option value="">All types</option>
                  {Array.from(new Set(entries.map((e) => e.kind)))
                    .sort()
                    .map((k) => (
                      <option value={k} key={k}>
                        {actions[k] ?? k}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                From
                <input
                  className={field}
                  type="date"
                  value={from}
                  max={to || undefined}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </label>
              <label>
                To
                <input
                  className={field}
                  type="date"
                  value={to}
                  min={from || undefined}
                  onChange={(e) => setTo(e.target.value)}
                />
              </label>
              <p className="sm:col-span-3 text-xs text-slate-600">
                {from && to && from > to
                  ? "Choose a valid date range."
                  : "Filters apply to loaded movements · India time"}
              </p>
            </div>
          )}
          <input
            type="search"
            aria-label="Search cloud stock"
            placeholder={
              history ? "Search loaded movements" : "Product name or SKU"
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={field}
          />
          {showItems && (
            <p className="text-xs leading-5 text-slate-600">
              {damage
                ? "Select a product to quarantine damaged pieces."
                : tab === "reconciliation"
                  ? "Check one product at a time. Review the difference before saving."
                  : "Select a product to correct its count or status."}
            </p>
          )}
          {(showItems ? products : rows).length === 0 && (
            <p className={card}>
              {damage && filter === "Open" && !search
                ? "No open cases. Choose Record to report damage."
                : "No matches found."}
            </p>
          )}
          {showItems
            ? products.map((item) => (
                <button
                  key={item.id}
                  className={card + " flex items-center justify-between gap-2"}
                  onClick={() => setSelection({ item })}
                >
                  <span>
                    <strong className="block">{item.name}</strong>
                    <span className="text-xs text-slate-500">
                      {item.sku}{" "}
                      {item.inventory?.low_limit != null &&
                        "· Low at " + item.inventory.low_limit}
                    </span>
                    <span
                      className={
                        "block font-semibold " +
                        (negative(item)
                          ? "text-red-700"
                          : low(item)
                            ? "text-amber-700"
                            : "text-teal-700")
                      }
                    >
                      {stockText(item)}
                    </span>
                  </span>
                  <ChevronRight className="shrink-0 text-slate-400" size={18} />
                </button>
              ))
            : rows.map((e) => {
                const item = items.find((i) => i.id === e.product_id);
                return (
                  <article key={e.id} className={card + " space-y-1"}>
                    <p className="text-xs text-slate-500">
                      {e.sku} ·{" "}
                      {new Date(e.created_at).toLocaleString("en-IN", {
                        timeZone: SHOP_TIMEZONE,
                      })}
                    </p>
                    <h2 className="font-bold">{e.name}</h2>
                    <p className="font-semibold text-teal-800">
                      {damage ? (
                        e.remaining + " of " + e.qty + " pending"
                      ) : (
                        <>
                          {actions[e.kind] ?? e.kind}{" "}
                          {e.qty !== null && "· " + e.qty + " pcs"} ·{" "}
                          {e.new_level ??
                            (e.delta! > 0 ? "+" : "") + e.delta + " sellable"}
                        </>
                      )}
                    </p>
                    <p className="text-xs text-slate-600">
                      {[e.actor, e.reason].filter(Boolean).join(" · ")}
                    </p>
                    {damage &&
                      !!e.remaining &&
                      (item ? (
                        <button
                          className="min-h-11 font-semibold text-teal-700"
                          onClick={() =>
                            setSelection({
                              item,
                              damage: { id: e.id, remaining: e.remaining! },
                            })
                          }
                        >
                          Resolve damage →
                        </button>
                      ) : (
                        <p>Restore this product before resolving.</p>
                      ))}
                  </article>
                );
              })}
          {more && (
            <button
              className="min-h-11 font-semibold text-teal-700"
              onClick={() => setLimit((v) => v + 100)}
            >
              Load older movements
            </button>
          )}
        </>
      )}
      {selection && (
        <CloudStockForm
          selection={selection}
          user={user}
          tab={tab}
          close={() => setSelection(null)}
          saved={(msg) => {
            setSelection(null);
            setMessage(msg);
            setRevision((v) => v + 1);
            if (damage) {
              setFilter("Open");
              setSearch("");
            }
            window.scrollTo(0, 0);
          }}
        />
      )}
    </section>
  );
}
