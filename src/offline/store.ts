import Dexie, { type Table } from "dexie";
import type { AuthSessionUser } from "../auth/authTypes";
import type { Category, Product } from "../inventory/CloudDetails";
import type { Customer, Product as BillItem } from "../cloud-sales/model";
import { getSupabaseClient } from "../supabase/client";

export type Item = Product &
  BillItem & {
    costs: (BillItem["costs"] & { last_unit?: number | null }) | null;
  };
export type Snapshot = {
  products: Item[];
  categories: Category[];
  customers: Customer[];
};
type Line = {
  product_id: string;
  qty: number;
  level?: string;
  stock_version?: number;
};
export type Job = {
  id: string;
  title: string;
  kind: "catalog" | "count" | "stock" | "sale";
  files?: Record<string, string>;
  input: {
    values: Record<string, unknown>;
    product?: string;
    version?: number;
    stockVersion?: number;
    action?: string;
    offline?: boolean;
  };
};
export type Pending = Job & {
  recovered?: boolean;
  time: string;
  device: string;
  error?: string;
  blocked?: boolean;
};
export type Vault = Snapshot & {
  synced: string;
  queue: Pending[];
  recent: { id: string; title: string; result: string }[];
};
type Row = {
  id: string;
  revision: number;
  salt: Uint8Array<ArrayBuffer>;
  iv: Uint8Array<ArrayBuffer>;
  cipher: ArrayBuffer;
  count: number;
};
const db = new Dexie("aparts-private-v1");
db.version(1).stores({ vaults: "id" });
const rows: Table<Row, string> = db.table("vaults");
export const scope = (user: Pick<AuthSessionUser, "id" | "role">) =>
  [import.meta.env.VITE_SUPABASE_URL, user.id, user.role].join("/");
export const read = (id: string) => rows.get(id);
const encode = (s: string) => new TextEncoder().encode(s);
export async function open(id: string, password: string) {
  const row = await read(id);
  const salt = row?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const source = await crypto.subtle.importKey(
    "raw",
    encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt },
    source,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  const additionalData = encode(id);
  let revision = row?.revision ?? 0;
  const contents: Vault | undefined = row
    ? JSON.parse(
        new TextDecoder().decode(
          await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: row.iv, additionalData },
            key,
            row.cipher,
          ),
        ),
      )
    : undefined;
  return {
    contents,
    async write(v: Vault) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const cipher = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv, additionalData },
        key,
        encode(JSON.stringify(v)),
      );
      await db.transaction("rw", rows, async () => {
        if (((await read(id))?.revision ?? 0) !== revision)
          throw Error("Another tab changed offline data. Reload this tab.");
        await rows.put({
          id,
          iv,
          cipher,
          salt,
          count: v.queue.length,
          revision: revision + 1,
        });
      });
      revision++;
    },
  };
}
export async function download(
  owner: boolean,
  signal: AbortSignal,
): Promise<Snapshot> {
  const db = getSupabaseClient()!;
  async function page<T>(table: string, columns: string, order: string) {
    const out: T[] = [];
    for (;;) {
      signal.throwIfAborted();
      let query = db.from(table).select(columns);
      if (table === "accounts") query = query.eq("kind", "customer");
      if (table === "categories") query = query.eq("archived", false);
      const { data, error } = await query
        .order(order)
        .range(out.length, out.length + 199)
        .abortSignal(signal)
        .returns<T[]>();
      if (error || !data) throw Error("Could not refresh offline data.");
      out.push(...data);
      if (data.length < 200) return out;
    }
  }
  const products = await page<Item>(
    "products",
    "id,sku,name,category_id,retail,wholesale,archived,version,field_values(field_id,value),photos(object_key,position),inventory(mode,qty,low_limit,level,version)" +
      (owner ? ",costs(avg_unit,last_unit,quality)" : ""),
    "sku",
  );
  const categories = await page<Category>(
    "categories",
    "id,name,parent_id,field_defs(id,label,kind,options,archived)",
    "id",
  );
  const customers = owner
    ? await page<Customer>(
        "accounts",
        "id,parties(name,phone,location,archived)",
        "id",
      )
    : [];
  return {
    products,
    categories,
    customers: customers.filter((c) => !c.parties.archived),
  };
}
export const temporary = (id: string) => "TEMP-" + id.slice(0, 8);
export function append(v: Vault, job: Pending) {
  if (
    v.queue.some((q) => q.id === job.id) ||
    v.recent.some((r) => r.id === job.id)
  )
    throw Error("Already saved");
  const { product, values: a, action } = job.input;
  const find = (id: string) => {
    const p = v.products.find((i) => i.id === id);
    if (!p || p.archived || !p.inventory) throw Error("Product unavailable");
    return p;
  };
  if (job.kind === "sale") {
    for (const l of a.lines as Line[]) {
      const s = find(l.product_id).inventory!;
      l.stock_version = s.version++;
      if (s.mode === "counted") {
        if (s.qty == null) throw Error("Stock unknown");
        s.qty -= l.qty;
      } else if (l.level) s.level = l.level;
    }
  } else if (job.kind === "catalog") {
    const p: Item = product
      ? find(product)
      : {
          id: job.id,
          sku: temporary(job.id),
          version: 1,
          archived: false,
          name: "",
          photos: [],
          retail: null,
          wholesale: null,
          category_id: null,
          costs: null,
          inventory: {
            mode: a.mode as "manual" | "counted",
            qty: a.qty as number | null,
            low_limit: a.threshold as number | null,
            level: a.level as string | null,
            version: 1,
          },
        };
    if (product) p.version++;
    else v.products.push(p);
    p.name = String(a.name);
    p.category_id = a.category as string | null;
    p.photos = (a.photos as string[]).map((object_key, position) => ({
      object_key,
      position,
    }));
    p.field_values = Object.entries(a.fields as object).map(
      ([field_id, value]) => ({ field_id, value }),
    );
    if ("retail" in a) p.retail = a.retail as number | null;
    if ("wholesale" in a) p.wholesale = a.wholesale as number | null;
    if ("purchase" in a)
      p.costs = {
        avg_unit: null,
        quality: "unknown",
        ...p.costs,
        last_unit: a.purchase as number | null,
      };
  } else {
    const s = find(product!).inventory!;
    if (s.version !== job.input.stockVersion) throw Error("Stock changed");
    s.version++;
    if (a.level) s.level = String(a.level);
    if ("threshold" in a) s.low_limit = a.threshold as number | null;
    if (s.mode === "counted")
      s.qty =
        action === "add"
          ? s.qty! + Number(a.qty)
          : action === "remove"
            ? s.qty! - Number(a.qty)
            : Number(a.qty);
  }
  v.queue.push(job);
}
export function acknowledge(
  v: Vault,
  result: { id: string; sku?: string; number?: string },
) {
  const job = v.queue.shift()!;
  if (job.kind === "catalog" && !job.input.product) {
    const p = v.products.find((i) => i.id === job.id);
    if (p) {
      p.id = result.id;
      p.sku = result.sku!;
    }
    for (const q of v.queue) {
      if (q.input.product === job.id) q.input.product = result.id;
      if (q.kind === "sale")
        for (const line of q.input.values.lines as Line[])
          if (line.product_id === job.id) line.product_id = result.id;
    }
  }
  v.recent = [
    {
      id: job.id,
      title: job.title,
      result: result.number || result.sku || "Confirmed",
    },
    ...v.recent,
  ].slice(0, 30);
}
