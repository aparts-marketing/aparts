import { getSupabaseClient } from "../supabase/client";
export {
  button,
  card,
  input,
  primary,
  paise,
} from "../suppliers/cloudPurchasing";
export type Product = {
  id: string;
  name: string;
  sku: string;
  retail: number | null;
  wholesale: number | null;
  archived: boolean;
  inventory: { mode: string; qty: number | null; level: string | null } | null;
  costs: { avg_unit: number | null; quality: string } | null;
};
export type Customer = {
  id: string;
  parties: { name: string; phone: string; location: string; archived: boolean };
};
export type Line = {
  id: string;
  product_id: string;
  item_name: string;
  qty: number;
  rate: number;
  item_discount: number;
  bill_share: number;
  net: number;
  line_total: number;
  return_lines: { qty: number }[];
};
export type Invoice = {
  id: string;
  number: string;
  sold_at: string;
  customer_id: string | null;
  status: string;
  channel: string;
  discount: number;
  rounding: number;
  net: number;
  revises_id: string | null;
  snapshot: {
    name: string | null;
    phone: string | null;
    location: string | null;
    paid: number;
    method: string;
    exchange?: number;
    original?: string;
  };
  sale_lines: Line[];
};
export type Return = {
  id: string;
  created_at: string;
  sale_id: string | null;
  amount: number;
  credit_applied: number;
  reason: string;
  replacement_id: string | null;
  return_lines: { product_id: string; qty: number; condition: string }[];
  payments: { amount: number; method: string }[];
};
type Debt = {
  source_ref: string;
  delta: number;
  allocations: { amount: number }[];
};
export async function loadData(
  signal: AbortSignal,
  checkout: boolean,
  invoice: string | null,
) {
  const db = getSupabaseClient()!;
  async function read<T>(table: string, fields: string) {
    const rows: T[] = [];
    for (;;) {
      let query = db.from(table).select(fields);
      if (table === "accounts") query = query.eq("kind", "customer");
      if (table === "ledger") query = query.eq("kind", "sale");
      if (table === "sales" && invoice) query = query.eq("id", invoice);
      const { data, error } = await query
        .order("id")
        .range(rows.length, rows.length + 199)
        .abortSignal(signal)
        .returns<T[]>();
      if (error || !Array.isArray(data)) throw Error();
      rows.push(...data);
      if (data.length < 200) return rows;
    }
  }
  const [products, customers, invoices, returns, debts] = await Promise.all([
    read<Product>(
      "products",
      "id,name,sku,retail,wholesale,archived,inventory(mode,qty,level),costs(avg_unit,quality)",
    ),
    checkout
      ? read<Customer>("accounts", "id,parties(name,phone,location,archived)")
      : [],
    checkout && !invoice
      ? []
      : read<Invoice>(
          "sales",
          "id,number,sold_at,customer_id,status,channel,discount,rounding,net,revises_id,snapshot,sale_lines(id,product_id,item_name,qty,rate,item_discount,bill_share,net,line_total,return_lines(qty))",
        ),
    checkout
      ? []
      : read<Return>(
          "returns",
          "id,created_at,sale_id,amount,credit_applied,reason,replacement_id,return_lines(product_id,qty,condition),payments(amount,method)",
        ),
    checkout
      ? []
      : read<Debt>("ledger", "source_ref,delta,allocations!debt_id(amount)"),
  ]);
  return {
    products: products.sort((a, b) => a.name.localeCompare(b.name)),
    customers: customers.filter((c) => !c.parties.archived),
    invoices: invoices.sort((a, b) => b.sold_at.localeCompare(a.sold_at)),
    returns: returns.sort((a, b) => b.created_at.localeCompare(a.created_at)),
    debts,
  };
}
export type Data = Awaited<ReturnType<typeof loadData>>;
export type Post = (
  action: string,
  values: Record<string, unknown>,
  draftKey?: string,
) => void;
const formatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});
export const money = (amount: number) =>
  Number.isFinite(amount) ? formatter.format(amount / 100) : "—";
export const share = (amount: number, part: number, total: number) =>
  !total
    ? 0
    : Number(
        (BigInt(amount) * BigInt(part) + BigInt(Math.floor(total / 2))) /
          BigInt(total),
      );
export function due(data: Data, id: string) {
  const d = data.debts.find((d) => d.source_ref === id);
  return d ? d.delta - d.allocations.reduce((n, a) => n + a.amount, 0) : 0;
}
export function below(product: Product, net: number, qty: number) {
  const c = product.costs;
  return (
    !!c &&
    c.quality !== "unknown" &&
    c.avg_unit !== null &&
    net < c.avg_unit * qty
  );
}
