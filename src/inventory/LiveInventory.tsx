import { useInventoryViewMode } from "./useInventoryViewMode";
import { useEffect, useState } from "react";
import { CreateCloudProduct } from "./CreateCloudProduct";
import type { AuthSessionUser } from "../auth/authTypes";
import { getSupabaseClient } from "../supabase/client";
import { InventoryPage } from "./InventoryPage";

import {
  CloudDetails,
  Photo,
  Prices,
  stockText,
  type Product,
  type Category,
} from "./CloudDetails";
import { InventoryViewSwitcher } from "./InventoryViewSwitcher";
import { PriceDisplaySelector } from "./PriceDisplaySelector";

export function LiveInventory({ user }: { user: AuthSessionUser }) {
  const [demo, setDemo] = useState(false);
  return (
    <>
      <div
        className="flex gap-2 mb-4"
        aria-label="Inventory source"
        role="group"
      >
        {["Cloud inventory", "Demo inventory"].map((label, i) => (
          <button
            key={label}
            type="button"
            aria-pressed={demo === Boolean(i)}
            onClick={() => setDemo(Boolean(i))}
            className="min-h-11 flex-1 rounded-lg border border-edge-subtle text-sm font-semibold aria-pressed:bg-teal-700 aria-pressed:text-white"
          >
            {label}
          </button>
        ))}
      </div>
      {demo ? (
        <>
          <p>Sample data only. Changes stay in this browser.</p>
          <InventoryPage role={user.role} />
        </>
      ) : (
        <CloudStock user={user} />
      )}
    </>
  );
}

