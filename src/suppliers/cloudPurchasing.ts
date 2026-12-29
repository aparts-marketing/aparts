import { getSupabaseClient } from "../supabase/client";

export type Account = {
  id: string;
  kind: "supplier" | "carrier";
  parties: {
    name: string;
    phone: string;
    location: string;
    notes: string | null;
    archived: boolean;
  };
};
export type Product = {
  id: string;
  sku: string;
  name: string;
  archived: boolean;
  inventory: {
    mode: string;
    qty: number | null;
    level: string | null;
    version: number;
  } | null;
};
export type Bill = {
  id: string;
  supplier_id: string;
  bill_ref: string;
  bill_date: string;
  status: string;
  items_total: number;
  freight: { payee_id: string; amount: number }[];
  purchase_lines: {
    id: string;
    product_id: string;
    billed_qty: number;
    unit_cost: number;
    freight_share: number;
    receipts: { qty: number; received_at: string }[];
  }[];
};
export type Debt = {
  id: string;
  account_id: string;
  source_ref: string;
  delta: number;
  allocations: { amount: number; created_at: string }[];
};
export function due(d: Debt) {
  return d.delta - d.allocations.reduce((sum, a) => sum + a.amount, 0);
}
export function paise(s: string) {
  if (!/^[0-9]+([.][0-9]{1,2})?$/.test(s)) return NaN;
  const [whole, part = ""] = s.split(".");
  return Number(whole) * 100 + Number(part.padEnd(2, "0"));
}
export async function readPurchasing(signal: AbortSignal) {
  const db = getSupabaseClient()!;
  async function read<T>(table: string, columns: string) {
    const list: T[] = [];
    for (;;) {
      let query = db.from(table).select(columns);
      if (table === "accounts")
        query = query.in("kind", ["supplier", "carrier"]);
      if (table === "ledger") query = query.in("kind", ["purchase", "freight"]);
      const { data, error } = await query
        .order("id")
        .range(list.length, list.length + 199)
        .abortSignal(signal)
        .returns<T[]>();
      if (error || !Array.isArray(data)) throw Error();
      list.push(...data);
      if (data.length < 200) return list;
    }
  }
  const [accounts, products, bills, debts] = await Promise.all([
    read<Account>(
      "accounts",
      "id,kind,parties(name,phone,location,notes,archived)",
    ),
    read<Product>(
      "products",
      "id,sku,name,archived,inventory(mode,qty,level,version)",
    ),
    read<Bill>(
      "purchases",
      "id,supplier_id,bill_ref,bill_date,status,items_total,freight(payee_id,amount),purchase_lines(id,product_id,billed_qty,unit_cost,freight_share,receipts(qty,received_at))",
    ),
    read<Debt>(
      "ledger",
      "id,account_id,source_ref,delta,allocations!debt_id(amount,created_at)",
    ),
  ]);
  return {
    accounts: accounts.sort((a, b) =>
      a.parties.name.localeCompare(b.parties.name),
    ),
    products: products.sort((a, b) => a.name.localeCompare(b.name)),
    bills: bills.sort((a, b) => b.bill_date.localeCompare(a.bill_date)),
    debts,
  };
}
export type Data = Awaited<ReturnType<typeof readPurchasing>>;
export type Post = (action: string, values: Record<string, unknown>) => void;
export const card =
  "grid min-w-0 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm [overflow-wrap:anywhere]";
export const input =
  "mt-1 block w-full min-w-0 min-h-11 rounded-xl bg-white border border-slate-300 px-2 text-base text-slate-900";
export const primary =
  "inline-flex min-h-11 items-center justify-center rounded-xl bg-teal-700 px-3 text-sm font-semibold text-white disabled:opacity-50";
export const button =
  "inline-flex min-h-11 items-center justify-center rounded-xl bg-teal-50 px-3 text-sm font-semibold text-teal-800";
