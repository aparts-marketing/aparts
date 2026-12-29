export type Summary = {
  id: string;
  name: string;
  phone: string;
  location: string;
  balance: number;
  archived: boolean;
};
type Split = { label: string; amount: number };
export type Receipt = {
  id: string;
  account_id: string;
  name: string;
  phone: string;
  amount: number;
  upi_ref: string | null;
  method: string;
  effective_date: string;
  created_at: string;
  splits: Split[];
};
export type Entry = {
  id: string;
  effective_date: string;
  created_at: string;
  kind: string;
  delta: number;
  running: number;
  remaining: number;
  source_ref: string;
  number: string | null;
  upi_ref: string | null;
  method: string | null;
  splits: Split[] | null;
};
export type Account = Omit<Summary, "balance"> & {
  version: number;
  notes: string | null;
  today: string;
  entries: Entry[];
  invoices: {
    id: string;
    number: string;
    date: string;
    net: number;
    paid: number;
    status: string;
  }[];
  history: {
    id: string;
    bill_date: string;
    bill_ref: string;
    amount: number;
  }[];
};
export type Money = (n: number) => string;
export type Post = (action: string, payload: Record<string, unknown>) => void;
export const labels: Record<string, string> = {
  customer_opening: "Opening balance",
  sale: "Credit sale",
  sale_return: "Return credit",
  sale_reversal: "Sale reversal",
  customer_receipt: "Payment received",
};
export const balanceOf = (a: Account) => a.entries.at(-1)?.running ?? 0;
export function allocate(entries: Entry[], amount: number, target: string) {
  let remaining = amount;
  const splits: { id: string; amount: number }[] = [];
  for (const e of entries) {
    if (e.remaining <= 0 || (target && target !== e.id)) continue;
    const part = Math.min(remaining, e.remaining);
    if (part > 0) splits.push({ id: e.id, amount: part });
    remaining -= part;
    if (remaining === 0) break;
  }
  return Number.isSafeInteger(amount) && amount > 0 && remaining === 0
    ? splits
    : [];
}
export function period(entries: Entry[], start: string, end: string) {
  const opening = start
    ? (entries.filter((e) => e.effective_date < start).at(-1)?.running ?? 0)
    : 0;
  const rows = entries.filter(
    (e) =>
      (!start || e.effective_date >= start) &&
      (!end || e.effective_date <= end),
  );
  return { opening, rows, closing: rows.at(-1)?.running ?? opening };
}
