import { PartBrowser, cards, type SparePart } from "./PartBrowser";
import { normalizeProductNameKey } from "../products/DuplicateProductDetector";
import { ProductChatButton } from "../app/ProductChatButton";
import { useOffline } from "../offline/Offline";
import { Link, useLocation, useParams, useNavigate } from "react-router-dom";
import { useInventoryViewMode } from "./useInventoryViewMode";
import { useEffect, useMemo, useState } from "react";
import { CreateCloudProduct } from "./CreateCloudProduct";
import type { AuthSessionUser } from "../auth/authTypes";
import { getSupabaseClient } from "../supabase/client";

import {
  CloudDetails,
  Photo,
  Prices,
  stockText,
  type Product,
  type Category,
} from "./CloudDetails";
import {
  Cloud,
  ClipboardList,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  LayoutGrid,
  List,
  ChevronRight,
  PackageSearch,
  X,
} from "lucide-react";
import { usePriceVisibility } from "./PriceVisibilityProvider";
import { PRICE_DISPLAY_OPTIONS } from "./priceVisibility";

const batchSize = 48;
const skuOrder = new Intl.Collator(undefined, { numeric: true });
export function LiveInventory({ user }: { user: AuthSessionUser }) {
  const { sku } = useParams();
  const navigate = useNavigate();
  const { pathname, search: query, state } = useLocation();
  const params = new URLSearchParams(query);
  const chat = pathname === "/inventory/new" && params.get("chat") === "1";
  const catalog =
    pathname === "/inventory/new" && params.has("catalog") && !chat;
  const [part, setPart] = useState<SparePart>();
  const [start, setStart] = useState(() => ({
    query: "",
    cat: 0,
    family: "",
    index: Math.max(
      0,
      cards.findIndex(
        (c) =>
          c.part.name === params.get("part") &&
          (!params.get("size") || c.size === params.get("size")),
      ),
    ),
  }));
  const cached = useOffline()?.cached;
  const [filters, showFilters] = useState(false);
  const { mode, setMode } = usePriceVisibility();
  const [selected, select] = useState<Product | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [category, setCategory] = useState(params.get("category") ?? "");

  const [filter, setFilter] = useState(
    new URLSearchParams(query).get("filter") === "unknown"
      ? "unknown"
      : "active",
  );
  const [sort, setSort] = useState("sku");
  const { viewMode: view, setViewMode: setView } = useInventoryViewMode(
    user.id,
  );
  const [creating, setCreating] = useState(pathname === "/inventory/new");
  const [saved, setSaved] = useState("");
  const [rows, setRows] = useState<Product[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [search, setSearch] = useState(sku ?? params.get("q") ?? "");
  useEffect(() => {
    if (!sku || !rows) return;
    const item = rows.find((p) => p.sku.toLowerCase() === sku.toLowerCase());
    if (item) {
      setFilter(item.archived ? "archived" : "active");
      select(item);
    }
  }, [sku, rows]);
  useEffect(() => {
    if (cached) {
      setFailed(false);
      setRows(cached.products);
      setCategories(cached.categories);
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    async function read() {
      const db = getSupabaseClient();
      if (!db) throw Error("Unavailable");
      const items: Product[] = [];
      const { data: cats, error: catError } = await db
        .from("categories")
        .select("id,name,parent_id,field_defs(id,label,kind,options,archived)")
        .eq("archived", false)
        .order("name")
        .abortSignal(signal);
      if (catError || !cats) throw Error();
      if (!signal.aborted) setCategories(cats);
      for (;;) {
        const { data, error } = await db
          .from("products")
          .select(
            "id,sku,name,category_id,retail,wholesale,archived,version,field_values(field_id,value),photos(object_key,position),inventory(mode,qty,low_limit,level,version)",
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
  }, [refresh, cached]);
  const term = search.trim().toLowerCase();
  const names = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );
  const [limit, expand] = useState(batchSize);
  useEffect(() => expand(batchSize), [term, filter, category, sort, rows]);
  const visible = useMemo(
    () =>
      rows
        ?.filter((p) => {
          const s = p.inventory;
          const low =
            (s?.mode === "counted" &&
              s.qty != null &&
              s.qty >= 0 &&
              s.qty <= (s.low_limit ?? 0)) ||
            ["Low", "Very Low", "Out of Stock"].includes(s?.level ?? "");
          return (
            Boolean(p.archived) === (filter === "archived") &&
            (!category || (p.category_id ?? "none") === category) &&
            (filter !== "low" || low) &&
            (filter !== "negative" || (s?.qty ?? 0) < 0) &&
            (filter !== "unknown" || (s?.qty == null && !s?.level)) &&
            [p.name, p.sku, names.get(p.category_id ?? "")]
              .join(" ")
              .toLowerCase()
              .includes(term)
          );
        })
        .sort((a, b) =>
          sort === "name"
            ? a.name.localeCompare(b.name)
            : sort === "recent"
              ? skuOrder.compare(b.sku, a.sku)
              : skuOrder.compare(a.sku, b.sku),
        ),
    [rows, term, names, category, filter, sort],
  );
  const control =
    "min-h-11 w-full min-w-0 rounded-xl bg-white border border-edge-default px-3 text-base";
  const grid = view === "grid";
  const custom = category !== "" || sort !== "sku" || mode !== "both";
  // Keep search results and the expanded panel in reach after scrolling a long list.
  const revealControls = () => {
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" });
  };
  const reset = () => {
    setCategory("");
    setSort("sku");
    setSearch("");
    setFilter("active");
  };
  return (
    <section
      className={
        creating
          ? "mx-auto max-w-xl space-y-3 " +
            (pathname === "/inventory/new" ? "px-3 pt-3" : "")
          : "mx-auto max-w-5xl space-y-3"
      }
    >
      {!creating && !filters && !selected && <ProductChatButton />}
      {!creating && (
        <header className="flex items-center gap-1">
          <div className="mr-auto shrink-0">
            <h2 className="text-[22px] leading-tight tracking-tight font-bold">
              Inventory
            </h2>
            <p className="mt-1 flex items-center gap-1 text-xs font-medium text-teal-700">
              <Cloud size={14} />
              {cached ? "Device inventory" : "Cloud inventory"}
            </p>
          </div>
          <button
            className="grid size-11 place-items-center text-slate-600 disabled:opacity-50"
            disabled={!failed && !rows}
            onClick={() => {
              setSaved("");
              setFailed(false);
              setRows(null);
              setRefresh((r) => r + 1);
            }}
          >
            <RefreshCw
              size={18}
              className={!rows && !failed ? "animate-spin" : ""}
            />
            <span className="sr-only">Refresh</span>
          </button>
          {rows && (
            <button
              className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-xl bg-teal-700 text-white min-h-11 px-2 min-[360px]:px-3 font-semibold text-[13px] min-[360px]:text-sm hover:bg-teal-800"
              onClick={() => {
                setCreating(true);
                setSaved("");
              }}
            >
              <Plus size={17} />
              Add product
            </button>
          )}
        </header>
      )}
      {!creating && (
        <Link
          className="flex min-h-12 items-center gap-2 rounded-xl border border-teal-100 bg-teal-50 px-3 text-sm font-semibold text-teal-800"
          to="/inventory/new?catalog=1"
        >
          <PackageSearch size={19} />
          Spare parts catalog
          <ChevronRight size={18} className="ml-auto" />
        </Link>
      )}
      {cached && (
        <Link
          className="flex min-h-11 items-center text-sm text-teal-700"
          to="/sync"
        >
          {cached.queue.length ? "Changes pending sync" : "Offline"} · Sync
          Center →
        </Link>
      )}
      {saved && (
        <p
          className="text-sm text-teal-800 bg-teal-50 rounded-xl p-3"
          role="status"
        >
          {saved}
        </p>
      )}
      {failed ? (
        <div role="alert" className="p-4 rounded-xl bg-white text-sm">
          Could not load cloud inventory. Check your connection and access.{" "}
          <button
            className="min-h-11 font-bold text-teal-700"
            onClick={() => {
              setFailed(false);
              setRefresh((r) => r + 1);
            }}
          >
            Retry
          </button>
        </div>
      ) : !rows ? (
        <p role="status">Loading cloud inventory…</p>
      ) : catalog && !part ? (
        <PartBrowser
          initial={start}
          existing={(p) =>
            rows.find(
              (item) =>
                normalizeProductNameKey(item.name) ===
                normalizeProductNameKey(p.name),
            )?.sku
          }
          onReview={(selected, id) => {
            setStart(id);
            setSaved("");
            setPart(selected);
            window.scrollTo(0, 0);
          }}
        />
      ) : creating ? (
        <CreateCloudProduct
          chat={chat}
          part={part}
          aboveNav={pathname !== "/inventory/new"}
          categories={categories}
          user={user}
          products={rows}
          onCancel={() =>
            part
              ? setPart(undefined)
              : chat && state?.fromProductChatButton
                ? navigate(-1)
                : pathname === "/inventory/new"
                  ? navigate("/inventory", { replace: true })
                  : setCreating(false)
          }
          onSaved={(sku) => {
            if (part) {
              setSaved(
                (cached ? "Queued for sync" : "Product saved") + " · " + sku,
              );
              setStart((s) => ({ ...s, index: s.index + 1 }));
              setPart(undefined);
              if (!cached) {
                setRows(null);
                setRefresh((n) => n + 1);
              }
              window.scrollTo(0, 0);
              return;
            }
            if (pathname === "/inventory/new") {
              navigate("/inventory?q=" + encodeURIComponent(sku), {
                replace: true,
              });
              return;
            }
            setCreating(false);
            setCategory("");
            setFilter("active");
            setSaved("Product saved · " + sku);
            setSearch(cached ? "" : sku);
            showFilters(false);
            setRows(null);
            setRefresh((r) => r + 1);
          }}
        />
      ) : (
        <>
          <div className="sticky top-[calc(61px+env(safe-area-inset-top))] lg:top-[calc(65px+env(safe-area-inset-top))] z-10 -mx-1 px-1 py-2 -my-1 flex items-center gap-2 bg-canvas">
            <label className="relative flex-1 min-w-0">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                size={18}
              />
              <input
                type="search"
                placeholder="Search product or SKU"
                aria-label="Search cloud inventory"
                value={search}
                onChange={(e) => {
                  revealControls();
                  setSearch(e.target.value);
                }}
                className={control + " pl-10 focus:ring-2 focus:ring-teal-600"}
              />
            </label>
            <button
              aria-label="Filters and display"
              aria-expanded={filters}
              onClick={() => {
                revealControls();
                showFilters(!filters);
              }}
              className={
                "relative grid shrink-0 size-11 place-items-center rounded-xl border " +
                (filters
                  ? "bg-teal-50 text-teal-800 border-teal-600"
                  : "border-edge-default bg-white")
              }
            >
              {filters ? <X size={19} /> : <SlidersHorizontal size={18} />}
              {custom && (
                <span className="absolute size-2 bg-teal-600 rounded-full right-1 top-1" />
              )}
            </button>
          </div>
          {filters && (
            <div className="rounded-xl border border-edge-subtle bg-white p-3 grid gap-3 sm:grid-cols-3 text-xs font-medium text-slate-600">
              <label className="grid gap-1 min-w-0">
                Category
                <select
                  aria-label="Category filter"
                  className={control}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="">All categories</option>
                  <option value="none">Uncategorized</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 min-w-0">
                Sort by
                <select
                  aria-label="Sort products"
                  className={control}
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  <option value="sku">SKU order</option>
                  <option value="recent">Newest first</option>
                  <option value="name">Name A–Z</option>
                </select>
              </label>
              <label className="grid gap-1 min-w-0">
                Show prices
                <select
                  className={control}
                  value={mode}
                  onChange={(e) => setMode(e.target.value as typeof mode)}
                >
                  {PRICE_DISPLAY_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="sm:col-span-3 flex justify-between text-sm">
                <button className="min-h-11" onClick={reset}>
                  Reset filters
                </button>
                <button
                  className="min-h-11 px-4 rounded-lg bg-teal-700 text-white"
                  onClick={() => showFilters(false)}
                >
                  Show results ({visible?.length})
                </button>
              </div>
            </div>
          )}
          <div
            className="flex flex-wrap rounded-xl border border-edge-subtle bg-white p-0.5 sm:gap-1"
            role="group"
            aria-label="Stock filter"
          >
            {[
              ["active", "All"],
              ["low", "Low stock"],
              ["negative", "Negative"],
              ["unknown", "Unknown"],
              ["archived", "Archived"],
            ].map(([id, label]) => (
              <button
                key={id}
                onClick={() => setFilter(id)}
                aria-pressed={filter === id}
                aria-label={label}
                className="flex-auto min-w-11 min-h-11 px-0.5 min-[360px]:px-1 text-xs min-[390px]:text-[13px] rounded-[10px] font-medium text-slate-600 aria-pressed:text-white aria-pressed:bg-teal-700 aria-pressed:font-semibold"
              >
                {id === "low" ? (
                  <>
                    Low<span className="hidden min-[390px]:inline"> stock</span>
                  </>
                ) : (
                  label
                )}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-slate-600 -my-1">
            <span
              role="status"
              className="shrink-0 mr-auto font-medium tabular-nums"
            >
              {visible?.length} {visible?.length === 1 ? "product" : "products"}
            </span>
            <Link
              to="/stock-adjustments"
              className="flex min-h-11 items-center gap-1 font-semibold text-teal-800"
              aria-label="Manage stock"
            >
              <ClipboardList size={16} />
              Manage stock
            </Link>
            <button
              aria-label={grid ? "List view" : "Grid view"}
              className="flex gap-1 items-center justify-center min-h-11 min-w-11 px-1.5 border-l border-slate-200 font-medium text-slate-600"
              onClick={() => setView(grid ? "list" : "grid")}
            >
              {grid ? <List size={16} /> : <LayoutGrid size={16} />}
              {grid ? "List" : "Grid"}
            </button>
          </div>
          {category && (
            <button
              className="max-w-full rounded-xl bg-teal-50 px-3 min-h-11 text-sm flex items-center gap-1 text-teal-700 min-w-0"
              onClick={() => setCategory("")}
            >
              <span className="truncate">
                {categories.find((c) => c.id === category)?.name ??
                  "Uncategorized"}
              </span>
              <X size={14} />
            </button>
          )}
          {!visible?.length && (
            <div className="rounded-xl bg-white text-center p-6">
              <PackageSearch className="mx-auto mb-2 text-teal-700" />
              <p role="status">
                {!rows.length
                  ? "No active products in cloud inventory."
                  : "No matching products."}
              </p>
              {rows.length > 0 && (
                <button className="text-teal-700 min-h-11" onClick={reset}>
                  Clear filters
                </button>
              )}
            </div>
          )}
          <ul
            className={
              grid
                ? "grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4"
                : "grid gap-2 xl:grid-cols-2"
            }
          >
            {visible?.slice(0, limit).map((p) => {
              const cat = names.get(p.category_id ?? "");
              const stock = stockText(p);
              const tone =
                p.archived || /unknown/i.test(stock)
                  ? "bg-slate-100 text-slate-600"
                  : /out of stock|negative/i.test(stock)
                    ? "bg-red-50 text-red-800"
                    : /low/i.test(stock)
                      ? "bg-amber-50 text-amber-800"
                      : "bg-teal-50 text-teal-800";
              return (
                <li key={p.id} className="min-w-0">
                  <button
                    className={
                      "w-full h-full flex rounded-2xl bg-white border border-edge-subtle shadow-sm hover:border-teal-500 text-left " +
                      (grid
                        ? "flex-col gap-2 p-2.5"
                        : "gap-2.5 items-center p-2.5 sm:p-3")
                    }
                    onClick={() => select(p)}
                  >
                    <Photo p={p} grid={grid} />
                    <div className="min-w-0 w-full flex flex-1 flex-col gap-1 break-words">
                      <div className="flex items-center justify-between gap-1">
                        <p className="text-xs text-slate-500 truncate">
                          {p.sku}
                          {cat ? " · " + cat : ""}
                        </p>
                        {!grid && (
                          <ChevronRight
                            size={16}
                            className="shrink-0 text-slate-400"
                          />
                        )}
                      </div>
                      <h3 className="font-bold text-[15px] leading-5 tracking-tight [overflow-wrap:anywhere]">
                        {p.name}
                      </h3>
                      <span
                        className={
                          "self-start rounded-md px-2 py-0.5 text-xs font-semibold " +
                          tone
                        }
                      >
                        {p.archived ? "Archived" : stock}
                      </span>
                      <Prices p={p} compact={!grid} />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
          {visible && visible.length > limit && (
            <button
              className="min-h-11 w-full rounded-xl border border-teal-200 bg-white text-sm font-semibold text-teal-800"
              onClick={() => expand((n) => n + batchSize)}
            >
              Show more products ({limit} of {visible.length})
            </button>
          )}
          <footer className="text-xs leading-5 text-slate-500 text-center py-2">
            {user.role === "owner" && (
              <Link
                className="block text-teal-700 font-semibold py-3"
                to="/billing"
              >
                Open cloud billing →
              </Link>
            )}
          </footer>
          {selected && (
            <CloudDetails
              user={user}
              p={selected}
              products={rows}
              categories={categories}
              close={() =>
                sku ? navigate("/inventory", { replace: true }) : select(null)
              }
              saved={(action) => {
                if (sku) {
                  navigate("/inventory", { replace: true });
                  return;
                }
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
