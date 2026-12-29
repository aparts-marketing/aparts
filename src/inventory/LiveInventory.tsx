import { useEffect, useState } from "react";
import { CreateCloudProduct } from "./CreateCloudProduct";
import type { AuthSessionUser } from "../auth/authTypes";
import { getSupabaseClient } from "../supabase/client";
import { InventoryPage } from "./InventoryPage";

type Product = {
  id: string;
  sku: string;
  name: string;
  inventory: {
    mode: "manual" | "counted";
    qty: number | null;
    low_limit: number | null;
    level: string | null;
  } | null;
};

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
      for (;;) {
        const { data, error } = await db
          .from("products")
          .select("id,sku,name,inventory(mode,qty,low_limit,level)")
          .eq("archived", false)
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
  const visible = rows?.filter((p) =>
    (p.name + " " + p.sku).toLowerCase().includes(term),
  );
  return (
    <section className="mx-auto max-w-3xl space-y-4">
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
        Billing and stock adjustments still use demo data.
      </p>
      {saved && <p role="status">Product saved · {saved}</p>}
      {rows &&
        (creating ? (
          <CreateCloudProduct
            user={user}
            products={rows}
            onCancel={() => setCreating(false)}
            onSaved={(sku) => {
              setCreating(false);
              setSaved(sku);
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
          {!visible?.length && <p role="status">No matching products.</p>}
          <ul className="space-y-2">
            {visible?.map(({ id, name, sku, inventory: s }) => {
              const low =
                s?.mode === "counted" &&
                s.qty !== null &&
                s.low_limit !== null &&
                s.qty <= s.low_limit;
              return (
                <li
                  key={id}
                  className="rounded-xl border border-edge-subtle p-4 bg-white break-words"
                >
                  <h3 className="font-semibold">{name}</h3>
                  <p className="text-sm">{sku}</p>
                  <p className="mt-2">
                    {s?.mode === "manual"
                      ? (s.level ?? "Status unknown")
                      : s?.qty == null
                        ? "Stock unknown"
                        : s.qty < 0
                          ? "Negative stock · " + s.qty
                          : s.qty === 0
                            ? "Out of stock"
                            : s.qty + " in stock" + (low ? " · Low stock" : "")}
                  </p>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
