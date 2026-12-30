import {
  Cloud,
  Users,
  ChevronRight,
  CircleHelp,
  HardDriveDownload,
  Store,
} from "lucide-react";
import { useFinancialPrivacy } from "../home/useFinancialPrivacy";
import { usePriceVisibility } from "../inventory/PriceVisibilityProvider";
import {
  PRICE_DISPLAY_OPTIONS,
  type PriceDisplayMode,
} from "../inventory/priceVisibility";
import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useOffline } from "../offline/Offline";
import { getSupabaseClient } from "../supabase/client";
import { shop } from "./shop";
const panel =
  "space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm";
const link =
  "flex min-h-11 items-center justify-between border-t border-slate-100 font-semibold text-teal-700";
type Entry = {
  id: string;
  name: string;
  parent_id?: string | null;
  role?: string;
  active?: boolean;
};
function Directory({ staff }: { staff: boolean }) {
  const { categoryId } = useParams();
  const cache = useOffline()?.cached;
  const [items, set] = useState<Entry[]>();
  const [error, fail] = useState(false);
  const [attempt, retry] = useState(0);
  const [term, search] = useState("");
  useEffect(() => {
    if (!staff && cache) {
      set(cache.categories);
      fail(false);
      return;
    }
    const c = new AbortController();
    async function load() {
      const rows: Entry[] = [];
      for (;;) {
        const db = getSupabaseClient()!;
        const q = staff
          ? db.from("profiles").select("id,name:display_name,role,active")
          : db
              .from("categories")
              .select("id,name,parent_id")
              .eq("archived", false);
        const { data, error } = await q
          .order("id")
          .range(rows.length, rows.length + 199)
          .abortSignal(c.signal)
          .returns<Entry[]>();
        if (error || !data) throw Error();
        rows.push(...data);
        if (data.length < 200) break;
      }
      if (!c.signal.aborted)
        set(rows.sort((a, b) => a.name.localeCompare(b.name)));
    }
    load().catch(() => {
      if (!c.signal.aborted) fail(true);
    });
    return () => c.abort();
  }, [staff, attempt, cache]);
  if (error)
    return (
      <div role="alert">
        Could not load records.{" "}
        <button
          className={link}
          onClick={() => {
            fail(false);
            retry((n) => n + 1);
          }}
        >
          Retry
        </button>
      </div>
    );
  if (!items) return <p role="status">Loading…</p>;
  if (staff)
    return (
      <div className={panel}>
        <p>
          Shop access is managed in Supabase. Inactive profiles cannot sign in.
        </p>
        {items.map((p) => (
          <div className="border-t pt-3" key={p.id}>
            <strong>{p.name}</strong>
            <p>
              {p.role === "owner" ? "Owner" : "Employee"} ·{" "}
              {p.active ? "Active" : "Inactive"}
            </p>
          </div>
        ))}
      </div>
    );
  const category = items.find((i) => i.id === categoryId);
  const matches = items.filter(
    (i) =>
      (!categoryId || i.parent_id === categoryId) &&
      i.name.toLowerCase().includes(term.trim().toLowerCase()),
  );
  return (
    <div className={panel}>
      {categoryId ? (
        <>
          <Link className={link} to="/categories">
            ← All categories
          </Link>
          <h2 className="text-lg font-bold">
            {category?.name ?? "Category unavailable"}
          </h2>
          {category && (
            <Link
              className={link}
              to={"/inventory?category=" + encodeURIComponent(category.id)}
            >
              View products →
            </Link>
          )}
        </>
      ) : (
        <>
          <p>
            Choose a category to browse products. Owners can create categories
            while adding a product.
          </p>
          <Link className={link} to="/inventory/new">
            Add product →
          </Link>
        </>
      )}
      {!categoryId && (
        <input
          type="search"
          aria-label="Search categories"
          className="w-full rounded-xl border p-3 text-base"
          placeholder="Search categories"
          value={term}
          onChange={(e) => search(e.target.value)}
        />
      )}
      {!matches.length && !categoryId && (
        <p>{term ? "No matches." : "No active categories."}</p>
      )}
      {matches.map((i) => (
        <Link key={i.id} className={link} to={"/categories/" + i.id}>
          {i.name} <span>→</span>
        </Link>
      ))}
    </div>
  );
}
function DeviceSettings() {
  const [hidden, hide] = useFinancialPrivacy();
  const { mode, setMode } = usePriceVisibility();
  return (
    <>
      <div className={panel}>
        <h2 className="font-bold">Display on this browser</h2>
        <button
          role="switch"
          aria-checked={hidden}
          onClick={() => hide(!hidden)}
          className="flex min-h-11 w-full items-center justify-between gap-2 border-t border-slate-100 pt-2 text-left"
        >
          <span>
            Hide amounts
            <span className="block text-xs text-slate-500" aria-hidden>
              Home, reports and balances
            </span>
          </span>
          <span
            className={
              "flex w-11 shrink-0 rounded-full p-1 " +
              (hidden ? "justify-end bg-teal-700" : "bg-slate-400")
            }
          >
            <span className="size-4 rounded-full bg-white" />
          </span>
        </button>
        <label className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          Inventory prices
          <select
            aria-label="Inventory prices"
            className="min-h-11 rounded-lg border border-slate-200 px-2 text-base"
            value={mode}
            onChange={(e) => setMode(e.target.value as PriceDisplayMode)}
          >
            {PRICE_DISPLAY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <nav
        aria-label="Shop tools"
        className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-4 shadow-sm"
      >
        {(
          [
            ["/sync", "Sync Center", Cloud],
            ["/backup", "Backup & Restore", HardDriveDownload],
            ["/staff", "Staff access", Users],
            ["/help", "Help & support", CircleHelp],
          ] as const
        ).map(([to, label, Icon]) => (
          <Link
            key={to}
            to={to}
            className="flex min-h-13 items-center gap-3 py-3 font-semibold"
          >
            <Icon size={19} className="text-teal-700" />
            {label}
            <ChevronRight className="ml-auto text-slate-400" size={17} />
          </Link>
        ))}
      </nav>
    </>
  );
}
export default function ShopPages() {
  const { pathname } = useLocation();
  const path = pathname.replace(/\/+$/, "").toLowerCase();
  const user = useAuth().session!.user;
  const directory = path.startsWith("/categories") || path === "/staff";
  const title =
    path === "/staff"
      ? "Staff access"
      : directory
        ? "Categories"
        : path === "/settings"
          ? "Shop settings"
          : path === "/help"
            ? "Help & support"
            : "About";
  return (
    <section className="mx-auto max-w-lg space-y-4 pb-24 text-sm text-slate-800 [overflow-wrap:anywhere]">
      <h1 className="text-xl font-bold">{title}</h1>
      {directory ? (
        <Directory staff={path === "/staff"} />
      ) : (
        <>
          <div className={panel}>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Store size={20} className="shrink-0 text-teal-700" />
              {shop.name}
            </h2>
            {path === "/about" && (
              <p>Build {import.meta.env.VITE_BUILD_LABEL}</p>
            )}
            {shop.address && <p>{shop.address}</p>}
            {shop.phone && <p>{shop.phone}</p>}
            {path === "/settings" ? (
              <p className="text-xs leading-5 text-slate-600">
                Invoices use these public shop details. Update them in
                Cloudflare build variables and redeploy.
              </p>
            ) : (
              <p>
                Inventory and stock management ·{" "}
                {user.role === "owner" ? "Owner" : "Employee"}
              </p>
            )}
          </div>
          {path === "/settings" && user.role === "owner" ? (
            <DeviceSettings />
          ) : (
            <div className={panel}>
              {path === "/help" && (
                <>
                  <h2 className="font-bold">Working offline</h2>
                  <p>
                    Prepare this device in Sync Center while online. Unlock it
                    after a reload. Reconnect before your session expires.
                  </p>
                  <p>
                    Check pending changes before signing out. Keep browser data
                    until all changes are synced.
                  </p>
                  {user.role === "owner" && (
                    <p>
                      After syncing, download an encrypted backup every day.
                      Verify it before replacing an older copy.
                    </p>
                  )}
                </>
              )}
              <Link className={link} to="/sync">
                Sync Center →
              </Link>
              {user.role === "owner" && (
                <>
                  <Link className={link} to="/backup">
                    Backup &amp; Restore →
                  </Link>
                  <Link className={link} to="/staff">
                    Staff access →
                  </Link>
                </>
              )}
              {path !== "/help" && (
                <Link className={link} to="/help">
                  Help &amp; support →
                </Link>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
