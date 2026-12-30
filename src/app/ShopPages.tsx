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
            <h2 className="text-lg font-bold">{shop.name}</h2>
            {shop.address && <p>{shop.address}</p>}
            {shop.phone && <p>{shop.phone}</p>}
            {path === "/settings" ? (
              <p>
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
        </>
      )}
    </section>
  );
}