function CloudStock({ user }: { user: AuthSessionUser }) {
  const [selected, select] = useState<Product | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [category, setCategory] = useState("");
  const [filter, setFilter] = useState("active");
  const [sort, setSort] = useState("sku");
  const { viewMode: view, setViewMode: setView } = useInventoryViewMode(
    user.id,
  );
  const [creating, setCreating] = useState(false);
  const [saved, setSaved] = useState("");
  const [rows, setRows] = useState<Product[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [search, setSearch] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function read() {
      const db = getSupabaseClient();
      if (!db) throw Error("Unavailable");
      const items: Product[] = [];
      const { data: cats, error: catError } = await db
        .from("categories")
        .select("id,name,parent_id")
        .eq("archived", false)
        .order("name")
        .abortSignal(signal);
      if (catError || !cats) throw Error();
      if (!signal.aborted) setCategories(cats);
      for (;;) {
        const { data, error } = await db
          .from("products")
          .select(
            "id,sku,name,category_id,retail,wholesale,archived,version,photos(object_key,position),inventory(mode,qty,low_limit,level,version)",
          )

          .order("sku")
          .range(items.length, items.length + 199)
          .abortSignal(signal)
          .returns<Product[]>();
        if (error || !data) throw Error("Unavailable");
        items.push(...data);
        if (data.length < 200) break;
      }
      if (!signal.aborted) setRows(items);
    }
    read().catch(() => {
      if (!signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [refresh]);
  const term = search.trim().toLowerCase();
  const visible = rows
    ?.filter((p) => {
      const s = p.inventory;
      const low =
        (s?.mode === "counted" &&
          s.qty != null &&
          s.qty <= (s.low_limit ?? 0)) ||
        ["Low", "Very Low", "Out of Stock"].includes(s?.level ?? "");
      return (
        Boolean(p.archived) === (filter === "archived") &&
        (!category || (p.category_id ?? "none") === category) &&
        (filter !== "low" || low) &&
        (filter !== "unknown" || (s?.qty == null && !s?.level)) &&
        (p.name + " " + p.sku).toLowerCase().includes(term)
      );
    })
    .sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name)
        : sort === "recent"
          ? b.sku.localeCompare(a.sku, undefined, { numeric: true })
          : a.sku.localeCompare(b.sku, undefined, { numeric: true }),
    );
  const control =
    "min-h-11 min-w-0 rounded-lg bg-white border border-edge-subtle px-2 text-sm";
  return (
    <section className="mx-auto max-w-5xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold text-lg">Cloud stock</h2>
        <button
          className="min-h-11 px-3 font-semibold text-fg-brand"
          disabled={creating || (!failed && !rows)}
          onClick={() => {
            setFailed(false);
            setRows(null);
            setRefresh((r) => r + 1);
          }}
        >
          {failed ? "Retry" : "Refresh"}
        </button>
      </div>
      <p className="text-sm">
        Billing and the separate Stock Adjustments page use demo data.
      </p>
      {saved && <p role="status">{saved}</p>}
      {rows &&
        (creating ? (
          <CreateCloudProduct
            user={user}
            products={rows}
            onCancel={() => setCreating(false)}
            onSaved={(sku) => {
              setCreating(false);
              setCategory("");
              setFilter("active");
              setSaved("Product saved · " + sku);
              setSearch(sku);
              setRows(null);
              setRefresh((r) => r + 1);
            }}
          />
        ) : (
          <button
            className="rounded-lg bg-teal-700 text-white min-h-11 px-4"
            onClick={() => {
              setCreating(true);
              setSaved("");
            }}
          >
            Add cloud product
          </button>
        ))}
      {failed ? (
        <p role="alert">
          Could not load cloud inventory. Check your connection and access.
        </p>
      ) : !rows ? (
        <p role="status">Loading cloud inventory…</p>
      ) : !rows.length ? (
        <p role="status">No active products in cloud inventory.</p>
      ) : (
        <>
          <input
            className="w-full rounded-lg border border-edge-subtle p-3"
            type="search"
            placeholder="Search by product or SKU"
            aria-label="Search cloud inventory"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <select
              aria-label="Category filter"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={control}
            >
              <option value="">All categories</option>
              <option value="none">Uncategorized</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Stock filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className={control}
            >
              <option value="active">Active stock</option>
              <option value="low">Low or out</option>
              <option value="unknown">Unknown stock</option>
              <option value="archived">Archived</option>
            </select>
            <select
              aria-label="Sort products"
              className={control + " col-span-2 sm:col-span-1"}
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="sku">SKU order</option>
              <option value="recent">Newest first</option>
              <option value="name">Name A–Z</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <PriceDisplaySelector />
            <InventoryViewSwitcher viewMode={view} onChangeViewMode={setView} />
          </div>
          <p className="text-sm text-slate-600">{visible?.length} products</p>
          {!visible?.length && <p role="status">No matching products.</p>}
          <ul
            className={
              view === "grid"
                ? "grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-4"
                : "space-y-2"
            }
          >
            {visible?.map((p) => (
              <li key={p.id} className="min-w-0">
                <button
                  className={
                    "flex w-full h-full gap-3 rounded-xl border border-edge-subtle bg-white p-3 text-left shadow-sm hover:border-teal-600 " +
                    (view === "grid" ? "flex-col" : "items-start")
                  }
                  onClick={() => select(p)}
                >
                  <Photo p={p} />
                  <div className="min-w-0 w-full space-y-1 break-words">
                    <h3 className="font-bold">{p.name}</h3>
                    <div className="text-xs text-slate-500">
                      {p.sku} ·{" "}
                      {categories.find((c) => c.id === p.category_id)?.name ??
                        "Uncategorized"}
                    </div>
                    <div
                      className={
                        "text-sm font-medium " +
                        (/low|negative|out of stock/i.test(stockText(p))
                          ? "text-amber-800"
                          : "text-teal-800")
                      }
                    >
                      {stockText(p)}
                    </div>
                    <Prices p={p} />
                  </div>
                </button>
              </li>
            ))}
          </ul>
          {selected && (
            <CloudDetails
              user={user}
              p={selected}
              products={rows}
              categories={categories}
              close={() => select(null)}
              saved={(action) => {
                setSaved(
                  selected.sku +
                    " · " +
                    {
                      edit: "Product updated",
                      stock: "Stock updated",
                      archive: "Product archived",
                      restore: "Product restored",
                    }[action],
                );
                setFilter(action === "archive" ? "archived" : "active");
                setCategory("");
                select(null);
                setRows(null);
                setRefresh((r) => r + 1);
              }}
            />
          )}
        </>
      )}
    </section>
  );
}
